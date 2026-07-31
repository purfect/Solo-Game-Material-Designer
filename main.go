package main

import (
	"embed"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"time"
)

//go:embed static/*
var staticFS embed.FS

type Config struct {
	Port             int
	Host             string
	ProjectDir       string
	OpenBrowser      bool
	AllowLAN         bool
	AutoSaveInterval int
	MaxProjectSize   int64
}

var config = Config{
	Port:             6006,
	Host:             "127.0.0.1",
	ProjectDir:       "projects",
	OpenBrowser:      true,
	AllowLAN:         false,
	AutoSaveInterval: 30000,
	MaxProjectSize:   100 * 1024 * 1024, // 100 MB
}

func main() {
	// Erstelle Projektverzeichnis
	if err := os.MkdirAll(config.ProjectDir, 0755); err != nil {
		log.Fatalf("Fehler beim Erstellen des Projektverzeichnisses: %v", err)
	}

	// Setup Routes
	mux := http.NewServeMux()

	// API Routes
	mux.HandleFunc("/api/health", handleHealth)
	mux.HandleFunc("/api/projects", handleProjects)
	mux.HandleFunc("/api/projects/", handleProjectDetail)
	mux.HandleFunc("/api/config", handleConfig)

	// Static Files - serve static/
	fsys, _ := fs.Sub(staticFS, "static")
	fileServer := http.FileServer(http.FS(fsys))

	// Alle anderen Routes (SPA Fallback)
	mux.Handle("/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Spezielle Handling für /api (sollte schon oben handled werden)
		if r.URL.Path == "/" {
			indexFile, _ := fsys.Open("index.html")
			if indexFile != nil {
				w.Header().Set("Content-Type", "text/html; charset=utf-8")
				io.Copy(w, indexFile)
				indexFile.Close()
			}
			return
		}

		// Prüfe ob Datei existiert
		if _, err := fs.Stat(fsys, r.URL.Path[1:]); err == nil {
			fileServer.ServeHTTP(w, r)
		} else {
			// Fallback auf index.html für SPA
			indexFile, _ := fsys.Open("index.html")
			if indexFile != nil {
				w.Header().Set("Content-Type", "text/html; charset=utf-8")
				io.Copy(w, indexFile)
				indexFile.Close()
			}
		}
	}))

	// Server Adresse
	addr := fmt.Sprintf("%s:%d", config.Host, config.Port)
	url := fmt.Sprintf("http://%s:%d", config.Host, config.Port)

	// Server starten
	server := &http.Server{
		Addr:         addr,
		Handler:      mux,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	log.Printf("🎨 Solo Game Material Designer Server gestartet")
	log.Printf("📍 Adresse: %s", url)
	log.Printf("📁 Projekte: %s", config.ProjectDir)

	// Browser öffnen wenn gewünscht
	if config.OpenBrowser {
		go func() {
			time.Sleep(1 * time.Second)
			openBrowser(url)
		}()
	}

	// Server starten
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("Server Fehler: %v", err)
	}
}

func handleHealth(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status":  "ok",
		"version": "0.1.0",
		"time":    time.Now().Unix(),
	})
}

func handleConfig(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(config)
}

func handleProjects(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		// Liste Projekte
		entries, err := os.ReadDir(config.ProjectDir)
		if err != nil {
			http.Error(w, "Fehler beim Lesen von Projekten", http.StatusInternalServerError)
			return
		}

		projects := []map[string]interface{}{}
		for _, entry := range entries {
			if entry.IsDir() {
				info, _ := entry.Info()
				projects = append(projects, map[string]interface{}{
					"name":     entry.Name(),
					"size":     info.Size(),
					"modified": info.ModTime(),
				})
			}
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(projects)
	} else if r.Method == http.MethodPost {
		// Erstelle neues Projekt
		var body map[string]interface{}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			http.Error(w, "Ungültiges JSON", http.StatusBadRequest)
			return
		}

		projectName := body["name"].(string)
		projectPath := filepath.Join(config.ProjectDir, projectName)

		if err := os.MkdirAll(projectPath, 0755); err != nil {
			http.Error(w, "Fehler beim Erstellen des Projekts", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"status": "created"})
	}
}

func handleProjectDetail(w http.ResponseWriter, r *http.Request) {
	projectName := r.URL.Path[len("/api/projects/"):]

	switch r.Method {
	case http.MethodGet:
		// Lade Projekt
		projectPath := filepath.Join(config.ProjectDir, projectName)
		if _, err := os.Stat(projectPath); err != nil {
			http.Error(w, "Projekt nicht gefunden", http.StatusNotFound)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"name": projectName, "status": "loaded"})

	case http.MethodDelete:
		// Lösche Projekt
		projectPath := filepath.Join(config.ProjectDir, projectName)
		if err := os.RemoveAll(projectPath); err != nil {
			http.Error(w, "Fehler beim Löschen des Projekts", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"status": "deleted"})
	}
}

func openBrowser(url string) {
	var cmd *exec.Cmd

	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("cmd", "/c", "start", url)
	case "darwin":
		cmd = exec.Command("open", url)
	case "linux":
		cmd = exec.Command("xdg-open", url)
	default:
		log.Printf("Browser konnte nicht automatisch geöffnet werden. Bitte öffnen Sie: %s", url)
		return
	}

	if err := cmd.Run(); err != nil {
		log.Printf("Fehler beim Öffnen des Browsers: %v", err)
	}
}

// Utility: Prüfe ob Port verfügbar ist
func isPortAvailable(port int) bool {
	listener, err := net.Listen("tcp", fmt.Sprintf(":%d", port))
	if err != nil {
		return false
	}
	listener.Close()
	return true
}
