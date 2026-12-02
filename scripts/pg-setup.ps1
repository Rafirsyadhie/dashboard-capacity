# One-time PostgreSQL setup for EOS Monitoring on this laptop.
#   npm run local:pg-setup        or   .\scripts\pg-setup.ps1 [-Port 5432]
#
# It asks for the password of the PostgreSQL superuser (postgres) that you chose when you
# installed PostgreSQL, then:
#   - creates (or updates) the application user eos_app with a new random password,
#   - creates the databases eos_monitoring and eos_monitoring_shadow (owned by eos_app),
#     with the session time zone set to UTC (the app stores dates in UTC),
#   - writes DATABASE_URL and SHADOW_DATABASE_URL into server\.env (the previous file is kept
#     as server\.env.bak).
# Running it again is safe: existing databases are kept, eos_app only gets a new password.
param(
  [int]$Port = 5432,
  [string]$DbHost = '127.0.0.1'
)

. "$PSScriptRoot\lib\common.ps1"
$ErrorActionPreference = 'Stop'

$psql = Get-PgBin 'psql'
Write-Step "PostgreSQL client: $psql"

$envFile = Join-Path $RepoRoot 'server\.env'
if (-not (Test-Path $envFile)) {
  Copy-Item (Join-Path $RepoRoot 'server\.env.example') $envFile
  Write-Note 'server\.env did not exist; created it from server\.env.example.'
}

$secure = Read-Host '    Password of the PostgreSQL user "postgres"' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $superPw = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }

# Letters and digits only, so the password needs no escaping in SQL or in the URL.
$chars = [char[]]'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 28
$rng.GetBytes($bytes)
$appPw = -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })

$sql = @"
\set ON_ERROR_STOP on
SELECT format('CREATE ROLE eos_app LOGIN PASSWORD %L', '$appPw') WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eos_app') \gexec
ALTER ROLE eos_app WITH LOGIN PASSWORD '$appPw';
ALTER ROLE eos_app SET timezone TO 'UTC';
SELECT 'CREATE DATABASE eos_monitoring OWNER eos_app ENCODING ''UTF8'' TEMPLATE template0' WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'eos_monitoring') \gexec
SELECT 'CREATE DATABASE eos_monitoring_shadow OWNER eos_app ENCODING ''UTF8'' TEMPLATE template0' WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'eos_monitoring_shadow') \gexec
ALTER DATABASE eos_monitoring OWNER TO eos_app;
ALTER DATABASE eos_monitoring_shadow OWNER TO eos_app;
ALTER DATABASE eos_monitoring SET timezone TO 'UTC';
ALTER DATABASE eos_monitoring_shadow SET timezone TO 'UTC';
"@

$sqlFile = Join-Path ([IO.Path]::GetTempPath()) ("eos-pg-setup-{0}.sql" -f [Guid]::NewGuid().ToString('N'))
[IO.File]::WriteAllText($sqlFile, $sql, (New-Object Text.UTF8Encoding $false))
$env:PGPASSWORD = $superPw
try {
  Write-Step 'Creating the user and the databases'
  & $psql -h $DbHost -p $Port -U postgres -d postgres -q -X -f $sqlFile
  $code = $LASTEXITCODE
} finally {
  Remove-Item -LiteralPath $sqlFile -Force -ErrorAction SilentlyContinue
  Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}
if ($code -ne 0) { Write-Problem 'Setup failed (wrong postgres password, or PostgreSQL is not running on this port?).'; exit 1 }
Write-Ok 'User eos_app and databases eos_monitoring, eos_monitoring_shadow are ready'

Write-Step 'Writing server\.env'
Copy-Item $envFile "$envFile.bak" -Force
$main = "postgresql://eos_app:$appPw@${DbHost}:$Port/eos_monitoring"
$shadow = "postgresql://eos_app:$appPw@${DbHost}:$Port/eos_monitoring_shadow"
$lines = [Collections.Generic.List[string]](Get-Content $envFile)
foreach ($pair in @(@('DATABASE_URL', $main), @('SHADOW_DATABASE_URL', $shadow))) {
  $i = $lines.FindIndex([Predicate[string]]{ param($l) $l -match "^\s*$($pair[0])\s*=" })
  $value = "$($pair[0])=`"$($pair[1])`""
  if ($i -ge 0) { $lines[$i] = $value } else { $lines.Add($value) }
}
[IO.File]::WriteAllLines($envFile, $lines, (New-Object Text.UTF8Encoding $false))
Write-Ok 'Done. The previous file is in server\.env.bak.'
Write-Host ''
Write-Host '  Next: npm run db:deploy, then npm run db:seed' -ForegroundColor Green
