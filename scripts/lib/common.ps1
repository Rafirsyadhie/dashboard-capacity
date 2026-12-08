# Shared helpers for the local-laptop scripts (start, stop, backup, restore, clear-data, pg-setup).
# Dot-source it:  . "$PSScriptRoot\lib\common.ps1"
#
# Locations can be overridden with environment variables:
#   EOS_PG_HOME      PostgreSQL install folder (default: the newest C:\Program Files\PostgreSQL\<version>)
#   EOS_BACKUP_DIR   where backups are written (default D:\eos-backups, or <repo>\backups without a D: drive)
#   DATABASE_URL     database to use (default: the value in server\.env)

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

function Write-Step([string]$Text) { Write-Host "==> $Text" -ForegroundColor Cyan }
function Write-Ok([string]$Text) { Write-Host "    $Text" -ForegroundColor Green }
function Write-Note([string]$Text) { Write-Host "    $Text" -ForegroundColor DarkGray }
function Write-Problem([string]$Text) { Write-Host "    $Text" -ForegroundColor Red }

function Get-PgHome {
  if ($env:EOS_PG_HOME) { return $env:EOS_PG_HOME }
  $root = Join-Path $env:ProgramFiles 'PostgreSQL'
  $dir = Get-ChildItem -Path $root -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -match '^\d+$' -and (Test-Path (Join-Path $_.FullName 'bin\psql.exe')) } |
    Sort-Object { [int]$_.Name } -Descending | Select-Object -First 1
  if (-not $dir) { throw "PostgreSQL was not found in $root (set EOS_PG_HOME to its folder, e.g. C:\Program Files\PostgreSQL\19)." }
  return $dir.FullName
}

function Get-PgBin([string]$Name) {
  $exe = Join-Path (Get-PgHome) "bin\$Name.exe"
  if (-not (Test-Path $exe)) { throw "$Name.exe was not found in $(Get-PgHome)\bin." }
  return $exe
}

function Test-DbUp {
  return [bool](Get-NetTCPConnection -LocalPort (Get-DbConfig).Port -State Listen -ErrorAction SilentlyContinue)
}

# Reads one setting the way the application does: environment first, then server\.env.
# Returns '' when it is not set.
function Get-ServerSetting([string]$Name) {
  $value = [Environment]::GetEnvironmentVariable($Name)
  if ($value) { return $value.Trim() }
  $envFile = Join-Path $RepoRoot 'server\.env'
  if (-not (Test-Path $envFile)) { return '' }
  $line = Get-Content $envFile | Where-Object { $_ -match "^\s*$Name\s*=" } | Select-Object -First 1
  if (-not $line) { return '' }
  $value = ($line -replace "^\s*$Name\s*=\s*", '').Trim()
  if ($value -match '^["'']') { return $value.Trim('"').Trim("'") }
  return ($value -replace '\s+#.*$', '')
}

# This computer's IPv4 addresses on the local network (no loopback or self-assigned 169.254.x.x).
function Get-LanAddresses {
  return @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notmatch '^(127\.|169\.254\.)' -and $_.AddressState -eq 'Preferred' } |
    Select-Object -ExpandProperty IPAddress)
}

# True when an enabled inbound Allow rule covers the TCP port or node.exe, or the firewall is off.
# Read-only: it never changes the firewall.
function Test-FirewallAllowsPort([int]$Port) {
  try {
    $active = @(Get-NetFirewallProfile -ErrorAction Stop | Where-Object { $_.Enabled -eq 'True' })
    if ($active.Count -eq 0) { return $true }
    $allow = { $_.Enabled -eq 'True' -and $_.Direction -eq 'Inbound' -and $_.Action -eq 'Allow' }
    $byPort = Get-NetFirewallPortFilter -Protocol TCP -ErrorAction Stop |
      Where-Object { @($_.LocalPort) -contains "$Port" } | Get-NetFirewallRule -ErrorAction SilentlyContinue | Where-Object $allow
    if ($byPort) { return $true }
    $byProgram = Get-NetFirewallApplicationFilter -ErrorAction Stop |
      Where-Object { $_.Program -match '\\node\.exe$' } | Get-NetFirewallRule -ErrorAction SilentlyContinue | Where-Object $allow
    return [bool]$byProgram
  } catch {
    return $true  # cannot read the firewall: do not warn on a guess
  }
}

