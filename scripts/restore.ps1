# Restores a backup made by backup.ps1. This REPLACES all data in the target database.
#   .\scripts\restore.ps1 -File D:\eos-backups\eos_monitoring-20261121-080000.sql
# The current data is backed up first (label "pre-restore"), so a restore can itself be undone.
# Stop the application before restoring (stop-eos.cmd).
param(
  [Parameter(Mandatory = $true)][string]$File,
  [string]$Database = '',
  [int]$Port = 4000,
  [switch]$Yes
)

. "$PSScriptRoot\lib\common.ps1"

$cfg = Get-DbConfig
$target = $(if ($Database) { $Database } else { $cfg.Database })
$isAppDatabase = $target -eq $cfg.Database

if (-not (Test-Path -LiteralPath $File)) { Write-Problem "Backup file not found: $File"; exit 1 }
$File = (Resolve-Path -LiteralPath $File).Path
if (-not ((Get-Content -LiteralPath $File -Tail 3) -match 'Dump completed')) {
  Write-Problem 'This file does not end with "Dump completed"; it is incomplete or not a backup made by backup.ps1.'
  exit 1
}
if (-not (Test-MySqlUp)) { Write-Problem "MySQL is not running on port $($cfg.Port). Start it with scripts\mysql-start.ps1."; exit 1 }
if ($isAppDatabase -and (Test-IsEosServer (Get-ListeningProcess $Port))) {
  Write-Problem 'The EOS application is running. Stop it first (stop-eos.cmd), then restore.'
  exit 1
}

Write-Step "Restore '$target' from $(Split-Path $File -Leaf)"
Write-Host "    Every table in '$target' will be replaced by the contents of the backup." -ForegroundColor Yellow
if (-not $Yes) {
  $answer = Read-Host "    Type RESTORE to continue"
  if ($answer -cne 'RESTORE') { Write-Note 'Cancelled; nothing was changed.'; exit 1 }
}

if ($isAppDatabase) {
  & "$PSScriptRoot\backup.ps1" -Label 'pre-restore' -Quiet
  if ($LASTEXITCODE -ne 0) { Write-Problem 'Could not back up the current data, so the restore was not started.'; exit 1 }
}

$cnf = New-ClientOptionFile $cfg
$errFile = [IO.Path]::GetTempFileName()
try {
  # Feed the file to mysql as stdin, byte-for-byte.
  $proc = Start-Process -FilePath (Get-MySqlBin 'mysql') -ArgumentList "--defaults-file=`"$cnf`"", $target `
    -RedirectStandardInput $File -RedirectStandardError $errFile -NoNewWindow -Wait -PassThru
  $code = $proc.ExitCode
  $errors = Get-Content -LiteralPath $errFile -ErrorAction SilentlyContinue | Where-Object { $_ -notmatch 'Using a password' }
} finally {
  Remove-Item -LiteralPath $cnf, $errFile -Force -ErrorAction SilentlyContinue
}

if ($code -ne 0) {
  Write-Problem 'The restore failed:'
  $errors | ForEach-Object { Write-Problem $_ }
  if ($isAppDatabase) { Write-Problem 'Restore the "pre-restore" backup just made to return to the previous state.' }
  exit 1
}
Write-Ok "Restored '$target'. Start the application again with start-eos.cmd."
exit 0
