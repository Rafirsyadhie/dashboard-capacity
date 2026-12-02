# Stops the EOS application. PostgreSQL is a Windows service and keeps running (it uses
# little memory when idle and starts with Windows).
#   stop-eos.cmd, or .\scripts\stop.ps1 [-Port 4000]
param(
  [int]$Port = 4000
)

. "$PSScriptRoot\lib\common.ps1"

$proc = Get-ListeningProcess $Port
if (-not $proc) { Write-Note "The application is not running on port $Port." }
elseif (Test-IsEosServer $proc) {
  Write-Step 'Stopping the EOS application'
  # A forced stop is safe: PostgreSQL rolls back any unfinished transaction.
  New-Item -ItemType File -Force -Path (Get-StopFlagPath $Port) | Out-Null
  & taskkill.exe /PID $proc.ProcessId /T /F | Out-Null
  Write-Ok 'Application stopped'
} else {
  Write-Problem "Port $Port is used by another program ($([string]$proc.Name)); it was left running."
}

exit 0
