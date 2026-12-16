@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (python sandbox_lan.py) else (py -3 sandbox_lan.py)
pause
