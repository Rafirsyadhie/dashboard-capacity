# Stops the portable MySQL 8.4 development instance cleanly (asks for the root password).
param(
  [string]$MySqlHome = $(if ($env:EOS_MYSQL_HOME) { $env:EOS_MYSQL_HOME } else { 'D:\mysql-server' })
)

$ini = Join-Path $MySqlHome 'my.ini'
$bin = Get-ChildItem -Path $MySqlHome -Directory -Filter 'mysql-8*' | Select-Object -First 1
$admin = Join-Path $bin.FullName 'bin\mysqladmin.exe'
& $admin "--defaults-file=$ini" -u root -p shutdown
if ($LASTEXITCODE -eq 0) { Write-Host 'MySQL stopped.' }
