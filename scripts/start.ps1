# Starts the EOS Monitoring System on this laptop: checks PostgreSQL, then runs the production build of the
# app on http://localhost:4000 (https when server\.env sets TLS_CERT_FILE). Keep the window open while you use the app; Ctrl+C stops it.
#   start-eos.cmd                 (double-click), or
#   .\scripts\start.ps1 [-NoBrowser] [-Rebuild] [-Port 4000]
# It installs packages and rebuilds only when the code changed (e.g. after git pull),
# applies database migrations, and makes the first backup of the day.
param(
  [int]$Port = 4000,
  [switch]$NoBrowser,
  [switch]$Rebuild
)

. "$PSScriptRoot\lib\common.ps1"
Set-Location $RepoRoot
if (Test-Path 'D:\npm-cache') { $env:npm_config_cache = 'D:\npm-cache' }

# HTTPS when server\.env names a certificate (TLS_CERT_FILE); PUBLIC_URL is the address to open.
$tls = [bool](Get-ServerSetting 'TLS_CERT_FILE')
$scheme = $(if ($tls) { 'https' } else { 'http' })
$publicUrl = Get-ServerSetting 'PUBLIC_URL'
$url = $(if ($publicUrl) { $publicUrl.TrimEnd('/') } else { "${scheme}://localhost:$Port" })
$bindHost = Get-ServerSetting 'HOST'
# Same default as server\src\config\env.js: with a certificate the app opens to the network.
if (-not $bindHost) { $bindHost = $(if ($tls) { '0.0.0.0' } else { '127.0.0.1' }) }
$network = $bindHost -notin @('127.0.0.1', 'localhost', '::1')
$probeHost = $(if ($bindHost -in @('0.0.0.0', '::', '127.0.0.1', 'localhost')) { '127.0.0.1' } else { $bindHost })
if ($tls) {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  # The readiness check below talks to this computer by IP; the certificate is issued for the public
  # name, so that one address skips verification. The browser still verifies it. (A C# delegate:
  # PowerShell 5.1 cannot run a script block on the thread that checks certificates.)
  if (-not ('EosReadinessProbe' -as [type])) {
    Add-Type -TypeDefinition @'
using System.Net;
using System.Net.Security;
public static class EosReadinessProbe {
  public static void TrustHost(string host) {
    ServicePointManager.ServerCertificateValidationCallback = (sender, cert, chain, errors) => {
      if (errors == SslPolicyErrors.None) return true;
      var request = sender as HttpWebRequest;
      return request != null && request.RequestUri.Host == host;
    };
  }
}
'@
  }
  [EosReadinessProbe]::TrustHost($probeHost)
}

function Get-NewestWrite([string[]]$Paths) {
  $files = foreach ($p in $Paths) {
    if (Test-Path $p) {
      $item = Get-Item $p
      if ($item.PSIsContainer) { Get-ChildItem $p -Recurse -File } else { $item }
    }
  }
  return ($files | Sort-Object LastWriteTime -Descending | Select-Object -First 1).LastWriteTime
}

# 1. Already running?
$listener = Get-ListeningProcess $Port
if ($listener) {
  # The production server runs without --watch; the development server (npm run dev) uses it.
  if ((Test-IsEosServer $listener) -and ([string]$listener.CommandLine -notmatch '--watch')) {
    Write-Ok "EOS Monitoring is already running at $url"
    if (-not $NoBrowser) { Start-Process $url }
    exit 0
  }
  Write-Problem "Port $Port is used by another program ($([string]$listener.Name), PID $($listener.ProcessId))."
  if (Test-IsEosServer $listener) { Write-Problem 'It looks like the development server (npm run dev). Stop it first, or use -Port 4100.' }
  exit 1
}

# 2. PostgreSQL (a Windows service that normally starts with Windows)
Write-Step 'Checking PostgreSQL'
if (-not (Start-PgService)) {
  Write-Problem "PostgreSQL is not running on port $((Get-DbConfig).Port)."
  Write-Problem 'Start the service "postgresql-x64-..." in Windows Services (services.msc), then run this again.'
  exit 1
}
Write-Ok 'PostgreSQL is running'

# 3. Packages
$lock = Join-Path $RepoRoot 'package-lock.json'
$installed = Join-Path $RepoRoot 'node_modules\.package-lock.json'
if (-not (Test-Path $installed) -or (Get-Item $lock).LastWriteTime -gt (Get-Item $installed).LastWriteTime) {
  Write-Step 'Installing packages (package-lock.json changed)'
  & npm.cmd install --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) { Write-Problem 'npm install failed.'; exit 1 }
}

