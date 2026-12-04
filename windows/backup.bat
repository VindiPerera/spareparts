@echo off
cd /d "%~dp0"
runtime\php\php.exe -c conf\php.ini scripts\backup.php
pause
