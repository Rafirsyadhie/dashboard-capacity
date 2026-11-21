# Starts the portable MySQL 8.4 instance used for development (see docs/SETUP.md, option B).
# Override the location with:  $env:EOS_MYSQL_HOME = 'E:\path\to\mysql-server'
param(
  [string]$MySqlHome = $(if ($env:EOS_MYSQL_HOME) { $env:EOS_MYSQL_HOME } else { 'D:\mysql-server' })
)

$ini = Join-Path $MySqlHome 'my.ini'
$bin = Get-ChildItem -Path $MySqlHome -Directory -Filter 'mysql-8*' | Select-Object -First 1
if (-not $bin -or -not (Test-Path $ini)) {
  Write-Error "MySQL not found in $MySqlHome (expected my.ini and a mysql-8.x folder)."
  exit 1
}

$mysqld = Join-Path $bin.FullName 'bin\mysqld.exe'
$admin = Join-Path $bin.FullName 'bin\mysqladmin.exe'

$running = Get-Process mysqld -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $mysqld }
if ($running -and -not (Get-NetTCPConnection -LocalPort 3307 -State Listen -ErrorAction SilentlyContinue)) {
  # The port closes about a second before the process exits; wait for a shutdown to finish.
  Write-Host 'MySQL is still shutting down; waiting...'
  $running | Wait-Process -Timeout 30 -ErrorAction SilentlyContinue
  $running = Get-Process mysqld -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $mysqld }
}
if ($running) {
  Write-Host "MySQL is already running (PID $(@($running.Id) -join ', '))."
  exit 0
}

Start-Process -FilePath $mysqld -ArgumentList "--defaults-file=`"$ini`"" -WindowStyle Hidden
Write-Host 'Starting MySQL...'
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Milliseconds 500
  & $admin "--defaults-file=$ini" --connect-timeout=1 -u root ping 2>$null | Out-Null
  if ($LASTEXITCODE -eq 0 -or (Get-NetTCPConnection -LocalPort 3307 -State Listen -ErrorAction SilentlyContinue)) {
    Write-Host 'MySQL is up on 127.0.0.1:3307.'
    exit 0
  }
}
Write-Warning "MySQL did not respond yet; check $MySqlHome\mysqld.err"