# Reads DATABASE_URL (environment first, like the application does, then server\.env).
function Get-DbConfig {
  $url = $env:DATABASE_URL
  if (-not $url) {
    $envFile = Join-Path $RepoRoot 'server\.env'
    if (-not (Test-Path $envFile)) { throw 'server\.env is missing. Run scripts\pg-setup.ps1 first (see docs\SETUP.md).' }
    $line = Get-Content $envFile | Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } | Select-Object -First 1
    if (-not $line) { throw 'DATABASE_URL is not set in server\.env.' }
    $url = ($line -replace '^\s*DATABASE_URL\s*=\s*', '').Trim().Trim('"').Trim("'")
  }
  $uri = [Uri]$url
  $userInfo = $uri.UserInfo
  $sep = $userInfo.IndexOf(':')
  return [pscustomobject]@{
    Host     = $uri.Host
    Port     = $(if ($uri.Port -gt 0) { $uri.Port } else { 5432 })
    User     = [Uri]::UnescapeDataString($(if ($sep -ge 0) { $userInfo.Substring(0, $sep) } else { $userInfo }))
    Password = [Uri]::UnescapeDataString($(if ($sep -ge 0) { $userInfo.Substring($sep + 1) } else { '' }))
    Database = $uri.AbsolutePath.TrimStart('/')
  }
}

# Connection arguments for psql / pg_dump. The password goes through PGPASSWORD (set by
# Set-PgPassword, cleared by Clear-PgPassword), so it never appears on a command line.
function Get-PgArgs($Config) {
  return @('-h', $Config.Host, '-p', "$($Config.Port)", '-U', $Config.User)
}
function Set-PgPassword($Config) { $env:PGPASSWORD = $Config.Password }
function Clear-PgPassword { Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue }

# Starts the PostgreSQL Windows service when it is not running (needs administrator rights;
# the service normally starts with Windows by itself).
function Start-PgService {
  if (Test-DbUp) { return $true }
  $svc = Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
  if (-not $svc) { return $false }
  try { Start-Service -InputObject $svc -ErrorAction Stop } catch { return $false }
  for ($i = 0; $i -lt 30 -and -not (Test-DbUp); $i++) { Start-Sleep -Milliseconds 500 }
  return (Test-DbUp)
}

function Get-BackupDir {
  if ($env:EOS_BACKUP_DIR) { $dir = $env:EOS_BACKUP_DIR }
  elseif (Test-Path 'D:\') { $dir = 'D:\eos-backups' }
  else { $dir = Join-Path $RepoRoot 'backups' }
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  return $dir
}

function Get-ListeningProcess([int]$Port) {
  $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $conn) { return $null }
  return Get-CimInstance Win32_Process -Filter "ProcessId = $($conn.OwningProcess)" -ErrorAction SilentlyContinue
}

# True when the process is this project's API server: production (node server\src\index.js),
# the development watcher (node --watch src/index.js), or a build from before 2026-12-02 (server\dist).
function Test-IsEosServer($Process) {
  if (-not $Process) { return $false }
  $cmd = [string]$Process.CommandLine
  return ($cmd -match 'server[\\/]dist[\\/]index\.js') -or ($cmd -match 'src[\\/]index\.(ts|js)')
}

# Marker that tells start.ps1 the app was stopped on purpose (by stop.ps1), not by a crash.
function Get-StopFlagPath([int]$Port) {
  # Fixed location inside the (git-ignored) storage folder, so it does not depend on TEMP.
  $dir = Join-Path $RepoRoot "server\storage\run"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  return Join-Path $dir "stop-$Port.flag"
}

# Runs a command through cmd so stdout and stderr come back as plain text lines.
function Invoke-Quiet([string]$CommandLine) {
  $output = cmd /c "$CommandLine 2>&1"
  return [pscustomobject]@{ ExitCode = $LASTEXITCODE; Output = @($output) }
}
