@echo off
setlocal
cd /d "%~dp0"

net session >nul 2>&1
if errorlevel 1 (
    echo Right-click install.bat and choose "Run as administrator".
    goto :end
)
if /i not "%~dp0"=="C:\SpareParts\" (
    echo This folder must be C:\SpareParts  ^(it is "%~dp0"^).
    goto :end
)
if not exist "%SystemRoot%\SysWOW64" (
    echo This package needs 64-bit Windows.
    goto :end
)
ver | findstr /c:"6.1.7600" >nul
if not errorlevel 1 (
    echo Windows 7 Service Pack 1 is required.
    goto :end
)

runtime\php\php.exe -n -r "exit(0);" >nul 2>&1
if errorlevel 1 (
    echo Installing the Microsoft Visual C++ runtime...
    start /wait "" prerequisites\vc_redist.x64.exe /install /passive /norestart
    runtime\php\php.exe -n -r "exit(0);" >nul 2>&1
    if errorlevel 1 (
        echo PHP cannot start yet. Restart the computer and run install.bat again.
        echo If it still fails, see "Troubleshooting" in INSTALL.txt.
        goto :end
    )
)

runtime\php\php.exe -n scripts\setup.php
if errorlevel 1 goto :end

rem Only administrators may change program files; services run with high privileges.
icacls C:\SpareParts /inheritance:r /grant:r *S-1-5-32-544:(OI)(CI)F *S-1-5-18:(OI)(CI)F *S-1-5-32-545:(OI)(CI)RX >nul
icacls C:\SpareParts\backups /grant *S-1-5-32-545:(OI)(CI)M >nul
icacls C:\SpareParts\conf\db-root.txt /inheritance:r /grant:r *S-1-5-32-544:F *S-1-5-18:F >nul

cscript //nologo scripts\shortcuts.vbs

echo.
echo Double-click "Spare Parts System" on the desktop to open it.
echo Sign in as admin@workshop.local / password123 and CHANGE ALL PASSWORDS.

:end
echo.
pause
