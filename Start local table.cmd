@echo off
setlocal
cd /d "%~dp0"
set "HOST=127.0.0.1"
set "PORT=8787"
echo Open http://127.0.0.1:8787/ in two different browser profiles.
echo Choose Online table in both windows. Leave the join code empty to host.
echo Enter the room code in the second window. Keep this window open while you play.
node server.mjs
if errorlevel 1 pause
