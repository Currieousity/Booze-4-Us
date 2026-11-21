@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 LTS from nodejs.org, then run this file again.
  pause
  exit /b 1
)
node server/index.js
pause
