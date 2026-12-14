@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting AERO-X 3D Airplane Scene at http://localhost:3080 ...
start "" "http://localhost:3080"
node server.js
pause
