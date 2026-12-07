@echo off
cd /d "%~dp0"
net session >nul 2>&1
if errorlevel 1 (
    echo Right-click uninstall.bat and choose "Run as administrator".
    pause
    exit /b 1
)
echo This removes the services and icons. Your data and backups stay in C:\SpareParts.
pause
net stop SparePartsWeb
net stop SparePartsDB
sc delete SparePartsWeb
sc delete SparePartsDB
schtasks /delete /tn SparePartsSync /f
netsh advfirewall firewall delete rule name="Spare Parts System"
del "%PUBLIC%\Desktop\Spare Parts System.lnk"
del "%ProgramData%\Microsoft\Windows\Start Menu\Programs\Spare Parts System.lnk"
pause
