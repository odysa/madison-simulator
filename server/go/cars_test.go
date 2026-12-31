package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

func TestCarClaims(t *testing.T) {
	w := &world{players: make(map[*player]struct{})}
	a, b := w.join(2), w.join(2)
	w.move(a, pose(1, 0, 0, 0))
	w.move(b, pose(1, 100, 0, 0))
	now := time.Now()
	claim := func(p *player, v string) { w.handleCar(p, []byte(`{"car":`+v+`}`), now) }
	const parked = `[1,200,0,3071,0]`
	var wg sync.WaitGroup
	for _, p := range []*player{a, b} {
		wg.Go(func() { claim(p, parked) })
	}
	wg.Wait()
	if a.car == nil {
		a, b = b, a
	}
	if a.car == nil || b.car != nil {
		t.Fatal("expected exactly one driver")
	}
	claim(b, `[1,200,0,1,0]`)
	claim(b, `[1,200,0,3071,1]`)
	claim(b, `[]`)
	if b.car != nil || a.car == nil || a.car.driving {
		t.Fatal("another player changed the reservation")
	}
	claim(a, `[1,201,0,3071,1]`)
	claim(a, `[1,200,0,0,1]`)
	if a.car.driving {
		t.Fatal("driver changed identity while entering")
	}
	claim(a, `[1,200,0,3071,1]`)
	if !a.car.driving {
		t.Fatal("owner could not enter")
	}
	w.move(a, pose(2, radius+500, 0, 0))
	claim(b, parked)
	if b.car != nil {
		t.Fatal("driver outside nearby range lost ownership")
	}
	claim(a, `[]`)
	claim(b, parked)
	if b.car == nil {
		t.Fatal("car not freed after release")
	}
	claim(b, `[]`)
	w.move(a, pose(3, 0, 0, 0))
	claim(a, `[2,0,0,0,0]`)
	claim(b, `[2,400,0,1,0]`)
	if b.car != nil {
		t.Fatal("local traffic drift allowed a second driver")
	}
	claim(b, `[2,401,0,1,0]`)
	if b.car == nil {
		t.Fatal("distinct car unavailable")
	}
	w.leave(a)
	claim(b, `[]`)
	claim(b, `[2,0,0,0,0]`)
	if b.car == nil {
		t.Fatal("disconnected driver held car")
	}
}

func TestCarValidationAndExpiry(t *testing.T) {
	w := &world{players: make(map[*player]struct{})}
	p := w.join(2)
	claim := func(raw string) {
		t.Helper()
		if !w.handleCar(p, []byte(`{"car":`+raw+`}`), time.Now()) {
			t.Fatal("car command leaked to chat")
		}
	}
	const atEdge = `[1,700,0,0,0]`
	claim(atEdge)
	if p.car != nil {
		t.Fatal("claim before first pose")
	}
	w.move(p, pose(1, 0, 0, 0))
	for _, raw := range []string{`[1,701,0,0,0]`, `[1,700,1,0,0]`, `[1,0,0,0,1]`, `[0,0,0,0,0]`, `[3,0,0,0,0]`, `[1,0,0,3072,0]`, `[1,0,0,-1,0]`, `[1,0,0,0,2]`, `[1,null,0,0,0]`, `[1,0,0.1,0,0]`, `[1,0,0,0]`, `[1,0,0,0,0,1]`, `[1,0,0,0,0],"more":0`} {
		claim(raw)
		if p.car != nil {
			t.Fatalf("invalid claim accepted %s", raw)
		}
	}
	claim(atEdge)
	claim(`null`)
	if p.car == nil {
		t.Fatal("valid claim lost")
	}
	w.move(p, pose(2, -1, 0, 0))
	if p.car != nil {
		t.Fatal("walked away while boarding")
	}
	w.move(p, pose(3, 0, 0, 0))
	claim(atEdge)
	w.move(p, pose(4, 0, 0, 3))
	claim(atEdge)
	if p.car != nil {
		t.Fatal("interior retained or accepted a car")
	}
	w.move(p, pose(5, 0, 0, 0))
	claim(atEdge)
	w.broadcast(p.poseUntil.Add(-time.Millisecond))
	if p.car == nil {
		t.Fatal("expired early")
	}
	w.broadcast(p.poseUntil)
	if p.car != nil {
		t.Fatal("silent driver held car")
	}
}

