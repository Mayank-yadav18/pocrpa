@echo off
cd /d "%~dp0"
if not exist env\dev.env powershell -NoProfile -ExecutionPolicy Bypass -File scripts\setup-env.ps1
echo Starting POCRPA (first run takes 5-10 minutes)...
docker compose --env-file env/dev.env up -d --build
if errorlevel 1 (echo.
echo Something failed. Copy the error text above and send it to Claude.
pause
exit /b 1)
echo.
echo Waiting for the backend to start (about 40 seconds)...
timeout /t 40 /nobreak >nul
start http://localhost:8081
echo POCRPA is running at http://localhost:8081
pause
