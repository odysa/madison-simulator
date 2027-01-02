package main

import (
	"encoding/binary"
	"encoding/json"
	"time"
)

const (
	// Proximity voice bounds in cm (35 m), matching VOICE_RANGE in src/voice-spatial.js.
	voiceRadius          = 3500
	voiceRadiusSq        = int64(voiceRadius) * int64(voiceRadius)
	// Vehicle radio broadcast bounds in cm: Hot Dog Mobile 50 m, other vehicles 5 m.
	radioHotdogRadius    = 5000
	radioHotdogRadiusSq  = int64(radioHotdogRadius) * int64(radioHotdogRadius)
	radioVehicleRadius   = 500
	radioVehicleRadiusSq = int64(radioVehicleRadius) * int64(radioVehicleRadius)
	voiceVersion         = 1
	voiceCodecGuardedMic = 4 // client only, stripped after membership check
	voiceCodecUlaw       = 1 // 16 kHz 8-bit ITU-T G.711 mu-law mono (mic voice)
	voiceCodecRadio      = 2 // 16 kHz 8-bit ITU-T G.711 mu-law mono (vehicle radio PA)
	voiceCodecHotdogPA   = 3 // server-stamped: parked/unmanned Hot Dog Mobile PA (50 m around w.hotdog)
	voiceClientHeader    = 4 // version(1) + seq(u16 LE) + codec(1)
	voiceServerHeader = 8 // senderID(u32 LE) + clientHeader(4)
	voiceMinPayload   = 160
	voiceMaxPayload   = 960
	voiceMaxPacket    = voiceClientHeader + voiceMaxPayload
	voiceRatePerSec   = 30
	voiceQueueCap     = 24
	voiceMaxSpeakers  = 6
	voiceSpeakerTTL   = 400 * time.Millisecond
)

type activeSpeaker struct {
	id     int
	distSq int64
	until  time.Time
}

func voiceCellFor(x, z, interior int) cell {
	return cell{(x + 358400) / voiceRadius, (z + 179200) / voiceRadius, interior}
}

func (w *world) updateVoiceGrid(p *player) {
	if w.voiceGrid == nil {
		w.voiceGrid = make(map[cell][]*player)
	}
	next := voiceCellFor(p.x, p.z, p.interior)
	if p.hasVoiceCell && p.voiceCell == next {
		return
	}
	if p.hasVoiceCell {
		w.removeVoiceGrid(p)
	}
	w.voiceGrid[next] = append(w.voiceGrid[next], p)
	p.voiceCell = next
	p.hasVoiceCell = true
}

func (w *world) removeVoiceGrid(p *player) {
	if !p.hasVoiceCell || w.voiceGrid == nil {
		return
	}
	list := w.voiceGrid[p.voiceCell]
	for i, q := range list {
		if q == p {
			last := len(list) - 1
			list[i] = list[last]
			list[last] = nil
			list = list[:last]
			break
		}
	}
	if len(list) == 0 {
		delete(w.voiceGrid, p.voiceCell)
	} else {
		w.voiceGrid[p.voiceCell] = list
	}
	p.hasVoiceCell = false
}

