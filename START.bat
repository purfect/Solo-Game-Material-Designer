@echo off
REM Quick Start für Solo Game Material Designer
cd /d "%~dp0"

echo [0/3] Stoppe bereits laufende Instanzen...
taskkill /F /IM designer-server.exe >nul 2>&1
timeout /t 1 /nobreak >nul 2>&1

go version >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo Go nicht gefunden. Bitte installieren: https://golang.org/dl
    pause
    exit /b 1
)

echo.
echo ==================================
echo  Solo Game Material Designer
echo ==================================
echo.
echo [1/3] Kompiliere...
go build -o designer-server.exe -ldflags="-s -w" .

if not exist designer-server.exe (
    echo Kompilierung fehlgeschlagen!
    pause
    exit /b 1
)

echo [2/3] Starte Server...
if not exist projects mkdir projects

echo.
echo Designer gestartet auf: http://127.0.0.1:6006
echo.

designer-server.exe
pause
