package main

import (
	"cmp"
	"encoding/json"
	"slices"
	"strconv"
	"sync"
	"time"
)

const (
	radius      = 18500 // cm, matches the avatar draw distance
	nearbyLimit = 100
	tick        = 100 * time.Millisecond
	poseTimeout = 12 * time.Second // idle clients refresh poses every four seconds

	// Red Gym is the only stacked interior. Match together() in
	// src/indoor-level.js using the elevations in src/redgym-plan.js.
	redGym   = 3
	levelGap = 760 - 286 - 20 // cm

	// Single hidden hot dog mobile per server, initially parked behind Fugu.
	hotdogMode      = 5
	hotdogSpawnX    = 52674 // cm
	hotdogSpawnZ    = 30153 // cm
	hotdogSpawnY    = 542   // cm
	hotdogSpawnYaw  = 1360  // tenths of a degree
	hotdogIdleLimit = 5 * time.Minute
)

type cell struct{ x, z, interior int }
type stamp struct {
	id, seq  int
	profile  *profile // immutable, nil for the seat's default
	activity uint16
	car      *carClaim
}
type hotdogState struct {
	driver       int
	x, z, y, yaw int
}
type view struct {
	hunt   *huntPacket
	online int
	custom bool
	car    *carClaim
	hotdog hotdogState
	nearby [nearbyLimit]stamp
}

type player struct {
	stamp
	x, z, y, interior int
	row               []byte // [id, frame], encoded once for all observers
	out               chan []byte
	chat              chan []byte
	voice             chan []byte
	voiceEnabled      bool
	voiceSpeakers     [voiceMaxSpeakers]activeSpeaker
	voiceCell         cell
	hasVoiceCell      bool
	team              *team
	voiceScope        string
	nextTeamInvite    time.Time
	poseUntil         time.Time
	onFoot            bool
	nextChat          time.Time
	allowed           uint16
	danceUntil        time.Time
	last              view
	sent              time.Time
}

type world struct {
	hunt            huntRound
	diag            diagnostics
	mu              sync.Mutex
	nextID          int
	nextTeamID      int
	players         map[*player]struct{}
	voiceGrid       map[cell][]*player
	teamInvites     []*teamInvite
	chatWindow      [10]time.Time // expiration times for the last ten messages
	hotdogDriver    *player
	hotdog          hotdogState
	hotdogIdleSince time.Time
}

func (w *world) join(limit int) *player {
	w.mu.Lock()
	defer w.mu.Unlock()
	if len(w.players) >= limit {
		return nil
	}
	w.nextID++
	p := &player{
		stamp: stamp{id: w.nextID},
		out:   make(chan []byte, 1),
		chat:  make(chan []byte, 16),
		voice: make(chan []byte, voiceQueueCap),
	}
	w.players[p] = struct{}{}
	return p
}

func (w *world) leave(p *player) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.hotdogDriver == p {
		w.hotdogDriver = nil
		w.hotdog.driver = 0
		w.hotdogIdleSince = time.Now()
	}
	p.car = nil
	w.hunt.remove(p)
	w.leaveTeamLocked(p)
	w.removeVoiceGrid(p)
	delete(w.players, p)
}

func (w *world) ensureHotdog(now time.Time) {
	if w.hotdog.x == 0 && w.hotdog.z == 0 && w.hotdog.yaw == 0 {
		w.hotdog = hotdogState{x: hotdogSpawnX, z: hotdogSpawnZ, y: hotdogSpawnY, yaw: hotdogSpawnYaw}
		w.hotdogIdleSince = time.Time{}
		return
	}
	if w.hotdogDriver == nil && !w.hotdogIdleSince.IsZero() && now.Sub(w.hotdogIdleSince) >= hotdogIdleLimit {
		w.hotdog = hotdogState{x: hotdogSpawnX, z: hotdogSpawnZ, y: hotdogSpawnY, yaw: hotdogSpawnYaw}
		w.hotdogIdleSince = time.Time{}
	}
}