// Consume {"voice":true|false} opt-in messages separately from chat.
// Older clients never send this message, so the server never sends binary
// voice frames to them.
func (w *world) handleVoiceOpt(p *player, data []byte) bool {
	var msg map[string]json.RawMessage
	if json.Unmarshal(data, &msg) != nil || msg["voice"] == nil {
		return false
	}
	var enabled *bool
	if len(msg) != 1 || json.Unmarshal(msg["voice"], &enabled) != nil || enabled == nil {
		return true
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	if _, active := w.players[p]; !active || p.seq == 0 {
		return true
	}
	p.voiceEnabled = *enabled
	if !*enabled {
		clear(p.voiceSpeakers[:])
	}
	return true
}

func validVoicePacket(data []byte) bool {
	return len(data) >= voiceClientHeader+voiceMinPayload &&
		len(data) <= voiceMaxPacket &&
		data[0] == voiceVersion &&
		(data[3] == voiceCodecUlaw || data[3] == voiceCodecRadio || data[3] == voiceCodecHotdogPA)
}

func (p *player) allowSpeaker(speakerID int, distSq int64, now time.Time) bool {
	empty := -1
	farthest := -1
	var maxDist int64 = -1
	for i := range p.voiceSpeakers {
		s := &p.voiceSpeakers[i]
		if s.id != 0 && now.After(s.until) {
			*s = activeSpeaker{}
		}
		if s.id == speakerID {
			s.distSq = distSq
			s.until = now.Add(voiceSpeakerTTL)
			return true
		}
		if s.id == 0 {
			if empty < 0 {
				empty = i
			}
		} else if s.distSq > maxDist {
			maxDist = s.distSq
			farthest = i
		}
	}
	if empty >= 0 {
		p.voiceSpeakers[empty] = activeSpeaker{id: speakerID, distSq: distSq, until: now.Add(voiceSpeakerTTL)}
		return true
	}
	if farthest >= 0 && distSq < maxDist {
		p.voiceSpeakers[farthest] = activeSpeaker{id: speakerID, distSq: distSq, until: now.Add(voiceSpeakerTTL)}
		return true
	}
	return false
}

// Non-blocking enqueue that drops the oldest stale frame on a slow reader
// so proximity voice stays low-latency and never blocks the world.
func (p *player) queueVoice(packet []byte) {
	select {
	case p.voice <- packet:
		return
	default:
	}
	select {
	case <-p.voice:
	default:
	}
	select {
	case p.voice <- packet:
	default:
	}
}

// The sender's membership snapshot must match the authoritative ordered
// team exactly. A stale private packet never falls through to proximity.
func guardedMic(p *player, data []byte) []byte {
	if len(data) < 10 || data[8] > 1 {
		return nil
	}
	id := int(binary.LittleEndian.Uint32(data[4:8]))
	n := int(data[9])
	offset := 10 + 4*n
	if n > teamMaxMembers || offset > len(data) {
		return nil
	}
	if p.team == nil {
		if id != 0 || n != 0 || data[8] != 0 {
			return nil
		}
	} else {
		if id != p.team.id || n != len(p.team.members) || (data[8] == 1) != (p.voiceScope == "all") {
			return nil
		}
		for i, q := range p.team.members {
			if int(binary.LittleEndian.Uint32(data[10+i*4:])) != q.id {
				return nil
			}
		}
	}
	packet := data[offset-4:]
	copy(packet[:3], data[:3])
	packet[3] = voiceCodecUlaw
	return packet
}

func (w *world) handleVoice(p *player, data []byte, now time.Time) bool {
	guarded := len(data) >= 4 && data[3] == voiceCodecGuardedMic
	if !guarded && !validVoicePacket(data) {
		return false
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	if _, active := w.players[p]; !active || p.seq == 0 || !p.hasVoiceCell {
		return false
	}
	if guarded {
		data = guardedMic(p, data)
		if !validVoicePacket(data) {
			return false
		}
	}
	out := make([]byte, 4+len(data))
	binary.LittleEndian.PutUint32(out[0:4], uint32(p.id))
	copy(out[4:], data)

	codec := data[3]
	if codec == voiceCodecRadio || codec == voiceCodecHotdogPA {
		w.ensureHotdog(now)
		originX, originY, originZ, originInterior := p.x, p.y, p.z, p.interior
		c := p.voiceCell
		radiusSq := radioVehicleRadiusSq
		span := 1
		if codec == voiceCodecHotdogPA {
			// Explicit parked/unmanned Hot Dog Mobile PA: strictly verify ownership and
			// drop stale frames after timeout, takeover, car switch or disconnect.
			if w.hotdogDriver != nil || w.hotdogLastDriver != p || p.car != nil {
				return false
			}
			originX, originY, originZ, originInterior = w.hotdog.x, w.hotdog.y, w.hotdog.z, 0
			c = voiceCellFor(originX, originZ, 0)
			radiusSq = radioHotdogRadiusSq
			span = 2
		} else if p.mode == hotdogMode || w.hotdogDriver == p {
			radiusSq = radioHotdogRadiusSq
			span = 2 // 50 m exceeds one 35 m voiceGrid cell
		}
		for x := c.x - span; x <= c.x+span; x++ {
			for z := c.z - span; z <= c.z+span; z++ {
				for _, q := range w.voiceGrid[cell{x, z, originInterior}] {
					if q == p || !q.voiceEnabled || q.seq == 0 {
						continue
					}
					dy := originY - q.y
					if originInterior == redGym && (dy <= -levelGap || dy >= levelGap) {
						continue
					}
					dx, dz, dy64 := int64(originX-q.x), int64(originZ-q.z), int64(dy)
					d3Sq := dx*dx + dy64*dy64 + dz*dz
					if d3Sq >= radiusSq {
						continue
					}
					if !q.allowSpeaker(p.id, d3Sq, now) {
						continue
					}
					q.queueVoice(out)
				}
			}
		}
		return true
	}

	// When in a team, always deliver voice to all teammates regardless of distance
	// or interior/floor. Default voiceScope ("team") keeps voice strictly private
	// to the team; only "all" also broadcasts to nearby non-teammates within 35 m.
	if p.team != nil {
		for _, q := range p.team.members {
			if q == p || !q.voiceEnabled || q.seq == 0 {
				continue
			}
			if !q.allowSpeaker(p.id, 0, now) {
				continue
			}
			q.queueVoice(out)
		}
		if p.voiceScope != "all" {
			return true
		}
	}

	c := p.voiceCell
	for x := c.x - 1; x <= c.x+1; x++ {
		for z := c.z - 1; z <= c.z+1; z++ {
			for _, q := range w.voiceGrid[cell{x, z, c.interior}] {
				if q == p || !q.voiceEnabled || q.seq == 0 {
					continue
				}
				if p.team != nil && q.team == p.team {
					continue
				}
				dy := p.y - q.y
				if p.interior == redGym && (dy <= -levelGap || dy >= levelGap) {
					continue
				}
				dx, dz, dy64 := int64(p.x-q.x), int64(p.z-q.z), int64(dy)
				d3Sq := dx*dx + dy64*dy64 + dz*dz
				if d3Sq >= voiceRadiusSq {
					continue
				}
				if !q.allowSpeaker(p.id, d3Sq, now) {
					continue
				}
				q.queueVoice(out)
			}
		}
	}
	return true
}