# 4. Build when the code is newer than the last build. The server is plain JavaScript and runs
#    from server\src as it is; the build generates the Prisma client and bundles the web app.
$clientOut = Join-Path $RepoRoot 'client\dist\index.html'
$needBuild = $Rebuild -or -not (Test-Path $clientOut)
if (-not $needBuild) {
  $sources = Get-NewestWrite @('server\prisma\schema.prisma', 'server\package.json',
    'client\src', 'client\index.html', 'client\public', 'client\vite.config.js', 'client\package.json', 'package-lock.json')
  $needBuild = $sources -gt (Get-Item $clientOut).LastWriteTime
}
if ($needBuild) {
  Write-Step 'Building the application (about a minute)'
  $r = Invoke-Quiet 'npm.cmd run build'
  if ($r.ExitCode -ne 0) { $r.Output | Select-Object -Last 30 | ForEach-Object { Write-Problem $_ }; Write-Problem 'The build failed.'; exit 1 }
  Write-Ok 'Build ready'
}

# 5. Database migrations (no-op when up to date)
Write-Step 'Checking the database schema'
$r = Invoke-Quiet 'npm.cmd run --silent db:deploy'
if ($r.ExitCode -ne 0) { $r.Output | Select-Object -Last 20 | ForEach-Object { Write-Problem $_ }; Write-Problem 'Applying migrations failed.'; exit 1 }
$summary = $r.Output | Where-Object { $_ -match 'migration' -and $_ -notmatch 'package\.json#prisma|pris\.ly' } | Select-Object -Last 1
Write-Ok $(if ($summary) { $summary.Trim() } else { 'Schema up to date' })

# 6. First backup of the day
$db = (Get-DbConfig).Database
$today = Get-ChildItem -Path (Get-BackupDir) -Filter "$db-*.sql" -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime.Date -eq (Get-Date).Date }
if (-not $today) {
  Write-Step 'Daily backup'
  & "$PSScriptRoot\backup.ps1" -Label 'daily' -Quiet
  if ($LASTEXITCODE -ne 0) { Write-Problem 'The daily backup failed; the app starts anyway. Run backup-eos.cmd later.' }
}

# 7. Run the app
Write-Step "Starting EOS Monitoring at $url"
$env:NODE_ENV = 'production'
$env:PORT = "$Port"
Remove-Item -LiteralPath (Get-StopFlagPath $Port) -Force -ErrorAction SilentlyContinue
$node = Start-Process -FilePath 'node' -ArgumentList 'server\src\index.js' -WorkingDirectory $RepoRoot -NoNewWindow -PassThru
$null = $node.Handle  # without touching Handle now, PowerShell loses the exit code
$ready = $false
for ($i = 0; $i -lt 60 -and -not $node.HasExited; $i++) {
  Start-Sleep -Milliseconds 500
  try { if ((Invoke-WebRequest -UseBasicParsing "${scheme}://${probeHost}:$Port/api/health" -TimeoutSec 2).StatusCode -eq 200) { $ready = $true; break } } catch { }
}
if (-not $ready) {
  Write-Problem 'The application did not start (see the messages above).'
  if (-not $node.HasExited) { Stop-Process -Id $node.Id -Force }
  exit 1
}
Write-Host ''
Write-Host "  EOS Monitoring is running at $url" -ForegroundColor Green
if ($network) {
  # The addresses other computers type. With a certificate issued for a name, use that name instead.
  $addresses = $(if ($bindHost -in @('0.0.0.0', '::')) { Get-LanAddresses } else { @($bindHost) })
  foreach ($a in $addresses) { Write-Host "  From other computers: ${scheme}://${a}:$Port" -ForegroundColor Green }
}
Write-Host '  Keep this window open while you use it. Press Ctrl+C (or run stop-eos.cmd) to stop.' -ForegroundColor Green
Write-Host ''
if ($network -and -not (Test-FirewallAllowsPort $Port)) {
  Write-Problem "Windows Firewall may block other computers: no inbound rule opens port $Port."
  Write-Problem 'To open it, run once in PowerShell as administrator:'
  Write-Problem "  New-NetFirewallRule -DisplayName 'EOS Monitoring (port $Port)' -Direction Inbound -Protocol TCP -LocalPort $Port -Action Allow"
  Write-Host ''
}
if (-not $NoBrowser) { Start-Process $url }
$node.WaitForExit()
$flag = Get-StopFlagPath $Port
if (Test-Path $flag) {
  Remove-Item -LiteralPath $flag -Force -ErrorAction SilentlyContinue
  Write-Ok 'EOS Monitoring stopped.'
  exit 0
}
if ($node.ExitCode -eq 0) { Write-Ok 'EOS Monitoring stopped.'; exit 0 }
Write-Problem "EOS Monitoring stopped unexpectedly (exit code $($node.ExitCode)). The messages above show why."
exit 1
