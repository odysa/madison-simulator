// Command world hosts one ephemeral public campus. Run one replica per world.
package main

import (
	"bytes"
	"log/slog"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/gorilla/websocket"
)

const path = "/api/world/v1"

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "3000"
	}
	if len(os.Args) == 2 && os.Args[1] == "healthcheck" {
		if !probe(port) {
			os.Exit(1)
		}
		return
	}
	var level slog.Level
	if s := os.Getenv("LOG_LEVEL"); s != "" && level.UnmarshalText([]byte(s)) != nil {
		slog.Error("LOG_LEVEL must be debug, info, warn or error")
		os.Exit(1)
	}
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stderr, &slog.HandlerOptions{Level: level})))
	limit := 1024
	if s := os.Getenv("MAX_PLAYERS"); s != "" {
		n, err := strconv.Atoi(s)
		if err != nil || n < 1 {
			slog.Error("MAX_PLAYERS must be a positive integer")
			os.Exit(1)
		}
		limit = n
	}
	w := &world{players: make(map[*player]struct{})}
	if s := os.Getenv("NEARBY_LIMIT"); s != "" {
		n, err := strconv.Atoi(s)
		if err != nil || n < 1 || n > nearbyLimit {
			slog.Error("NEARBY_LIMIT must be an integer between 1 and 100")
			os.Exit(1)
		}
		w.nearbyMax = n
	}
	server := &http.Server{
		Addr:              ":" + port,
		Handler:           w.handler(limit, os.Getenv("ALLOWED_ORIGINS")),
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       15 * time.Second,
		MaxHeaderBytes:    8192,
	}
	w.broadcast(time.Now())
	go func() {
		t := time.NewTicker(tick)
		for now := range t.C {
			w.broadcast(now)
		}
	}()
	go func() {
		for range time.Tick(30 * time.Second) {
			w.diag.report()
		}
	}()
	slog.Info("world_start", "port", port, "capacity", limit, "log_level", level.String())
	slog.Error("world_stopped", "error", server.ListenAndServe())
	os.Exit(1)
}

func (w *world) handler(limit int, origins string) http.Handler {
	allowed := make(map[string]bool)
	for origin := range strings.SplitSeq(origins, ",") {
		if origin = strings.TrimSpace(origin); origin != "" {
			allowed[origin] = true
		}
	}
	upgrader := websocket.Upgrader{
		ReadBufferSize: 512, WriteBufferSize: 1024, HandshakeTimeout: 5 * time.Second,
		CheckOrigin: func(r *http.Request) bool {
			origin := r.Header.Get("Origin")
			if len(allowed) > 0 {
				return allowed[origin]
			}
			return origin == "http://"+r.Host || origin == "https://"+r.Host
		},
	}
	mux := http.NewServeMux()
	health := func(rw http.ResponseWriter, r *http.Request) {
		rw.Header().Set("Cache-Control", "no-store")
		rw.Header().Set("Vary", "Origin")
		if upgrader.CheckOrigin(r) {
			rw.Header().Set("Access-Control-Allow-Origin", r.Header.Get("Origin"))
		} else if r.Header.Get("Origin") != "" {
			w.diag.reject("health_origin")
		}
		healthy := w.diag.healthy()
		if r.URL.Path == "/healthz" && healthy {
			rw.WriteHeader(http.StatusNoContent)
			return
		}
		rw.Header().Set("Content-Type", "application/json")
		if !healthy {
			rw.WriteHeader(http.StatusServiceUnavailable)
			rw.Write([]byte(`{"status":"unavailable"}`))
			return
		}
		rw.Write([]byte(`{"status":"ok"}`))
	}
	mux.HandleFunc("GET /healthz", health)
	mux.HandleFunc("GET /health", health)
	mux.HandleFunc("GET "+path, func(rw http.ResponseWriter, r *http.Request) {
		conn, err := upgrader.Upgrade(rw, r, nil)
		if err != nil {
			if websocket.IsWebSocketUpgrade(r) && !upgrader.CheckOrigin(r) {
				w.diag.reject("origin")
			} else {
				w.diag.reject("upgrade")
			}
			return
		}
		defer conn.Close()

		p := w.join(limit)
		if p == nil {
			w.diag.reject("full")
			conn.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseTryAgainLater, "world full"), time.Now().Add(time.Second))
			return
		}
		if r.URL.Query().Get("roster") == "1" {
			w.mu.Lock()
			p.roster = make(chan []byte, 1)
			w.mu.Unlock()
		}
		defer w.leave(p)
		// Legacy clients disconnect on unknown team events. The query only
		// advertises decoding support. Membership always comes from the server.
		if r.URL.Query().Get("teamMap") == "1" {
			w.mu.Lock()
			p.teamMap = true
			w.mu.Unlock()
		}
		start := time.Now()
		w.diag.record("join", 1)
		slog.Debug("world_join", "session", p.id)
		reason := w.servePlayer(conn, p)
		w.diag.record("leave_"+reason, -1)
		slog.Debug("world_leave", "session", p.id, "reason", reason, "duration_ms", time.Since(start).Milliseconds())
	})
	return mux
}

