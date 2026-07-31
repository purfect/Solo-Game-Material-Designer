# Start-Skript für Solo Game Material Designer
# Ausführen: powershell -ExecutionPolicy Bypass -File setup.ps1

Write-Host "======================================" -ForegroundColor Green
Write-Host " Solo Game Material Designer" -ForegroundColor Green
Write-Host "======================================" -ForegroundColor Green
Write-Host ""

# Beende bereits laufende Instanzen
Write-Host "[0/3] Stoppe laufende Instanzen..." -ForegroundColor Cyan
Get-Process designer-server -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500

# Prüfe Go
Write-Host "[1/3] Prüfe Go..." -ForegroundColor Cyan
if (-not (Get-Command go -ErrorAction SilentlyContinue)) {
    Write-Host "  Go nicht gefunden. Bitte installieren: https://golang.org/dl" -ForegroundColor Red
    Read-Host "Enter zum Beenden"
    exit 1
}
Write-Host "  OK: $(go version)" -ForegroundColor Green

# Build
Write-Host "[2/3] Kompiliere..." -ForegroundColor Cyan
$env:GOOS = "windows"; $env:GOARCH = "amd64"
go build -o designer-server.exe -ldflags="-s -w" .

if (-not (Test-Path designer-server.exe)) {
    Write-Host "  Build fehlgeschlagen" -ForegroundColor Red
    Read-Host "Enter zum Beenden"
    exit 1
}
Write-Host "  OK: designer-server.exe erstellt" -ForegroundColor Green

# Starte
Write-Host "[3/3] Starte Server..." -ForegroundColor Cyan
if (-not (Test-Path "projects")) { New-Item -ItemType Directory -Path "projects" | Out-Null }

Write-Host ""
Write-Host "  Designer läuft auf: http://127.0.0.1:6006" -ForegroundColor Green
Write-Host "  Ctrl+C zum Beenden" -ForegroundColor Yellow
Write-Host ""

& ".\designer-server.exe"

Write-Host "======================================" -ForegroundColor Green
Write-Host " Solo Game Material Designer Setup" -ForegroundColor Green
Write-Host "======================================" -ForegroundColor Green
Write-Host ""

# Beende bereits laufende Prozesse
Write-Host "[0/4] Stoppe bereits laufende Instanzen..." -ForegroundColor Cyan
Get-Process designer-server -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500

# Prüfe Go Installation
Write-Host "[1/4] Prüfe Go Installation..." -ForegroundColor Cyan
$goInstalled = $null -ne (Get-Command go -ErrorAction SilentlyContinue)

if (-not $goInstalled) {
    Write-Host "  ⚠️  Go nicht gefunden. Bitte Go 1.21 von https://golang.org/dl installieren" -ForegroundColor Yellow
    Write-Host "  Starten Sie dieses Skript danach erneut." -ForegroundColor Yellow
    Read-Host "Drücken Sie Enter zum Beenden"
    exit 1
}

Write-Host "  ✅ $(go version)" -ForegroundColor Green
Write-Host ""

# Wechsel zum Backend-Verzeichnis
Write-Host "[2/4] Kompiliere Backend..." -ForegroundColor Cyan
Push-Location backend

# Download Dependencies
Write-Host "  📚 Lade Go-Module..." -ForegroundColor Cyan
go mod download
go mod tidy

# Baue Executable
Write-Host "  🔨 Kompiliere designer-server.exe..." -ForegroundColor Cyan
$env:GOOS = "windows"
$env:GOARCH = "amd64"
go build -o designer-server.exe -ldflags="-s -w" main.go

if (-not (Test-Path designer-server.exe)) {
    Write-Host "  ❌ Build fehlgeschlagen" -ForegroundColor Red
    Pop-Location
    Read-Host "Drücken Sie Enter zum Beenden"
    exit 1
}

Write-Host "  ✅ Backend erfolgreich kompiliert" -ForegroundColor Green
Pop-Location
Write-Host ""

# Erstelle Projektverzeichnis
Write-Host "[3/4] Erstelle Projekt-Verzeichnis..." -ForegroundColor Cyan
if (-not (Test-Path "projects")) {
    New-Item -ItemType Directory -Path "projects" | Out-Null
}
Write-Host "  ✅ Verzeichnis vorbereitet" -ForegroundColor Green
Write-Host ""

# Starte Server
Write-Host "[4/4] Starte Designer Server..." -ForegroundColor Cyan
Write-Host ""
Write-Host "🎨 Solo Game Material Designer wird gestartet..." -ForegroundColor Green
Write-Host "📍 Adresse: http://127.0.0.1:6006" -ForegroundColor Green
Write-Host "💾 Projekte: $((Get-Location).Path)\projects" -ForegroundColor Green
Write-Host ""
Write-Host "💡 Hinweis: Drücken Sie Ctrl+C zum Beenden" -ForegroundColor Yellow
Write-Host ""

# Starte den Server
& "./backend/designer-server.exe"
