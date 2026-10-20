@echo off
REM Starts POCRPA from the pre-built images in pocrpa-images.tar (no internet needed).
cd /d "%~dp0"
if not exist pocrpa-images.tar (echo pocrpa-images.tar not found next to this file.
pause
exit /b 1)
echo Loading images...
docker load -i pocrpa-images.tar
if errorlevel 1 (echo Could not load the images. Is Docker running?
pause
exit /b 1)
docker compose --env-file env/dev.env up -d --no-build
if errorlevel 1 (echo.
echo Something failed. Copy the error text above and send it to Claude.
pause
exit /b 1)
echo Waiting for the backend to start (about 40 seconds)...
timeout /t 40 /nobreak >nul
start http://localhost:8081
echo POCRPA is running at http://localhost:8081
pause
