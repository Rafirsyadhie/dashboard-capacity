# Backs up the EOS database to a .sql file (default folder D:\eos-backups) and keeps the newest 30.
#   .\scripts\backup.ps1                    manual backup
#   .\scripts\backup.ps1 -Label pre-import  adds a label to the file name
# Restore with .\scripts\restore.ps1 -File <path>.
param(
  [string]$Label = '',
  [int]$Keep = 30,
  [switch]$Quiet
)

. "$PSScriptRoot\lib\common.ps1"

$cfg = Get-DbConfig
if (-not (Test-DbUp)) {
  Write-Problem "PostgreSQL is not running on port $($cfg.Port). Start the PostgreSQL service (or run start-eos.cmd)."
  exit 1
}

$dir = Get-BackupDir
$safeLabel = ($Label -replace '[^A-Za-z0-9_-]', '')
$name = '{0}-{1}{2}.sql' -f $cfg.Database, (Get-Date -Format 'yyyyMMdd-HHmmss'), $(if ($safeLabel) { "-$safeLabel" } else { '' })
$file = Join-Path $dir $name
if (-not $Quiet) { Write-Step "Backing up database '$($cfg.Database)'" }

Set-PgPassword $cfg
try {
  # Plain SQL that drops and recreates every object, so restore.ps1 can load it into the same database.
  # -f writes the dump byte-for-byte (redirecting through PowerShell would re-encode it).
  & (Get-PgBin 'pg_dump') @(Get-PgArgs $cfg) --format=plain --clean --if-exists --no-owner --no-privileges --encoding=UTF8 -f $file $cfg.Database
  $code = $LASTEXITCODE
} finally {
  Clear-PgPassword
}

# pg_dump writes this footer only when the dump finished.
$complete = (Test-Path $file) -and ((Get-Content -LiteralPath $file -Tail 5) -match 'dump complete')
if ($code -ne 0 -or -not $complete) {
  Remove-Item -LiteralPath $file -Force -ErrorAction SilentlyContinue
  Write-Problem 'The backup failed; no file was kept.'
  exit 1
}

# Only PostgreSQL dumps count: backups from the earlier MySQL version of the app are never removed.
$old = Get-ChildItem -Path $dir -Filter "$($cfg.Database)-*.sql" |
  Where-Object { (Get-Content -LiteralPath $_.FullName -TotalCount 5) -match 'PostgreSQL database dump' } |
  Sort-Object LastWriteTime -Descending | Select-Object -Skip $Keep
$old | Remove-Item -Force -ErrorAction SilentlyContinue

$sizeMb = [math]::Round((Get-Item -LiteralPath $file).Length / 1MB, 2)
if ($Quiet) { Write-Note "Backup saved: $file ($sizeMb MB)" }
else {
  Write-Ok "Saved $file ($sizeMb MB)"
  if ($old) { Write-Note "Removed $(@($old).Count) old backup(s); the newest $Keep are kept." }
}
exit 0
