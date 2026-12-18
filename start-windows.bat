@echo off
REM Double-click to start Metro Shoes with Node.js (no install needed, only Node).
where node >nul 2>nul || (echo Node.js is not installed. Get it from https://nodejs.org & pause & exit /b 1)
start "" http://localhost:3000
node local-server.js
pause
