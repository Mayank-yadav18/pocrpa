# POCRPA backup for Windows (PowerShell).
# Usage (from the POCRPA folder):   .\scripts\backup.ps1 -EnvFile env\dev.env
# Creates backups\<timestamp>\db.sql and uploads.zip, and keeps the last 14 backups.
param([string]$EnvFile = "env\dev.env", [int]$Keep = 14)

$ErrorActionPreference = "Stop"
$vars = @{}
Get-Content $EnvFile | Where-Object { $_ -match '^\s*[^#\s].*=' } | ForEach-Object {
  $k, $v = $_ -split '=', 2; $vars[$k.Trim()] = $v.Trim()
}
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$dir = Join-Path "backups" $stamp
New-Item -ItemType Directory -Force -Path $dir | Out-Null

Write-Host "Backing up database..."
docker compose --env-file $EnvFile exec -T db pg_dump -U $vars["DB_USER"] -d $vars["DB_NAME"] --clean --if-exists > (Join-Path $dir "db.sql")

Write-Host "Backing up uploaded files..."
$uploads = $vars["UPLOADS_DIR"]
if (Test-Path $uploads) { Compress-Archive -Path "$uploads\*" -DestinationPath (Join-Path $dir "uploads.zip") -Force }

Get-ChildItem backups -Directory | Sort-Object Name -Descending | Select-Object -Skip $Keep | Remove-Item -Recurse -Force
Write-Host "Done: $dir"
