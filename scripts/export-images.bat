@echo off
REM Packs the three ready-built Docker images into ONE file (pocrpa-images.tar)
REM so the portal can be installed on a machine that cannot download from the internet.
REM Run this on a machine where start.bat has already worked.
cd /d "%~dp0\.."
echo Saving images (this can take a minute)...
docker save -o pocrpa-images.tar postgres:16-alpine pocrpa-backend:latest pocrpa-frontend:latest
if errorlevel 1 (echo.
echo Failed. Run start.bat once first so the images exist, then try again.
pause
exit /b 1)
echo.
echo Done: pocrpa-images.tar  - copy it together with the POCRPA folder to the other machine,
echo then double-click start-offline.bat there.
pause
