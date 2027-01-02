package main

import (
	"bytes"
	"github.com/gorilla/websocket"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestCampusMap(t *testing.T) {
	w := &world{players: make(map[*player]struct{})}
	seat := func(x, room int, share bool) *player {
		p := w.join(10)
		p.roster = make(chan []byte, 1)
		if share {
			p.campusMap = make(chan []byte, 1)
		}
		w.move(p, pose(1, x, -800, room))
		return p
	}
	a := seat(0, 0, true)
	b := seat(80000, 1, true)
	old := seat(-300, 2, false)
	idle := w.join(10)
	idle.campusMap = make(chan []byte, 1)
	now := time.Now()
	check := func(p *player, want string) {
		t.Helper()
		select {
		case msg := <-p.campusMap:
			if string(msg) != want {
				t.Fatalf("unexpected map %s, want %s", msg, want)
			}
		default:
			t.Fatal("missing map")
		}
	}
	w.broadcast(now)
	checkView(t, a, 3)
	check(a, `{"campusMap":[[1,0,-800],[2,80000,-800]]}`)
	if len(old.chat) != 0 || len(idle.campusMap) != 0 {
		t.Fatal("unsolicited position broadcast")
	}
	w.move(b, pose(2, 80001, -800, 1))
	w.broadcast(now.Add(499 * time.Millisecond))
	if len(a.campusMap) != 0 {
		t.Fatal("map sent too soon")
	}
	w.broadcast(now.Add(500 * time.Millisecond))
	for _, p := range []*player{a, b} {
		check(p, `{"campusMap":[[1,0,-800],[2,80001,-800]]}`)
	}
	w.broadcast(now.Add(time.Second))
	if len(a.campusMap) != 0 {
		t.Fatal("unchanged map resent")
	}
	for _, phase := range []string{"hide", "seek"} {
		w.hunt = huntRound{phase: phase, roles: map[*player]int{a: 0, b: 1}}
		now = now.Add(2 * time.Second)
		w.publishCampusMap(now)
		check(a, `{"campusMap":[[1,0,-800]]}`)
		w.hunt = huntRound{}
		w.publishCampusMap(now.Add(time.Second))
		check(a, `{"campusMap":[[1,0,-800],[2,80001,-800]]}`)
	}
	w.leave(b)
	w.broadcast(now.Add(2 * time.Second))
	check(a, `{"campusMap":[[1,0,-800]]}`)
}
func TestCampusMapHealth(t *testing.T) {
	w := new(world)
	w.broadcast(time.Now())
	for _, url := range []string{"/health", "/healthz"} {
		req := httptest.NewRequest(http.MethodGet, url, nil)
		res := httptest.NewRecorder()
		w.handler(2, "").ServeHTTP(res, req)
		if res.Header().Get("X-Madverse-Features") != "roster, teamMap, campusMap" || res.Header().Get("Access-Control-Expose-Headers") != "X-Madverse-Features" {
			t.Fatal("missing public capability announcement")
		}
	}
}

// A client requesting just one of the two features must not be listed,
// even when its first movement and the initial roster arrive in one tick.
func TestCampusMapHandshake(t *testing.T) {
	w := &world{players: make(map[*player]struct{})}
	s := httptest.NewServer(w.handler(4, "https://game.example"))
	defer s.Close()
	var viewer *websocket.Conn
	for i, query := range []string{"", "?roster=1", "?campusMap=1", "?roster=1&teamMap=1&campusMap=1"} {
		c, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(s.URL, "http")+path+query, http.Header{"Origin": {"https://game.example"}})
		if err != nil {
			t.Fatal(err)
		}
		defer c.Close()
		if err := c.WriteJSON(pose(1, i*30000, 0, 0)); err != nil {
			t.Fatal(err)
		}
		viewer = c
	}
	until := time.Now().Add(3 * time.Second)
	for {
		w.mu.Lock()
		ready := 0
		for p := range w.players {
			if p.seq > 0 {
				ready++
			}
		}
		w.mu.Unlock()
		if ready == 4 {
			break
		}
		if time.Now().After(until) {
			t.Fatal("missing local movement frames")
		}
		time.Sleep(time.Millisecond)
	}
	w.broadcast(time.Now())
	viewer.SetReadDeadline(until)
	var snapshot struct{ Self, Online int }
	if err := viewer.ReadJSON(&snapshot); err != nil || snapshot.Self != 4 || snapshot.Online != 4 {
		t.Fatalf("first packet %+v %v", snapshot, err)
	}
	for i := 0; i < 2; i++ {
		_, data, err := viewer.ReadMessage()
		if err != nil {
			t.Fatal(err)
		}
		if bytes.HasPrefix(data, []byte(`{"campusMap":`)) {
			if string(data) != `{"campusMap":[[4,90000,0]]}` {
				t.Fatalf("unexpected shared players: %s", data)
			}
			return
		}
	}
	t.Fatal("missing authorized map")
}
