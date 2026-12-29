@echo off
setlocal
cd /d "%~dp0"
where py.exe >nul 2>nul
if errorlevel 1 (
  python review_server.py --open
) else (
  py -3 review_server.py --open
)
if errorlevel 1 pause
