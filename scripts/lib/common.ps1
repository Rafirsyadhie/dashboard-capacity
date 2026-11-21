# Shared helpers for the local-laptop scripts (start, stop, backup, restore, clear-data).
# Dot-source it:  . "$PSScriptRoot\lib\common.ps1"
#
# Locations can be overridden with environment variables:
#   EOS_MYSQL_HOME   portable MySQL folder (default D:\mysql-server)
#   EOS_BACKUP_DIR   where backups are written (default D:\eos-backups, or <repo>\backups without a D: drive)
#   DATABASE_URL     database to use (default: the value in server\.env)

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

function Write-Step([string]$Text) { Write-Host "==> $Text" -ForegroundColor Cyan }
function Write-Ok([string]$Text) { Write-Host "    $Text" -ForegroundColor Green }
function Write-Note([string]$Text) { Write-Host "    $Text" -ForegroundColor DarkGray }
function Write-Problem([string]$Text) { Write-Host "    $Text" -ForegroundColor Red }

function Get-MySqlHome {
  if ($env:EOS_MYSQL_HOME) { return $env:EOS_MYSQL_HOME }
  return 'D:\mysql-server'
}

function Get-MySqlBin([string]$Name) {
  $home_ = Get-MySqlHome
  $dir = Get-ChildItem -Path $home_ -Directory -Filter 'mysql-8*' -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $dir) { throw "MySQL was not found in $home_ (set EOS_MYSQL_HOME if it lives elsewhere)." }
  $exe = Join-Path $dir.FullName "bin\$Name.exe"
  if (-not (Test-Path $exe)) { throw "$Name.exe was not found in $($dir.FullName)\bin." }
  return $exe
}

function Test-MySqlUp {
  return [bool](Get-NetTCPConnection -LocalPort (Get-DbConfig).Port -State Listen -ErrorAction SilentlyContinue)
}

# Reads DATABASE_URL (environment first, like the application does, then server\.env).
function Get-DbConfig {
  $url = $env:DATABASE_URL
  if (-not $url) {
    $envFile = Join-Path $RepoRoot 'server\.env'
    if (-not (Test-Path $envFile)) { throw 'server\.env is missing. Copy server\.env.example to server\.env first (see docs\SETUP.md).' }
    $line = Get-Content $envFile | Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } | Select-Object -First 1
    if (-not $line) { throw 'DATABASE_URL is not set in server\.env.' }
    $url = ($line -replace '^\s*DATABASE_URL\s*=\s*', '').Trim().Trim('"').Trim("'")
  }
  $uri = [Uri]$url
  $userInfo = $uri.UserInfo
  $sep = $userInfo.IndexOf(':')
  return [pscustomobject]@{
    Host     = $uri.Host
    Port     = $(if ($uri.Port -gt 0) { $uri.Port } else { 3306 })
    User     = [Uri]::UnescapeDataString($(if ($sep -ge 0) { $userInfo.Substring(0, $sep) } else { $userInfo }))
    Password = [Uri]::UnescapeDataString($(if ($sep -ge 0) { $userInfo.Substring($sep + 1) } else { '' }))
    Database = $uri.AbsolutePath.TrimStart('/')
  }
}

# Writes a temporary MySQL option file so the password never appears on a command line.
# The caller deletes it (Remove-Item) in a finally block.
function New-ClientOptionFile($Config, [string]$User, [string]$Password) {
  $u = $(if ($User) { $User } else { $Config.User })
  $p = $(if ($PSBoundParameters.ContainsKey('Password')) { $Password } else { $Config.Password })
  $escaped = $p.Replace('\', '\\').Replace('"', '\"')
  $text = "[client]`r`nhost=$($Config.Host)`r`nport=$($Config.Port)`r`nuser=$u`r`npassword=`"$escaped`"`r`ndefault-character-set=utf8mb4`r`n"
  $path = Join-Path ([IO.Path]::GetTempPath()) ("eos-mysql-{0}.cnf" -f [Guid]::NewGuid().ToString('N'))
  [IO.File]::WriteAllText($path, $text, (New-Object Text.UTF8Encoding $false))
  return $path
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

# True when the process is this project's API server (production build or dev watcher).
function Test-IsEosServer($Process) {
  if (-not $Process) { return $false }
  $cmd = [string]$Process.CommandLine
  return ($cmd -match 'server[\\/]dist[\\/]index\.js') -or ($cmd -match 'src[\\/]index\.ts')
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
