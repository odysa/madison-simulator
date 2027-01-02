package main

import (
	"encoding/binary"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

func drainJSON(ch chan []byte) []map[string]any {
	var out []map[string]any
	for {
		select {
		case raw := <-ch:
			var m map[string]any
			if json.Unmarshal(raw, &m) == nil {
				out = append(out, m)
			}
		default:
			return out
		}
	}
}

func TestTeamInviteExpiryMultiMemberAndCleanup(t *testing.T) {
	w := &world{players: make(map[*player]struct{})}
	now := time.Now()
	place := func(x, z int) *player {
		p := w.join(32)
		w.move(p, pose(1, x, z, 0))
		w.handleVoiceOpt(p, []byte(`{"voice":true}`))
		return p
	}

	alice := place(0, 0)
	bob := place(500, 0)
	carol := place(50000, 0)

	// Send invite from Alice to Bob.
	if !w.handleTeam(alice, fmt.Appendf(nil, `{"teamInvite":%d}`, bob.id), now) {
		t.Fatal("teamInvite not handled")
	}
	bobMsgs := drainJSON(bob.chat)
	if len(bobMsgs) != 1 || bobMsgs[0]["teamEvent"] != "invite" || int(bobMsgs[0]["from"].(float64)) != alice.id || int(bobMsgs[0]["expiresMs"].(float64)) != 20000 {
		t.Fatalf("unexpected bob invite notice: %+v", bobMsgs)
	}
	aliceMsgs := drainJSON(alice.chat)
	if len(aliceMsgs) != 1 || aliceMsgs[0]["status"] != "sent" {
		t.Fatalf("unexpected alice sent notice: %+v", aliceMsgs)
	}

	// Duplicate / cooldown invite while pending returns busy.
	w.handleTeam(alice, fmt.Appendf(nil, `{"teamInvite":%d}`, bob.id), now.Add(500*time.Millisecond))
	if msgs := drainJSON(alice.chat); len(msgs) != 1 || msgs[0]["status"] != "busy" {
		t.Fatalf("expected busy on rapid duplicate invite, got %+v", msgs)
	}

	// After 20 s, invite expires and late accept is rejected cleanly.
	late := now.Add(teamInviteTTL + time.Second)
	w.handleTeam(bob, fmt.Appendf(nil, `{"teamRespond":{"from":%d,"accept":true}}`, alice.id), late)
	if alice.team != nil || bob.team != nil {
		t.Fatal("expired invite must not form a team")
	}
	if msgs := drainJSON(bob.chat); len(msgs) != 1 || msgs[0]["status"] != "expired" {
		t.Fatalf("expected expired response for late accept, got %+v", msgs)
	}
	drainJSON(alice.chat)

	// Fresh invite declined by Bob notifies Alice.
	t2 := late.Add(2 * time.Second)
	w.handleTeam(alice, fmt.Appendf(nil, `{"teamInvite":%d}`, bob.id), t2)
	drainJSON(alice.chat)
	drainJSON(bob.chat)
	w.handleTeam(bob, fmt.Appendf(nil, `{"teamRespond":{"from":%d,"accept":false}}`, alice.id), t2.Add(time.Second))
	if alice.team != nil || bob.team != nil {
		t.Fatal("declined invite must not form a team")
	}
	if msgs := drainJSON(alice.chat); len(msgs) != 1 || msgs[0]["status"] != "declined" {
		t.Fatalf("expected declined status for alice, got %+v", msgs)
	}

	// Accept forms team {Alice, Bob}, then Carol joins to make 3-person team.
	t3 := t2.Add(3 * time.Second)
	w.handleTeam(alice, fmt.Appendf(nil, `{"teamInvite":%d}`, bob.id), t3)
	drainJSON(alice.chat)
	drainJSON(bob.chat)
	w.handleTeam(bob, fmt.Appendf(nil, `{"teamRespond":{"from":%d,"accept":true}}`, alice.id), t3.Add(time.Second))
	if alice.team == nil || alice.team != bob.team || len(alice.team.members) != 2 {
		t.Fatalf("expected 2-member team, got alice=%v bob=%v", alice.team, bob.team)
	}
	if alice.normalizedScope() != "team" || bob.normalizedScope() != "team" {
		t.Fatal("new team members must default to private team voice scope")
	}

	t4 := t3.Add(3 * time.Second)
	w.handleTeam(bob, fmt.Appendf(nil, `{"teamInvite":%d}`, carol.id), t4)
	w.handleTeam(carol, fmt.Appendf(nil, `{"teamRespond":{"from":%d,"accept":true}}`, bob.id), t4.Add(time.Second))
	if carol.team != alice.team || len(alice.team.members) != 3 {
		t.Fatalf("expected 3-member team, got %d", len(alice.team.members))
	}

	// Fill up to teamMaxMembers (8), then verify 9th invite gets "full".
	tm := t4.Add(3 * time.Second)
	for i := 3; i < teamMaxMembers; i++ {
		m := place(i*1000, 0)
		tm = tm.Add(2 * time.Second)
		w.handleTeam(alice, fmt.Appendf(nil, `{"teamInvite":%d}`, m.id), tm)
		w.handleTeam(m, fmt.Appendf(nil, `{"teamRespond":{"from":%d,"accept":true}}`, alice.id), tm.Add(100*time.Millisecond))
	}
	if len(alice.team.members) != teamMaxMembers {
		t.Fatalf("expected full team of %d, got %d", teamMaxMembers, len(alice.team.members))
	}
	extra := place(9000, 0)
	drainJSON(alice.chat)
	w.handleTeam(alice, fmt.Appendf(nil, `{"teamInvite":%d}`, extra.id), tm.Add(2*time.Second))
	if msgs := drainJSON(alice.chat); len(msgs) != 1 || msgs[0]["status"] != "full" {
		t.Fatalf("expected full when team is at max capacity, got %+v", msgs)
	}

	// Leave & disconnect cleanup: leave down to 2, then disconnect dissolves team cleanly.
	members := append([]*player(nil), alice.team.members...)
	for _, m := range members[2:] {
		w.handleTeam(m, []byte(`{"teamLeave":true}`), tm.Add(3*time.Second))
		if m.team != nil {
			t.Fatal("player still in team after teamLeave")
		}
	}
	if len(alice.team.members) != 2 {
		t.Fatalf("expected 2 remaining members, got %d", len(alice.team.members))
	}
	drainJSON(alice.chat)
	w.leave(bob)
	if alice.team != nil {
		t.Fatal("disconnecting down to 1 player must dissolve team")
	}
	if msgs := drainJSON(alice.chat); len(msgs) == 0 || msgs[len(msgs)-1]["teamEvent"] != "state" || int(msgs[len(msgs)-1]["teamId"].(float64)) != 0 {
		t.Fatalf("expected dissolved state update for alice, got %+v", msgs)
	}
}

func TestTeamVoiceIsolationAndAllScope(t *testing.T) {
	w := &world{players: make(map[*player]struct{})}
	now := time.Now()
	place := func(x, z, y, interior int) *player {
		p := w.join(16)
		w.move(p, poseAtHeight(1, x, z, y, interior))
		w.handleVoiceOpt(p, []byte(`{"voice":true}`))
		return p
	}

	speaker := place(0, 0, 0, 0)
	nearMate := place(300, 0, 0, 0)        // 3 m away, same interior
	farMate := place(60000, 0, 760, redGym) // 600 m away, inside Red Gym upper floor!
	nearOutsider := place(200, 0, 0, 0)    // 2 m away, NOT in team
	farOutsider := place(5000, 0, 0, 0)    // 50 m away, NOT in team

	// Form 3-person team: speaker + nearMate + farMate.
	w.handleTeam(speaker, fmt.Appendf(nil, `{"teamInvite":%d}`, nearMate.id), now)
	w.handleTeam(nearMate, fmt.Appendf(nil, `{"teamRespond":{"from":%d,"accept":true}}`, speaker.id), now.Add(100*time.Millisecond))
	w.handleTeam(speaker, fmt.Appendf(nil, `{"teamInvite":%d}`, farMate.id), now.Add(2*time.Second))
	w.handleTeam(farMate, fmt.Appendf(nil, `{"teamRespond":{"from":%d,"accept":true}}`, speaker.id), now.Add(2100*time.Millisecond))

	pkt := makeVoicePacket(1, 640, 0x42)

	// 1. Default scope ("team"): teammates hear across any distance/interior; outsiders get 0 packets.
	if !w.handleVoice(speaker, pkt, now.Add(3*time.Second)) {
		t.Fatal("valid team voice packet rejected")
	}
	if len(speaker.voice) != 0 {
		t.Fatal("speaker received own voice")
	}
	if len(nearMate.voice) != 1 || len(farMate.voice) != 1 {
		t.Fatalf("teammates missed private voice: nearMate=%d farMate=%d", len(nearMate.voice), len(farMate.voice))
	}
	if len(nearOutsider.voice) != 0 || len(farOutsider.voice) != 0 {
		t.Fatalf("outsider leaked private team voice: near=%d far=%d", len(nearOutsider.voice), len(farOutsider.voice))
	}
	<-nearMate.voice
	<-farMate.voice

	// 2. Toggle to "all" (Team + Nearby): distant teammate + nearby teammate (deduped!) + nearby outsider hear; distant outsider does not.
	w.handleTeam(speaker, []byte(`{"voiceScope":"all"}`), now.Add(4*time.Second))
	if !w.handleVoice(speaker, makeVoicePacket(2, 640, 0x43), now.Add(4*time.Second)) {
		t.Fatal("valid all-scope voice packet rejected")
	}
	if len(nearMate.voice) != 1 {
		t.Fatalf("nearby teammate should receive exactly 1 deduplicated packet, got %d", len(nearMate.voice))
	}
	if len(farMate.voice) != 1 {
		t.Fatalf("distant teammate should receive packet in all scope, got %d", len(farMate.voice))
	}
	if len(nearOutsider.voice) != 1 {
		t.Fatalf("nearby outsider should receive packet in all scope, got %d", len(nearOutsider.voice))
	}
	if len(farOutsider.voice) != 0 {
		t.Fatalf("distant outsider should stay silent in all scope, got %d", len(farOutsider.voice))
	}
	<-nearMate.voice
	<-farMate.voice
	<-nearOutsider.voice

	// 3. Toggle back to "team": outsiders silenced again immediately.
	w.handleTeam(speaker, []byte(`{"voiceScope":"team"}`), now.Add(5*time.Second))
	w.handleVoice(speaker, makeVoicePacket(3, 640, 0x44), now.Add(5*time.Second))
	if len(nearOutsider.voice) != 0 {
		t.Fatal("outsider still heard voice after switching back to team scope")
	}
	if len(farMate.voice) != 1 || len(nearMate.voice) != 1 {
		t.Fatal("teammates lost voice after switching back to team scope")
	}
}

func TestTeamSocketEndToEnd(t *testing.T) {
	w := &world{players: make(map[*player]struct{})}
	s := httptest.NewServer(w.handler(8, "https://game.example"))
	defer s.Close()

	dial := func() *websocket.Conn {
		t.Helper()
		c, _, err := websocket.DefaultDialer.Dial(
			"ws"+strings.TrimPrefix(s.URL, "http")+path,
			http.Header{"Origin": {"https://game.example"}},
		)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { c.Close() })
		c.SetReadDeadline(time.Now().Add(3 * time.Second))
		return c
	}

	alice := dial()
	bob := dial()
	outsider := dial()

	alice.WriteJSON(pose(1, 0, 0, 0))
	bob.WriteJSON(pose(1, 50000, 0, 0)) // 500 m away
	outsider.WriteJSON(pose(1, 200, 0, 0)) // 2 m away from Alice

	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		w.mu.Lock()
		n := 0
		for p := range w.players {
			if p.seq > 0 {
				n++
			}
		}
		w.mu.Unlock()
		if n == 3 {
			break
		}
		time.Sleep(time.Millisecond)
	}
	w.broadcast(time.Now())

	var aliceID, bobID int
	for i, c := range []*websocket.Conn{alice, bob, outsider} {
		var snap struct {
			Self  int
			Voice bool
			Team  bool
		}
		if err := c.ReadJSON(&snap); err != nil {
			t.Fatalf("client %d snapshot failed: %v", i, err)
		}
		if !snap.Voice || !snap.Team {
			t.Fatalf("client %d missing voice/team capability: %+v", i, snap)
		}
		if i == 0 {
			aliceID = snap.Self
		} else if i == 1 {
			bobID = snap.Self
		}
		c.WriteMessage(websocket.TextMessage, []byte(`{"voice":true}`))
	}

	// Alice invites Bob; Bob receives invite and accepts.
	alice.WriteMessage(websocket.TextMessage, fmt.Appendf(nil, `{"teamInvite":%d}`, bobID))
	var invite map[string]any
	if err := bob.ReadJSON(&invite); err != nil {
		t.Fatalf("bob invite read failed: %v", err)
	}
	if invite["teamEvent"] != "invite" || int(invite["from"].(float64)) != aliceID {
		t.Fatalf("unexpected invite payload: %+v", invite)
	}
	bob.WriteMessage(websocket.TextMessage, fmt.Appendf(nil, `{"teamRespond":{"from":%d,"accept":true}}`, aliceID))

	// Wait until Bob receives team state.
	var bobState map[string]any
	if err := bob.ReadJSON(&bobState); err != nil {
		t.Fatalf("bob state read failed: %v", err)
	}
	if bobState["teamEvent"] != "state" || int(bobState["teamId"].(float64)) <= 0 || bobState["scope"] != "team" {
		t.Fatalf("unexpected bob team state: %+v", bobState)
	}

	// Alice speaks in private team scope + sends chat sentinel.
	alice.WriteMessage(websocket.BinaryMessage, makeVoicePacket(1, 640, 0x77))
	alice.WriteMessage(websocket.TextMessage, []byte(`{"chat":"sentinel"}`))

	// Bob (500 m away!) MUST receive Alice's binary voice frame before/with sentinel.
	bobGotVoice := false
	for {
		kind, data, err := bob.ReadMessage()
		if err != nil {
			t.Fatalf("bob read failed: %v", err)
		}
		if kind == websocket.BinaryMessage {
			if int(binary.LittleEndian.Uint32(data[0:4])) == aliceID {
				bobGotVoice = true
			}
			continue
		}
		if strings.Contains(string(data), "sentinel") {
			break
		}
	}
	if !bobGotVoice {
		t.Fatal("distant teammate Bob did not receive Alice's voice frame")
	}

	// Outsider (2 m away!) MUST receive ONLY the chat sentinel and ZERO binary voice frames.
	for {
		kind, data, err := outsider.ReadMessage()
		if err != nil {
			t.Fatalf("outsider read failed: %v", err)
		}
		if kind == websocket.BinaryMessage {
			t.Fatal("outsider received private team voice frame")
		}
		if strings.Contains(string(data), "sentinel") {
			break
		}
	}
}

