@echo off
cd /d "%~dp0"
docker compose --env-file env/dev.env logs --tail 200 backend > backend-log.txt
echo Saved the last 200 backend log lines to backend-log.txt - send that file to Claude.
pause
