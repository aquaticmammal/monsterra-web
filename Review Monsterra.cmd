@echo off
setlocal
cd /d "%~dp0"
set "mode="
if exist "preview\release.json" if not exist "dist\release.json" set "mode=--preview"
where py.exe >nul 2>nul
if errorlevel 1 (
  python review_server.py --open %mode%
) else (
  py -3 review_server.py --open %mode%
)
if errorlevel 1 pause