func TestTeamMapAudienceAndExpiry(t *testing.T) {
	w := &world{players: make(map[*player]struct{})}
	a, b, c := w.join(3), w.join(3), w.join(3)
	w.move(a, pose(1, 0, 0, 0))
	w.move(b, pose(1, -85000, 1250, 2))
	w.move(c, pose(1, 100, 0, 0))
	a.teamMap, c.teamMap = true, true // b is a legacy client
	a.team = &team{id: 41, members: []*player{a, b}}
	b.team = a.team
	now := time.Now()
	poll := func(want string) {
		t.Helper()
		w.broadcast(now)
		w.broadcast(now.Add(tick))
		if len(c.chat) != 0 || len(b.chat) != 0 {
			t.Fatal("outsider or legacy client received a position packet")
		}
		if len(a.chat) != 1 {
			t.Fatalf("got %d position packets", len(a.chat))
		}
		if msg := string(<-a.chat); msg != want {
			t.Fatalf("got %s, want %s", msg, want)
		}
	}
	poll(`{"teamEvent":"positions","teamId":41,"points":[[2,-85000,1250,0]]}`)
	w.hunt.roles = map[*player]int{b: 1, a: 0}
	w.hunt.phase = "hide"
	w.sendTeamPositionsLocked(a, now)
	if msg := string(<-a.chat); msg != `{"teamEvent":"positions","teamId":41,"points":[]}` {
		t.Fatal("leaked a hidden prop", msg)
	}
	w.hunt = huntRound{}
	now = now.Add(poseTimeout + tick)
	poll(`{"teamEvent":"positions","teamId":41,"points":[]}`)
	w.leave(b)
	drainJSON(a.chat)
	w.broadcast(now)
	w.broadcast(now.Add(tick))
	if len(a.chat) != 0 {
		t.Fatal("position updates continued after disconnect")
	}
}
