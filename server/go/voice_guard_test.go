package main

import (
	"bytes"
	"encoding/binary"
	"testing"
	"time"
)

func TestMicAudienceChanges(t *testing.T) {
	w := &world{players: make(map[*player]struct{})}
	a, b, c := w.join(3), w.join(3), w.join(3)
	for _, p := range []*player{a, b, c} {
		w.move(p, pose(1, 0, 0, 0))
		p.voiceEnabled = true
	}
	group := &team{id: 42, members: []*player{a, b}}
	a.team = group
	b.team = group
	original := makeVoicePacket(4, 320, 9)
	send := func() bool {
		d := append([]byte{}, original[:4]...)
		d[3] = 4
		d = binary.LittleEndian.AppendUint32(d, 42)
		d = append(d, 0, 2)
		for _, p := range []*player{a, b} {
			d = binary.LittleEndian.AppendUint32(d, uint32(p.id))
		}
		d = append(d, original[4:]...)
		return w.handleVoice(a, d, time.Now())
	}
	if !send() || len(b.voice) != 1 || !bytes.Equal((<-b.voice)[4:], original) {
		t.Fatal("private voice failed")
	}
	a.voiceScope = "all"
	if send() {
		t.Fatal("private packet survived scope change")
	}
	a.voiceScope = "team"
	group.members = []*player{a, c}
	if send() {
		t.Fatal("private packet reached a replacement teammate")
	}
	a.team = nil
	if send() || len(c.voice) != 0 || len(b.voice) != 0 {
		t.Fatal("private packet leaked to proximity")
	}
	for size := 4; size < 20; size++ {
		d := make([]byte, size)
		d[0] = 1
		d[3] = 4
		if w.handleVoice(a, d, time.Now()) {
			t.Fatal("accepted truncated microphone frame")
		}
	}
}
