package main

import (
	"encoding/json"
	"math/rand/v2"
	"strconv"
	"strings"
	"time"
)

const (
	huntRadius   = 6000 // cm
	huntSeats    = 12
	huntTagRange = 350
	huntLobby    = 20 * time.Second
	huntHide     = 25 * time.Second
	huntSeek     = 120 * time.Second
	huntOver     = 8 * time.Second
	huntCooldown = 2 * time.Second
)

// One outdoor round per campus. All mutations run under the existing world
// lock, including disconnects and expiry. No separate timers or goroutines.
type huntRound struct {
	phase        string
	end, nextTag time.Time
	x, z         int
	seeker       int
	winner       string
	roles        map[*player]int // -1 caught, 0 seeker, 1–3 props
	cached       *huntPacket
}

// Share one immutable encoding per update across recipients. The pointer is
// also the snapshot stamp so stationary players see the countdown tick.
type huntPacket struct {
	seconds int
	data    []byte
}

var idleHunt = (&huntRound{phase: "idle"}).packet(0)
var busyHunt = (&huntRound{phase: "busy"}).packet(0)

func (h *huntRound) packet(seconds int) *huntPacket {
	players := make(map[int]int, len(h.roles))
	for p, role := range h.roles {
		players[p.id] = role
	}
	data, _ := json.Marshal(struct {
		Phase   string      `json:"phase"`
		Seconds int         `json:"seconds"`
		X       int         `json:"x"`
		Z       int         `json:"z"`
		Seeker  int         `json:"seeker"`
		Players map[int]int `json:"players"`
		Winner  string      `json:"winner"`
	}{h.phase, seconds, h.x, h.z, h.seeker, players, h.winner})
	return &huntPacket{seconds, data}
}

func (h *huntRound) view(p *player, now time.Time) *huntPacket {
	if h.phase == "" {
		return idleHunt
	}
	if p.interior != 0 || !withinRadius(p.x, p.z, h.x, h.z, huntRadius+500) {
		return busyHunt
	}
	seconds := int((h.end.Sub(now) + time.Second - 1) / time.Second)
	if h.cached == nil || h.cached.seconds != seconds {
		h.cached = h.packet(seconds)
	}
	return h.cached
}

func (h *huntRound) includes(p *player) bool {
	_, ok := h.roles[p]
	return ok
}

func (h *huntRound) eligible(p *player, now time.Time) bool {
	return p.onFoot && p.car == nil && now.Before(p.poseUntil) &&
		(h.phase == "" || withinRadius(p.x, p.z, h.x, h.z, huntRadius))
}

func (h *huntRound) remove(p *player) {
	if h.includes(p) {
		delete(h.roles, p)
		h.cached = nil
	}
}

func (h *huntRound) finish(winner string, now time.Time) {
	h.phase, h.winner, h.end, h.cached = "over", winner, now.Add(huntOver), nil
}

func (h *huntRound) advance(now time.Time) {
	if h.phase == "" {
		return
	}
	for p := range h.roles {
		if !h.eligible(p, now) {
			h.remove(p)
		}
	}
	if len(h.roles) == 0 || h.phase == "over" && !now.Before(h.end) {
		*h = huntRound{}
		return
	}
	if h.phase == "over" {
		return
	}
	if h.phase == "lobby" {
		if now.Before(h.end) {
			return
		}
		if len(h.roles) < 2 {
			*h = huntRound{}
			return
		}
		choice := rand.IntN(len(h.roles))
		for p := range h.roles {
			if choice == 0 {
				h.seeker = p.id
				h.roles[p] = 0
				break
			}
			choice--
		}
		h.phase, h.end, h.cached = "hide", h.end.Add(huntHide), nil
	}
	seeker, props := false, false
	for _, role := range h.roles {
		seeker = seeker || role == 0
		props = props || role > 0
	}
	switch {
	case !seeker:
		h.finish("props", now)
	case !props:
		h.finish("seeker", now)
	case !now.Before(h.end):
		if h.phase == "hide" {
			h.phase, h.end, h.cached = "seek", h.end.Add(huntSeek), nil
		}
		if !now.Before(h.end) {
			h.finish("props", now)
		}
	}
}

func (h *huntRound) tag(p *player, target int, now time.Time) {
	if h.phase != "seek" || p.id != h.seeker || now.Before(h.nextTag) {
		return
	}
	h.nextTag = now.Add(huntCooldown)
	var found *player
	best := int64(huntTagRange * huntTagRange)
	for q, role := range h.roles {
		if role <= 0 || target != 0 && q.id != target {
			continue
		}
		dx, dy, dz := int64(q.x-p.x), int64(q.y-p.y), int64(q.z-p.z)
		d := dx*dx + dy*dy + dz*dz
		if d < best || d == best && (found == nil || q.id < found.id) {
			best, found = d, q
		}
	}
	if found != nil {
		h.roles[found] = -1
		h.cached = nil
	}
}

func (w *world) handleHunt(p *player, data []byte, now time.Time) bool {
	var msg map[string]json.RawMessage
	if json.Unmarshal(data, &msg) != nil || msg["hunt"] == nil {
		return false
	}
	var command string
	if len(msg) != 1 || json.Unmarshal(msg["hunt"], &command) != nil {
		return true
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	if _, ok := w.players[p]; !ok || p.seq == 0 {
		return true
	}
	h := &w.hunt
	h.advance(now)
	switch command {
	case "join":
		if h.phase != "" && h.phase != "lobby" || !h.eligible(p, now) || h.includes(p) || len(h.roles) >= huntSeats {
			return true
		}
		if h.phase == "" {
			*h = huntRound{phase: "lobby", end: now.Add(huntLobby), x: p.x, z: p.z, roles: make(map[*player]int)}
		}
		h.roles[p] = 1 + len(h.roles)%3
		h.cached = nil
	case "leave":
		h.remove(p)
	case "cycle":
		if role := h.roles[p]; role > 0 && h.phase != "over" {
			h.roles[p] = role%3 + 1
			h.cached = nil
		}
	case "tag":
		h.tag(p, 0, now)
	default:
		if raw, ok := strings.CutPrefix(command, "tag:"); ok {
			if id, err := strconv.Atoi(raw); err == nil && id > 0 && strconv.Itoa(id) == raw {
				h.tag(p, id, now)
			}
		}
	}
	h.advance(now)
	return true
}
