package main

import (
	"bytes"
	"encoding/json"
	"testing"
	"time"
)

func TestCampusRoster(t *testing.T) {
	w := &world{players: make(map[*player]struct{})}
	now := time.Now()
	seat := func(x, inside int, subscribe bool) *player {
		p := w.join(10)
		if subscribe {
			p.roster = make(chan []byte, 1)
		}
		w.move(p, pose(1, x, 0, inside))
		return p
	}
	a, b, c := seat(0, 0, true), seat(radius+1, 0, true), seat(0, 1, true)
	legacy := seat(0, 2, false)
	w.join(10) // connected but has never sent a pose
	profile := func(p *player, name string) {
		if !w.handleProfile(p, []byte(`{"profile":{"name":"`+name+`","character":"m17"}}`)) {
			t.Fatal("profile")
		}
	}
	profile(b, "Brooke")
	profile(c, "Lee")
	profile(legacy, "Hidden")
	w.broadcast(now)
	checkView(t, a, 4)
	checkView(t, legacy, 4)
	read := func(p *player) []byte {
		select {
		case msg := <-p.roster:
			return msg
		default:
			t.Fatal("missing roster")
		}
		return nil
	}
	msg := read(a)
	if !bytes.Equal(msg, read(b)) || !bytes.Equal(msg, []byte(`{"roster":[{"id":1,"name":""},{"id":2,"name":"Brooke"},{"id":3,"name":"Lee"},{"id":4,"name":""}]}`)) {
		t.Fatalf("unexpected fields or names: %s", msg)
	}
	if len(legacy.chat) != 0 || len(legacy.roster) != 0 {
		t.Fatal("legacy client received a roster")
	}
	w.move(b, pose(2, 2, 0, 0))
	w.broadcast(now.Add(time.Second))
	checkView(t, a, 4, b)
	if len(a.roster) != 0 {
		t.Fatal("movement should not resend names")
	}
	profile(b, "Riley")
	w.broadcast(now.Add(2 * time.Second))
	if !bytes.Contains(read(a), []byte("Riley")) {
		t.Fatal("missing nickname change")
	}
	w.leave(b)
	w.broadcast(now.Add(3 * time.Second))
	// C has not drained its initial message. It must receive the latest
	// roster without forcing any other recipient to wait.
	var got struct{ Roster []rosterEntry }
	if err := json.Unmarshal(read(c), &got); err != nil || len(got.Roster) != 3 || got.Roster[1].ID != c.id {
		t.Fatalf("stale roster: %+v", got)
	}
}