func TestCarSnapshots(t *testing.T) {
	w := &world{players: make(map[*player]struct{})}
	a, b := w.join(2), w.join(2)
	w.move(a, pose(1, 0, 0, 0))
	w.move(b, pose(1, 100, 0, 0))
	now := time.Now()
	check := func(p *player, want string) {
		t.Helper()
		raw := queuedPacket(t, p.out)
		var snapshot struct{ Cars json.RawMessage }
		if json.Unmarshal(raw, &snapshot) != nil || string(snapshot.Cars) != want {
			t.Fatalf("want %s in %s", want, raw)
		}
	}
	w.broadcast(now)
	check(a, "{}")
	check(b, "{}")
	w.handleCar(a, []byte(`{"car":[1,200,0,0,0]}`), now)
	w.broadcast(now)
	check(a, `{"1":[1,200,0,0,0]}`)
	w.handleCar(a, []byte(`{"car":[1,200,0,0,1]}`), now)
	w.broadcast(now)
	check(a, `{"1":[1,200,0,0,1]}`)
	check(b, `{"1":[1,200,0,0,0]}`)
	w.broadcast(now)
	check(b, `{"1":[1,200,0,0,1]}`)
	w.handleCar(b, []byte(`{"car":[1,200,0,4,0]}`), now)
	w.broadcast(now)
	check(b, `{"1":[1,200,0,0,1]}`)
	if len(a.out) != 0 {
		t.Fatal("denial changed driver's view")
	}
	frame := poseAtHeight(2, 4200, 100, 200, 0)
	frame[4], frame[6] = 1270, 2030
	w.move(a, frame)
	w.broadcast(now)
	var snapshot struct{ Nearby [][2]json.RawMessage }
	if json.Unmarshal(queuedPacket(t, b.out), &snapshot) != nil || len(snapshot.Nearby) != 1 {
		t.Fatal("missing motion")
	}
	if v, err := decode(snapshot.Nearby[0][1]); err != nil || !slices.Equal(v, frame) {
		t.Fatal("legacy position changed")
	}
	w.handleCar(a, []byte(`{"car":[]}`), now)
	w.broadcast(now)
	check(b, "{}")
}

func TestCarSocket(t *testing.T) {
	w := &world{players: make(map[*player]struct{})}
	s := httptest.NewServer(w.handler(1, "https://game.example"))
	defer s.Close()
	c, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(s.URL, "http")+path, http.Header{"Origin": {"https://game.example"}})
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	done := make(chan struct{})
	defer close(done)
	go func() {
		timer := time.NewTicker(10 * time.Millisecond)
		defer timer.Stop()
		for {
			select {
			case now := <-timer.C:
				w.broadcast(now)
			case <-done:
				return
			}
		}
	}()
	c.SetReadDeadline(time.Now().Add(3 * time.Second))
	for _, v := range [][]int{nil, {1, 0, 0, 21, 0}, {1, 0, 0, 21, 1}, {}} {
		var msg any = map[string][]int{"car": v}
		if v == nil {
			msg = pose(1, 0, 0, 0)
		}
		if err := c.WriteJSON(msg); err != nil {
			t.Fatal(err)
		}
		var snapshot struct {
			Self int
			Cars map[string][]int
		}
		if err := c.ReadJSON(&snapshot); err != nil {
			t.Fatal(err)
		}
		if snapshot.Cars == nil || !slices.Equal(snapshot.Cars[strconv.Itoa(snapshot.Self)], v) {
			t.Fatalf("bad car reply %+v", snapshot)
		}
	}
}