func (w *world) move(p *player, frame []int) bool {
	w.mu.Lock()
	defer w.mu.Unlock()
	if frame[0] <= p.seq {
		return false
	}
	now := time.Now()
	w.ensureHotdog(now)
	if frame[5] == hotdogMode {
		if w.hotdogDriver == nil || w.hotdogDriver == p {
			w.hotdogDriver = p
			w.hotdogIdleSince = time.Time{}
			w.hotdog = hotdogState{driver: p.id, x: frame[1], z: frame[2], y: frame[3], yaw: frame[4]}
		}
		// Additional players in mode 5 ride as passengers on the single server
		// vehicle without overriding the sole driver's authoritative pose.
	} else if w.hotdogDriver == p {
		w.hotdogDriver = nil
		w.hotdog.driver = 0
		w.hotdogIdleSince = now
	}
	p.seq, p.x, p.z, p.y, p.interior = frame[0], frame[1], frame[2], frame[3], frame[8]
	w.updateVoiceGrid(p)
	p.onFoot = frame[5] == 0 && frame[8] == 0 && frame[12] == 0
	if w.hunt.includes(p) && !w.hunt.eligible(p, now) {
		w.hunt.remove(p)
	}
	p.updateCar(now)
	p.poseUntil = now.Add(poseTimeout)
	p.allowed = activityCeiling(frame)
	if p.car != nil {
		p.allowed = 0
	}
	if p.activity > p.allowed {
		p.activity = 0
	}
	p.row, _ = json.Marshal([2]any{p.id, frame})
	return true
}

// Translate signed coordinates into positive space before integer division.
func (p *player) cell() cell {
	return cell{(p.x + 358400) / radius, (p.z + 179200) / radius, p.interior}
}

type candidate struct {
	peer     *player
	distance int64
}

// Reuse one list for the entire tick. Sorting once avoids shifting up to
// 100 entries per insertion at crowded starts. Break ties by session ID.
func (p *player) nearest(grid map[cell][]*player, scratch []candidate, h *huntRound) []candidate {
	playing := h.includes(p)
	nearby := scratch[:0]
	c := p.cell()
	for x := c.x - 1; x <= c.x+1; x++ {
		for z := c.z - 1; z <= c.z+1; z++ {
			for _, q := range grid[cell{x, z, c.interior}] {
				if q == p {
					continue
				}
				// Diagonally adjacent cells can exceed MaxInt32 cm².
				dx, dz := int64(p.x-q.x), int64(p.z-q.z)
				d := dx*dx + dz*dz
				if d > radius*radius {
					continue
				}
				// Hidden avatars can fill spare slots, but never displace
				// visible walkers. Use foot heights so the stairs connect
				// continuously to both floors.
				dy := p.y - q.y
				if d < 58*58 {
					d = radius*radius + 1
				} else if p.interior == redGym && (dy <= -levelGap || dy >= levelGap) {
					d += radius*radius + 1
				}
				// Keep every prop in the seeker’s view even in a crowd.
				if playing && h.includes(q) {
					d -= 2*radius*radius + 2
				}
				nearby = append(nearby, candidate{q, d})
			}
		}
	}
	slices.SortFunc(nearby, func(a, b candidate) int {
		if a.distance != b.distance {
			return cmp.Compare(a.distance, b.distance)
		}
		return cmp.Compare(a.peer.id, b.peer.id)
	})
	return nearby[:min(len(nearby), nearbyLimit)]
}

// A peer normally stays in the same slot. If distance sorting changes,
// compare by seat. A peer returning to range gets both fields again.
func (v *view) stampAt(slot, id int) stamp {
	if v.nearby[slot].id == id {
		return v.nearby[slot]
	}
	for i := range v.nearby {
		s := v.nearby[i]
		if s.id == 0 {
			break
		}
		if s.id == id {
			return s
		}
	}
	return stamp{}
}

