package main

import (
	"bytes"
	"encoding/json"
	"strconv"
	"time"
)

// A car keeps its original identity while the driver's ordinary walk frame
// carries its current pose. Older clients can still display the driver.
const (
	parkedCar    = 1
	trafficCar   = 2
	carReach     = 700 // cm from player to the center of the car
	trafficSlack = 400 // cm, local traffic simulations need not be in phase
)

// Immutable, shared with view stamps. A transition (including release) can
// change a snapshot even if the owner's pose sequence hasn't advanced.
type carClaim struct {
	kind, x, z, seed int
	driving          bool
	entry            []byte // quoted owner id and complete JSON value
}

func withinRadius(x, z, x2, z2, r int) bool {
	dx, dz := int64(x-x2), int64(z-z2)
	return dx*dx+dz*dz <= int64(r*r)
}

func (c *carClaim) conflicts(kind, x, z int) bool {
	if c.kind != kind {
		return false
	}
	if kind == parkedCar {
		return c.x == x && c.z == z
	}
	return withinRadius(c.x, c.z, x, z, trafficSlack)
}

func (p *player) updateCar(now time.Time) {
	if p.car != nil && (!p.onFoot || !now.Before(p.poseUntil) || !p.car.driving && !withinRadius(p.x, p.z, p.car.x, p.car.z, carReach)) {
		p.car = nil
	}
}

func (w *world) handleCar(p *player, data []byte, now time.Time) bool {
	var msg map[string]json.RawMessage
	if json.Unmarshal(data, &msg) != nil || msg["car"] == nil {
		return false
	}
	var v []int
	raw := msg["car"]
	if len(msg) != 1 || bytes.Contains(raw, []byte("null")) || json.Unmarshal(raw, &v) != nil {
		return true
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	if _, active := w.players[p]; !active || p.seq == 0 {
		return true
	}
	if len(v) == 0 {
		p.car = nil
		return true
	}
	if len(v) != 5 || v[0] < parkedCar || v[0] > trafficCar || !inBounds(v[1:3], poseBounds[1:3]) ||
		v[3] < 0 || v[3] > 3071 || v[4] < 0 || v[4] > 1 {
		return true
	}
	// A denied claim also needs a response, even with an unchanged view.
	// Leave any queued snapshot in order and send the result at the next tick.
	p.sent = time.Time{}
	if w.hunt.includes(p) || !p.onFoot || !now.Before(p.poseUntil) {
		return true
	}
	kind, x, z, seed := v[0], v[1], v[2], v[3]
	driving := v[4] == 1
	if c := p.car; c != nil {
		// Only the owner may upgrade its existing reservation.
		if !driving || c.driving || c.kind != kind || c.x != x || c.z != z || c.seed != seed {
			return true
		}
	} else {
		if driving || !withinRadius(p.x, p.z, x, z, carReach) {
			return true
		}
		// Claims are rare. Check only on entry, not on every pose or tick.
		for q := range w.players {
			if q.car != nil && now.Before(q.poseUntil) && q.car.conflicts(kind, x, z) {
				return true
			}
		}
	}
	value, _ := json.Marshal(v)
	entry := strconv.AppendInt([]byte{'"'}, int64(p.id), 10)
	entry = append(entry, '"', ':')
	p.car = &carClaim{kind, x, z, seed, driving, append(entry, value...)}
	p.activity, p.allowed = 0, 0
	return true
}
