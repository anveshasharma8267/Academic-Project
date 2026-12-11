# FemSense AI — Interactive Local MySQL User & Environment Setup (Windows PowerShell)
# - Does NOT touch or modify any unrelated databases.
# - Prompts securely in your local terminal (secrets are never logged or printed).
# - Creates isolated test DBs (if absent), least-privilege users, updates backend/.env,
#   and runs Alembic migrations automatically.

$ErrorActionPreference = "Stop"

$BackendDir = Split-Path -Parent $PSScriptRoot
$EnvFile = Join-Path $BackendDir ".env"
$MysqlExe = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"

if (-not (Test-Path $MysqlExe)) {
    $cmd = Get-Command mysql -ErrorAction SilentlyContinue
    if ($cmd) { $MysqlExe = $cmd.Source } else { throw "mysql.exe not found. Run backend/sql/create_databases.sql in MySQL Workbench." }
}

Write-Host "=== FemSense AI Local MySQL User & Schema Setup ===" -ForegroundColor Cyan
Write-Host "This script creates ONLY femsense_health_test, femsense_welfare_test (if missing),"
Write-Host "and least-privilege users 'femsense_health_app' & 'femsense_welfare_app'."
Write-Host "Unrelated databases are never modified or deleted." -ForegroundColor Yellow

$confirm = Read-Host "Proceed with creating least-privilege MySQL users? (yes/no)"
if ($confirm -ne "yes") {
    Write-Host "Cancelled by user."
    exit 0
}

$rootSec = Read-Host "Enter MySQL root password" -AsSecureString
$healthSec = Read-Host "Choose new password for 'femsense_health_app'" -AsSecureString
$welfareSec = Read-Host "Choose new password for 'femsense_welfare_app'" -AsSecureString

$bstrRoot = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($rootSec)
$bstrHealth = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($healthSec)
$bstrWelfare = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($welfareSec)

try {
    $rootPlain = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstrRoot)
    $healthPlain = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstrHealth)
    $welfarePlain = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstrWelfare)

    $escapeSql = { param($s) $s.Replace("\", "\\").Replace("'", "''") }
    $healthEsc = & $escapeSql $healthPlain
    $welfareEsc = & $escapeSql $welfarePlain

    $sql = @"
CREATE DATABASE IF NOT EXISTS ``femsense_health`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS ``femsense_welfare`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS ``femsense_health_test`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS ``femsense_welfare_test`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'femsense_health_app'@'localhost' IDENTIFIED BY '$healthEsc';
ALTER USER 'femsense_health_app'@'localhost' IDENTIFIED BY '$healthEsc';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP ON ``femsense_health``.* TO 'femsense_health_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP ON ``femsense_health_test``.* TO 'femsense_health_app'@'localhost';

CREATE USER IF NOT EXISTS 'femsense_welfare_app'@'localhost' IDENTIFIED BY '$welfareEsc';
ALTER USER 'femsense_welfare_app'@'localhost' IDENTIFIED BY '$welfareEsc';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP ON ``femsense_welfare``.* TO 'femsense_welfare_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP ON ``femsense_welfare_test``.* TO 'femsense_welfare_app'@'localhost';

FLUSH PRIVILEGES;
"@

    $env:MYSQL_PWD = $rootPlain
    $sql | & $MysqlExe -h localhost -P 3306 -u root
    $env:MYSQL_PWD = ""
    if ($LASTEXITCODE -ne 0) { throw "MySQL provisioning failed with exit code $LASTEXITCODE." }

    if (-not (Test-Path $EnvFile)) {
        & "$BackendDir\.venv\Scripts\python.exe" "$BackendDir\scripts\generate_jwt_secret.py" | Out-Null
    }

    $lines = Get-Content $EnvFile -Encoding UTF8
    $updatedLines = foreach ($line in $lines) {
        if ($line -match '^MYSQL_HEALTH_PASSWORD=') { "MYSQL_HEALTH_PASSWORD=$healthPlain" }
        elseif ($line -match '^MYSQL_WELFARE_PASSWORD=') { "MYSQL_WELFARE_PASSWORD=$welfarePlain" }
        else { $line }
    }
    Set-Content -Path $EnvFile -Value $updatedLines -Encoding UTF8

    Write-Host "Running Alembic migrations via init_database.py..." -ForegroundColor Cyan
    & "$BackendDir\.venv\Scripts\python.exe" "$BackendDir\scripts\init_database.py"
    & "$BackendDir\.venv\Scripts\python.exe" "$BackendDir\scripts\verify_connections.py"
} finally {
    $env:MYSQL_PWD = ""
    [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstrRoot)
    [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstrHealth)
    [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstrWelfare)
}
