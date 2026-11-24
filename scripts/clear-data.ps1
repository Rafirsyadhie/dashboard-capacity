# Empties the EOS data (records, inventory, patching, import and report history) before loading real data.
# Users, roles, settings, mappings and the audit log are kept. A backup is made first,
# so the old data can be brought back with restore.ps1.
#   .\scripts\clear-data.ps1
param([switch]$Yes)

. "$PSScriptRoot\lib\common.ps1"
Set-Location $RepoRoot

if (-not (Test-MySqlUp)) { Write-Problem 'MySQL is not running. Start it with scripts\mysql-start.ps1 (or start-eos.cmd).'; exit 1 }

Write-Step 'Checking what would be removed'
& npm.cmd run --silent db:clear-data -w server
if ($LASTEXITCODE -ne 0) { Write-Problem 'Could not read the database.'; exit 1 }

if (-not $Yes) {
  Write-Host ''
  $answer = Read-Host '    Type DELETE to remove this data (a backup is made first)'
  if ($answer -cne 'DELETE') { Write-Note 'Cancelled; nothing was changed.'; exit 1 }
}

Write-Step 'Backing up first'
& "$PSScriptRoot\backup.ps1" -Label 'pre-clear' -Quiet
if ($LASTEXITCODE -ne 0) { Write-Problem 'The backup failed, so nothing was removed.'; exit 1 }

Write-Step 'Removing data'
& npm.cmd run --silent db:clear-data -w server -- --yes
if ($LASTEXITCODE -ne 0) { Write-Problem 'Removing failed; the database was left unchanged.'; exit 1 }

if (Test-IsEosServer (Get-ListeningProcess 4000)) {
  Write-Note 'The running application shows the empty data within a minute (cached figures expire).'
}
Write-Ok 'Ready for the real workbook: open Data Import in the application.'
exit 0
