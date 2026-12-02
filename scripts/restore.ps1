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
if (-not ((Get-Content -LiteralPath $File -TotalCount 5) -match 'PostgreSQL database dump')) {
  Write-Problem 'This file is not a PostgreSQL backup made by backup.ps1 (backups from the earlier MySQL version cannot be restored).'
  exit 1
}
if (-not ((Get-Content -LiteralPath $File -Tail 5) -match 'dump complete')) {
  Write-Problem 'This file does not end with "dump complete"; it is incomplete.'
  exit 1
}
if (-not (Test-DbUp)) { Write-Problem "PostgreSQL is not running on port $($cfg.Port). Start the PostgreSQL service."; exit 1 }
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

$errFile = [IO.Path]::GetTempFileName()
$outFile = [IO.Path]::GetTempFileName()
Set-PgPassword $cfg
try {
  # One transaction (-1): on any error nothing is changed.
  $pgArgs = @(Get-PgArgs $cfg) + @('-d', $target, '-X', '-q', '-1', '-v', 'ON_ERROR_STOP=1', '-f', "`"$File`"")
  $proc = Start-Process -FilePath (Get-PgBin 'psql') -ArgumentList $pgArgs -RedirectStandardError $errFile -RedirectStandardOutput $outFile -NoNewWindow -Wait -PassThru
  $code = $proc.ExitCode
  $errors = Get-Content -LiteralPath $errFile -ErrorAction SilentlyContinue | Where-Object { $_ -notmatch '^\s*$|NOTICE' }
} finally {
  Clear-PgPassword
  Remove-Item -LiteralPath $errFile, $outFile -Force -ErrorAction SilentlyContinue
}

if ($code -ne 0) {
  Write-Problem 'The restore failed; the database was left unchanged:'
  $errors | ForEach-Object { Write-Problem $_ }
  exit 1
}
Write-Ok "Restored '$target'. Start the application again with start-eos.cmd."
exit 0
