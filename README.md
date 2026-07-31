# 🎨 Solo Game Material Designer

Ein lokaler Design-Editor für Spielmaterial — Karten, Tracker und Vorlagen. Läuft vollständig offline als einzelne ausführbare Datei.

---

## ✨ Features

| Funktion | Details |
|---|---|
| **Zeichenwerkzeuge** | Rechteck, Kreis, Dreieck, Linie, Text |
| **Text** | Schriftart & -größe frei wählbar, Inline-Bearbeitung per Button |
| **Verschieben & Kopieren** | Drag-to-move, Ctrl+C / Ctrl+V mit Offset |
| **Kartenformate** | Poker (89×64 mm), Tarot (70×120 mm), Euro (59×92 mm), Quadrat (80×80 mm) |
| **Hintergrundfarbe** | Frei wählbar pro Dokument |
| **Export** | SVG · PNG (300 dpi) · PDF (via Browser-Druck) |
| **Projekt speichern** | `.sgmd`-Datei (JSON), Ctrl+S |
| **Projekt laden** | `.sgmd`-Datei wieder öffnen |
| **Dark Mode** | Systemeinstellung wird erkannt, manuell umschaltbar |

---

## 🚀 Schnellstart (Windows)

### Voraussetzung
[Go 1.21+](https://golang.org/dl/) installiert.

### Option A – Doppelklick
```
START.bat
```

### Option B – PowerShell
```powershell
powershell -ExecutionPolicy Bypass -File setup.ps1
```

### Option C – Manuell
```bat
go build -o designer-server.exe .
designer-server.exe
```

Der Browser öffnet sich automatisch auf `http://127.0.0.1:6006`.

---

## 📁 Projektstruktur

```
eigener_designer/
├── static/               ← Webinhalt (HTML · CSS · JS)
│   ├── index.html
│   ├── style.css
│   └── app.js
├── main.go               ← Go-Server (bettet static/ ein)
├── go.mod
├── START.bat             ← Windows Schnellstart
├── setup.ps1             ← PowerShell Schnellstart
├── LICENSE
└── README.md
```

> **`static/` ist vollständig eigenständig** und kann direkt auf GitHub Pages, Netlify oder einen beliebigen Webserver hochgeladen werden — ohne Go-Server, ohne Build-Schritt.

---

## 🌐 Als statische Website deployen

Den Inhalt von `static/` direkt hochladen — fertig:

```
static/index.html  →  https://example.com/index.html
static/style.css   →  https://example.com/style.css
static/app.js      →  https://example.com/app.js
```

**GitHub Pages:** Repository → Settings → Pages → Source: `static/` Ordner.

---

## 💾 Dateiformat `.sgmd`

Projekte werden als strukturiertes JSON gespeichert:

```json
{
  "version": 1,
  "currentProject": { "name": "Mein Spiel", "documents": [...] },
  "documents": { ... },
  "pages":     { ... },
  "layers":    { ... },
  "elements":  { ... }
}
```

---

## ⌨️ Tastenkürzel

| Kürzel | Funktion |
|---|---|
| `S` | Wählen-Werkzeug |
| `T` | Text-Werkzeug |
| `R` | Rechteck-Werkzeug |
| `C` | Kreis-Werkzeug |
| `L` | Linien-Werkzeug |
| `Ctrl+C` | Element kopieren |
| `Ctrl+V` | Element einfügen (+5 mm Offset) |
| `Ctrl+S` | Projekt speichern |
| `Delete` | Markiertes Element löschen |

---

## 🛠️ Technologie

- **Frontend** — Vanilla HTML5 · CSS3 · JavaScript ES6+, keine externen Bibliotheken
- **Backend** — Go 1.21+, [`embed`](https://pkg.go.dev/embed) für Single-Binary-Deployment
- **Build** — Eine einzige `.exe`, alle Webdateien eingebettet, Zero Dependencies

---

## 📄 Lizenz

[MIT](LICENSE)
