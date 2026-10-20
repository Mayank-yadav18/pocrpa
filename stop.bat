@echo off
cd /d "%~dp0"
echo Saving a backup of your data first...
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup.ps1 -EnvFile env\dev.env
docker compose --env-file env/dev.env down
echo POCRPA stopped. Your data is kept (backup is in the "backups" folder).
pause
