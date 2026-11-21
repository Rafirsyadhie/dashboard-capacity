# Stops the EOS application and then MySQL (cleanly, so no recovery is needed next time).
#   stop-eos.cmd, or .\scripts\stop.ps1 [-KeepMySql] [-Port 4000]
param(
  [int]$Port = 4000,
  [switch]$KeepMySql
)

. "$PSScriptRoot\lib\common.ps1"

$proc = Get-ListeningProcess $Port
if (-not $proc) { Write-Note "The application is not running on port $Port." }
elseif (Test-IsEosServer $proc) {
  Write-Step 'Stopping the EOS application'
  # A forced stop is safe: MySQL rolls back any unfinished transaction.
  New-Item -ItemType File -Force -Path (Get-StopFlagPath $Port) | Out-Null
  & taskkill.exe /PID $proc.ProcessId /T /F | Out-Null
  Write-Ok 'Application stopped'
} else {
  Write-Problem "Port $Port is used by another program ($([string]$proc.Name)); it was left running."
}

if ($KeepMySql) { exit 0 }
if (-not (Test-MySqlUp)) { Write-Note 'MySQL is not running.'; exit 0 }

Write-Step 'Stopping MySQL'
$cfg = Get-DbConfig
# Shutting down needs the MySQL root account. Its password is read from the local
# credentials file made during setup; without that file you are asked for it.
$credFile = Join-Path (Get-MySqlHome) 'CREDENTIALS-local.txt'
$rootPw = $null
if (Test-Path $credFile) {
  $line = Get-Content $credFile | Where-Object { $_ -match '^root password:\s*' } | Select-Object -First 1
  if ($line) { $rootPw = ($line -replace '^root password:\s*', '').Trim() }
}
if (-not $rootPw) {
  $secure = Read-Host '    MySQL root password' -AsSecureString
  $rootPw = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
}
$cnf = New-ClientOptionFile $cfg -User 'root' -Password $rootPw
try {
  & (Get-MySqlBin 'mysqladmin') "--defaults-file=$cnf" shutdown
  $code = $LASTEXITCODE
} finally {
  Remove-Item -LiteralPath $cnf -Force -ErrorAction SilentlyContinue
}
if ($code -ne 0) { Write-Problem 'MySQL did not stop (wrong root password?).'; exit 1 }
# Wait until the process has exited, not only the port (it lags by about a second),
# so start-eos.cmd right afterwards does not mistake it for a running server.
$mysqlHome = Get-MySqlHome
for ($i = 0; $i -lt 60; $i++) {
  $left = Get-Process mysqld -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$mysqlHome*" }
  if (-not $left -and -not (Test-MySqlUp)) { break }
  Start-Sleep -Milliseconds 500
}
Write-Ok 'MySQL stopped'
exit 0
