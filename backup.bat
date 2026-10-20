@echo off
cd /d "%~dp0"
echo Saving a copy of the database to the backups folder...
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup.ps1 -EnvFile env\dev.env
echo.
echo Your backup is in the "backups" folder next to this file (db.sql = all data).
pause
