# Restore a backup (Windows). Usage:  .\scripts\restore.ps1 -EnvFile env\dev.env -Backup backups\20261006-120000
# WARNING: replaces the current database contents.
param([Parameter(Mandatory)][string]$Backup, [string]$EnvFile = "env\dev.env")
$ErrorActionPreference = "Stop"
$vars = @{}
Get-Content $EnvFile | Where-Object { $_ -match '^\s*[^#\s].*=' } | ForEach-Object { $k, $v = $_ -split '=', 2; $vars[$k.Trim()] = $v.Trim() }
Write-Host "Restoring database from $Backup\db.sql ..."
Get-Content "$Backup\db.sql" -Raw | docker compose --env-file $EnvFile exec -T db psql -U $vars["DB_USER"] -d $vars["DB_NAME"]
if (Test-Path "$Backup\uploads.zip") {
  New-Item -ItemType Directory -Force -Path $vars["UPLOADS_DIR"] | Out-Null
  Expand-Archive -Path "$Backup\uploads.zip" -DestinationPath $vars["UPLOADS_DIR"] -Force
}
Write-Host "Restore complete. Restart the app:  docker compose --env-file $EnvFile restart backend"
