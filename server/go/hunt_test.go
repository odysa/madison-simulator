package main

import (
	"encoding/json"
	"strconv"
	"testing"
	"time"
)

func huntCommand(w *world, p *player, command string, now time.Time) {
	w.handleHunt(p, []byte(`{"hunt":"`+command+`"}`), now)
}

// Simulate pose heartbeats independently of the round's clock.
func huntLobbyOf(t *testing.T, count int) (*world, time.Time) {
	t.Helper()
	now := time.Now()
	w := &world{players: make(map[*player]struct{})}
	for range count {
		p := w.join(100)
		w.move(p, pose(1, 0, 0, 0))
		p.poseUntil = now.Add(5 * time.Minute)
		huntCommand(w, p, "join", now)
	}
	return w, now
}

func TestHuntRound(t *testing.T) {
	w, now := huntLobbyOf(t, 3)
	h := &w.hunt
	if h.phase != "lobby" || len(h.roles) != 3 {
		t.Fatal("lobby missing")
	}
	now = now.Add(20 * time.Second)
	h.advance(now)
	if h.phase != "hide" || h.seeker == 0 {
		t.Fatal("no seeker")
	}
	var seeker *player
	var props []*player
	for p, role := range h.roles {
		if role == 0 {
			seeker = p
		} else {
			props = append(props, p)
		}
	}
	if len(props) != 2 || seeker == nil || seeker.id != h.seeker {
		t.Fatal("expected two props and one seeker")
	}
	a, b := props[0], props[1]
	before := h.roles[a]
	huntCommand(w, a, "cycle", now)
	huntCommand(w, seeker, "cycle", now)
	huntCommand(w, seeker, "tag", now)
	if h.roles[a] != before%3+1 || h.roles[b] <= 0 || h.roles[seeker] != 0 {
		t.Fatal("invalid role while hiding")
	}
	now = now.Add(25 * time.Second)
	h.advance(now)
	if h.phase != "seek" {
		t.Fatal("missing seek phase")
	}
	a.x = 351
	b.y = 351
	huntCommand(w, seeker, "tag", now)
	if h.roles[a] <= 0 || h.roles[b] <= 0 {
		t.Fatal("tag outside 3D reach")
	}
	now = now.Add(2 * time.Second)
	a.x = 349
	b.y = 350
	huntCommand(w, b, "tag", now)
	if h.roles[a] <= 0 {
		t.Fatal("prop caught another player")
	}
	huntCommand(w, seeker, "tag", now)
	if h.roles[a] != -1 || h.roles[b] <= 0 {
		t.Fatal("did not tag nearest")
	}
	huntCommand(w, a, "cycle", now)
	target := "tag:" + strconv.Itoa(b.id)
	huntCommand(w, seeker, target, now.Add(1999*time.Millisecond))
	if h.roles[a] != -1 || h.roles[b] <= 0 {
		t.Fatal("caught player revived or cooldown ignored")
	}
	now = now.Add(2 * time.Second)
	huntCommand(w, seeker, target, now)
	if h.phase != "over" || h.winner != "seeker" {
		t.Fatal("seeker did not win")
	}
	h.advance(now.Add(8 * time.Second))
	if h.phase != "" || len(h.roles) != 0 {
		t.Fatal("round did not reset")
	}
}

func TestHuntTimeoutAndLeave(t *testing.T) {
	w, now := huntLobbyOf(t, 1)
	w.hunt.advance(now.Add(huntLobby))
	if w.hunt.phase != "" {
		t.Fatal("one-player lobby persisted")
	}
	for _, reason := range []string{"timeout", "disconnect", "stale", "outside", "indoor", "bike", "leave"} {
		t.Run(reason, func(t *testing.T) {
			w, now := huntLobbyOf(t, 2)
			h := &w.hunt
			now = now.Add(huntLobby + huntHide)
			h.advance(now)
			var seeker *player
			for p, role := range h.roles {
				if role == 0 {
					seeker = p
				}
			}
			if seeker == nil {
				t.Fatal("seeker missing")
			}
			switch reason {
			case "timeout":
				now = now.Add(120 * time.Second)
			case "disconnect":
				w.leave(seeker)
			case "stale":
				seeker.poseUntil = now
			case "outside":
				w.move(seeker, pose(2, 6001, 0, 0))
			case "indoor":
				w.move(seeker, pose(2, 0, 0, 1))
			case "bike":
				frame := pose(2, 0, 0, 0)
				frame[5] = 1
				w.move(seeker, frame)
			case "leave":
				huntCommand(w, seeker, "leave", now)
			}
			h.advance(now)
			if h.phase != "over" || h.winner != "props" {
				t.Fatal("props should win")
			}
		})
	}
}

func TestHuntSnapshotsAndEligibility(t *testing.T) {
	w := &world{players: make(map[*player]struct{})}
	now := time.Now()
	a, b := w.join(2), w.join(2)
	w.move(a, pose(1, 0, 0, 0))
	w.move(b, pose(1, 7000, 0, 0))
	check := func(p *player, phase string, seconds, players int) {
		t.Helper()
		var packet struct {
			Hunt struct {
				Phase   string
				Seconds int
				Players map[int]int
			}
		}
		data := queuedPacket(t, p.out)
		if json.Unmarshal(data, &packet) != nil || packet.Hunt.Phase != phase || packet.Hunt.Seconds != seconds || packet.Hunt.Players == nil || len(packet.Hunt.Players) != players {
			t.Fatalf("unexpected hunt snapshot %s", data)
		}
	}
	w.broadcast(now)
	check(a, "idle", 0, 0)
	check(b, "idle", 0, 0)
	car := []byte(`{"car":[1,0,0,5,0]}`)
	w.handleCar(a, car, now)
	huntCommand(w, a, "join", now)
	if w.hunt.includes(a) {
		t.Fatal("driver joined hunt")
	}
	w.handleCar(a, []byte(`{"car":[]}`), now)
	huntCommand(w, a, "join", now)
	huntCommand(w, b, "join", now)
	if w.hunt.includes(b) {
		t.Fatal("distant player joined")
	}
	w.handleCar(a, car, now)
	if a.car != nil {
		t.Fatal("prop joined vehicle")
	}
	w.broadcast(now)
	check(a, "lobby", 20, 1)
	check(b, "busy", 0, 0)
	w.broadcast(now.Add(tick))
	if len(a.out)+len(b.out) != 0 {
		t.Fatal("idle packet repeated")
	}
	w.broadcast(now.Add(time.Second))
	check(a, "lobby", 19, 1)
	if len(b.out) != 0 {
		t.Fatal("distant player received countdown")
	}
	w.move(b, pose(2, 6000, 0, 0))
	huntCommand(w, b, "join", now.Add(time.Second))
	w.broadcast(now.Add(time.Second))
	check(a, "lobby", 19, 2)
	check(b, "lobby", 19, 2)
}

func TestHuntCrowd(t *testing.T) {
	w, now := huntLobbyOf(t, huntSeats+1)
	if len(w.hunt.roles) != huntSeats {
		t.Fatal("participant cap not enforced")
	}
	var observer, target *player
	for p := range w.hunt.roles {
		if observer == nil {
			observer = p
		} else {
			target = p
		}
	}
	target.x = huntRadius
	for range nearbyLimit + 1 {
		p := w.join(200)
		w.move(p, pose(1, 100, 100, 0))
	}
	w.broadcast(now)
	if observer.last.stampAt(0, target.id).id == 0 {
		t.Fatal("crowd hid a participant")
	}
}
