@echo off
cd /d "%~dp0"
net session >nul 2>&1
if errorlevel 1 (
    echo Right-click restore.bat and choose "Run as administrator".
    pause
    exit /b 1
)
set "FOLDER="
set /p FOLDER=Full path of the backup folder (for example C:\SpareParts\backups\2026-12-04_101500): 
runtime\php\php.exe -c conf\php.ini scripts\restore.php "%FOLDER%"
pause
