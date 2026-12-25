@echo off
setlocal
title IEEE CIS website
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto nonode
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)"
if errorlevel 1 goto nonode

echo.
echo  [1/3] Getting everything the site needs. The first time takes a few minutes.
echo.
call npm install --no-audit --no-fund --prefer-offline
if errorlevel 1 goto failed

echo.
echo  [2/3] Building the site.
echo.
call npm run build
if errorlevel 1 goto failed

echo.
echo  [3/3] Starting. Your browser will open http://localhost:3000 in a moment.
echo        Keep this window open while you use the site. Close it to stop.
echo.
start "" /min cmd /c "timeout /t 4 /nobreak >nul & start http://localhost:3000"
call npm run start
if errorlevel 1 goto failed
exit /b 0

:nonode
echo.
echo  This site needs Node.js 20.9 or newer.
echo  Install the LTS version from https://nodejs.org and double-click this file again.
echo.
pause
exit /b 1

:failed
echo.
echo  Something went wrong. The lines above say what.
echo  If they mention port 3000, another program is using it. Close that and try again.
echo.
pause
exit /b 1