func (w *world) servePlayer(conn *websocket.Conn, p *player) string {
	done := make(chan struct{})
	defer close(done)
	writeFailed := make(chan struct{})
	go func() {
		defer conn.Close()
		if err := writeLoop(conn, p, done); err != nil && err != websocket.ErrCloseSent {
			close(writeFailed) // Record the cause before Close wakes the reader.
		}
	}()
	reason := w.readLoop(conn, p)
	select {
	case <-writeFailed:
		return "write_error"
	default:
		return reason
	}
}

func writeLoop(conn *websocket.Conn, p *player, done <-chan struct{}) error {
	// Enable chat and voice only after the initial snapshot. Give a pending
	// movement update priority over chat and proximity voice backlogs.
	var chat, voice, roster <-chan []byte
	for {
		var message []byte
		kind := websocket.TextMessage
		select {
		case message = <-p.out:
			if len(message) > 0 && message[0] == worldBinVersion {
				kind = websocket.BinaryMessage
			}
		default:
			select {
			case <-done:
				return nil
			case message = <-p.out:
				if len(message) > 0 && message[0] == worldBinVersion {
					kind = websocket.BinaryMessage
				}
			case message = <-roster:
			case message = <-chat:
			case message = <-voice:
				kind = websocket.BinaryMessage
			}
		}
		roster = p.roster
		chat = p.chat
		voice = p.voice
		conn.SetWriteDeadline(time.Now().Add(3 * time.Second))
		if err := conn.WriteMessage(kind, message); err != nil {
			return err
		}
	}
}

func (w *world) readLoop(conn *websocket.Conn, p *player) string {
	conn.SetReadLimit(1024)
	window := time.Now()
	voiceWindow := window
	conn.SetReadDeadline(window.Add(10 * time.Second))
	count, voiceCount, radioCount := 0, 0, 0
	for {
		kind, data, err := conn.ReadMessage()
		if err != nil {
			return readReason(err)
		}
		now := time.Now()
		if kind == websocket.BinaryMessage {
			if now.Sub(voiceWindow) >= time.Second {
				voiceWindow, voiceCount, radioCount = now, 0, 0
			}
			if len(data) >= voiceClientHeader && (data[3] == voiceCodecRadio || data[3] == voiceCodecHotdogPA) {
				radioCount++
				if radioCount <= voiceRatePerSec {
					w.handleVoice(p, data, now)
				}
			} else {
				voiceCount++
				if voiceCount <= voiceRatePerSec {
					w.handleVoice(p, data, now)
				}
			}
			continue
		}
		if kind != websocket.TextMessage {
			return "non_text"
		}
		if now.Sub(window) >= time.Second {
			window, count = now, 0
		}
		count++
		if count > 24 {
			return "rate_limit"
		}
		if bytes.HasPrefix(bytes.TrimSpace(data), []byte("{")) {
			if !w.handleProfile(p, data) && !w.handleActivity(p, data, now) && !w.handleVoiceOpt(p, data) && !w.handleTeam(p, data, now) && !w.handleBinOpt(p, data) && !w.handleCar(p, data, now) && !w.handleHunt(p, data, now) {
				w.chat(p, data, now)
			}
			continue
		}
		if len(data) > 210 {
			conn.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseMessageTooBig, "movement frame too large"), now.Add(time.Second))
			return "movement_too_large"
		}
		frame, err := decode(data)
		if err != nil {
			return "invalid_movement"
		}
		if w.move(p, frame) {
			conn.SetReadDeadline(now.Add(30 * time.Second))
		}
	}
}