func (p *player) publish(now time.Time, online int, nearby []candidate, hd hotdogState, hunt *huntPacket) {
	if len(p.out) != 0 {
		return // Keep the last queued view for the next attempt.
	}
	v := view{hunt: hunt, online: online, hotdog: hd, car: p.car}
	size := 120 + len(`,"hunt":`) + len(hunt.data) + len(`,"cars":{}`)
	if p.car != nil {
		size += len(p.car.entry)
	}
	for i, c := range nearby {
		q := c.peer
		v.nearby[i] = q.stamp
		v.custom = v.custom || q.profile != nil || q.activity != 0
		size += len(q.row) + 1
		if q.car != nil {
			size += len(q.car.entry) + 1
		}
	}
	if v == p.last && now.Sub(p.sent) < 5*time.Second {
		return
	}

	// The first snapshot advertises support even on an empty campus.
	var changed, acting [nearbyLimit]*player
	updates := changed[:0]
	actions := acting[:0]
	if v.custom || p.last.custom {
		for i, c := range nearby {
			q := c.peer
			previous := p.last.stampAt(i, q.id)
			if q.profile != previous.profile {
				updates = append(updates, q)
				size += len(q.profile.payload()) + 24 // quoted seat ID and separators
			}
			if q.activity != previous.activity {
				actions = append(actions, q)
				size += 28
			}
		}
	}
	profiles := p.last.online == 0 || len(updates) > 0
	if profiles {
		size += len(`,"profiles":{}`)
	}
	activities := p.last.online == 0 || len(actions) > 0
	if activities {
		size += len(`,"activities":{}`)
	}
	advertiseVoice := p.last.online == 0
	if advertiseVoice {
		size += len(`,"voice":true,"team":true`)
	}
	b := append(make([]byte, 0, size), `{"self":`...)
	b = strconv.AppendInt(b, int64(p.id), 10)
	b = append(b, `,"online":`...)
	b = strconv.AppendInt(b, int64(online), 10)
	b = append(b, `,"nearby":[`...)
	for i, c := range nearby {
		q := c.peer
		if i > 0 {
			b = append(b, ',')
		}
		b = append(b, q.row...)
	}
	b = append(b, ']')
	b = append(b, `,"hunt":`...)
	b = append(b, hunt.data...)
	b = append(b, `,"cars":{`...)
	if p.car != nil {
		b = append(b, p.car.entry...)
	}
	for _, c := range nearby {
		if car := c.peer.car; car != nil {
			if b[len(b)-1] != '{' {
				b = append(b, ',')
			}
			b = append(b, car.entry...)
		}
	}
	b = append(b, '}')
	b = append(b, `,"hotdog":[`...)
	b = strconv.AppendInt(b, int64(hd.driver), 10)
	b = append(b, ',')
	b = strconv.AppendInt(b, int64(hd.x), 10)
	b = append(b, ',')
	b = strconv.AppendInt(b, int64(hd.z), 10)
	b = append(b, ',')
	b = strconv.AppendInt(b, int64(hd.y), 10)
	b = append(b, ',')
	b = strconv.AppendInt(b, int64(hd.yaw), 10)
	b = append(b, ']')
	if profiles {
		b = append(b, `,"profiles":{`...)
		for i, q := range updates {
			if i > 0 {
				b = append(b, ',')
			}
			b = append(b, '"')
			b = strconv.AppendInt(b, int64(q.id), 10)
			b = append(b, `":`...)
			b = append(b, q.profile.payload()...)
		}
		b = append(b, '}')
	}
	if activities {
		b = append(b, `,"activities":{`...)
		for i, q := range actions {
			if i > 0 {
				b = append(b, ',')
			}
			b = append(b, '"')
			b = strconv.AppendInt(b, int64(q.id), 10)
			b = append(b, `":`...)
			b = strconv.AppendUint(b, uint64(q.activity), 10)
		}
		b = append(b, '}')
	}
	if advertiseVoice {
		b = append(b, `,"voice":true,"team":true`...)
	}
	// A slow socket never blocks the simulation or grows an unbounded queue.
	// Commit all stamps only when queued in socket order.
	select {
	case p.out <- append(b, '}'):
		p.last, p.sent = v, now
	default:
	}
}

func (w *world) broadcast(now time.Time) {
	w.mu.Lock()
	grid := make(map[cell][]*player)
	online := 0
	for p := range w.players {
		if p.seq == 0 {
			continue
		}
		if p.car != nil && !now.Before(p.poseUntil) {
			p.car = nil
		}
		if p.activity > snackLimit && !now.Before(p.danceUntil) {
			p.activity = 0
		}
		c := p.cell()
		grid[c] = append(grid[c], p)
		online++
	}
	w.ensureHotdog(now)
	w.pruneTeamInvitesLocked(now, true)
	w.hunt.advance(now)
	hd := w.hotdog
	scratch := make([]candidate, 0, online)
	for p := range w.players {
		if p.seq != 0 {
			p.publish(now, online, p.nearest(grid, scratch, &w.hunt), hd, w.hunt.view(p, now))
		}
	}
	w.mu.Unlock()
	w.diag.tick(time.Now(), online)
}
