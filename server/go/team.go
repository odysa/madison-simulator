package main

import (
	"encoding/json"
	"time"
)

const (
	teamMaxMembers          = 8
	teamInviteTTL           = 20 * time.Second
	teamInviteCooldown      = 1500 * time.Millisecond
	teamMaxPendingPerTarget = 8
)

type team struct {
	id      int
	members []*player
}

type teamInvite struct {
	from    *player
	to      *player
	expires time.Time
}

type teamMemberMsg struct {
	ID   int    `json:"id"`
	Name string `json:"name,omitempty"`
}

func (p *player) displayName() string {
	if p.profile != nil {
		return p.profile.Name
	}
	return ""
}

func (p *player) normalizedScope() string {
	if p.voiceScope == "all" {
		return "all"
	}
	return "team"
}

func sendTeamState(p *player) {
	teamID := 0
	var members []teamMemberMsg
	if p.team != nil && len(p.team.members) >= 2 {
		teamID = p.team.id
		members = make([]teamMemberMsg, 0, len(p.team.members))
		for _, m := range p.team.members {
			members = append(members, teamMemberMsg{ID: m.id, Name: m.displayName()})
		}
	} else {
		members = []teamMemberMsg{}
	}
	msg, _ := json.Marshal(struct {
		Event   string          `json:"teamEvent"`
		TeamID  int             `json:"teamId"`
		Scope   string          `json:"scope"`
		Members []teamMemberMsg `json:"members"`
	}{"state", teamID, p.normalizedScope(), members})
	p.queueChat(msg)
}

// A small map-only snapshot every 200 ms. Do not expand the render,
// proximity voice or interaction sets. Give chat and roster updates priority.
func (w *world) sendTeamPositionsLocked(p *player, now time.Time) {
	if len(p.chat) > 0 {
		return
	}
	points := make([][4]int, 0, len(p.team.members))
	for _, q := range p.team.members {
		if q == p || q.team != p.team || q.seq == 0 || !now.Before(q.poseUntil) {
			continue
		}
		if (w.hunt.phase == "hide" || w.hunt.phase == "seek") && w.hunt.roles[q] > 0 {
			continue
		}
		points = append(points, [4]int{q.id, q.x, q.z, int(q.pose.yaw)})
	}
	msg, _ := json.Marshal(struct {
		Event  string   `json:"teamEvent"`
		TeamID int      `json:"teamId"`
		Points [][4]int `json:"points"`
	}{"positions", p.team.id, points})
	p.queueChat(msg)
}

func sendInviteResult(p *player, target int, status string) {
	msg, _ := json.Marshal(struct {
		Event  string `json:"teamEvent"`
		Target int    `json:"target"`
		Status string `json:"status"`
	}{"inviteResult", target, status})
	p.queueChat(msg)
}

func sendInviteNotice(to, from *player, ttl time.Duration) {
	ms := int(ttl.Milliseconds())
	if ms < 1000 {
		ms = 1000
	}
	msg, _ := json.Marshal(struct {
		Event     string `json:"teamEvent"`
		From      int    `json:"from"`
		Name      string `json:"name,omitempty"`
		ExpiresMs int    `json:"expiresMs"`
	}{"invite", from.id, from.displayName(), ms})
	to.queueChat(msg)
}

func (w *world) findPlayerByIDLocked(id int) *player {
	for q := range w.players {
		if q.id == id && q.seq != 0 {
			return q
		}
	}
	return nil
}

func (w *world) pruneTeamInvitesLocked(now time.Time, notify bool) {
	if len(w.teamInvites) == 0 {
		return
	}
	kept := w.teamInvites[:0]
	for _, inv := range w.teamInvites {
		if !now.Before(inv.expires) {
			if notify {
				if _, ok := w.players[inv.from]; ok {
					sendInviteResult(inv.from, inv.to.id, "expired")
				}
			}
			continue
		}
		kept = append(kept, inv)
	}
	for i := len(kept); i < len(w.teamInvites); i++ {
		w.teamInvites[i] = nil
	}
	w.teamInvites = kept
}

func (w *world) removeTeamMemberLocked(p *player, notifySelf bool) {
	t := p.team
	p.team = nil
	p.voiceScope = "team"
	if t == nil {
		if notifySelf {
			sendTeamState(p)
		}
		return
	}
	remaining := t.members[:0]
	for _, m := range t.members {
		if m != p {
			remaining = append(remaining, m)
		}
	}
	for i := len(remaining); i < len(t.members); i++ {
		t.members[i] = nil
	}
	t.members = remaining

	// Dissolve a 1-person team automatically so the last player returns to solo proximity voice.
	if len(t.members) < 2 {
		for _, m := range t.members {
			m.team = nil
			m.voiceScope = "team"
			sendTeamState(m)
		}
		t.members = nil
	} else {
		for _, m := range t.members {
			sendTeamState(m)
		}
	}
	if notifySelf {
		sendTeamState(p)
	}
}

func (w *world) leaveTeamLocked(p *player) {
	if len(w.teamInvites) > 0 {
		kept := w.teamInvites[:0]
		for _, inv := range w.teamInvites {
			if inv.from == p || inv.to == p {
				if inv.to == p {
					if _, ok := w.players[inv.from]; ok {
						sendInviteResult(inv.from, p.id, "offline")
					}
				}
				continue
			}
			kept = append(kept, inv)
		}
		for i := len(kept); i < len(w.teamInvites); i++ {
			w.teamInvites[i] = nil
		}
		w.teamInvites = kept
	}
	if p.team != nil {
		w.removeTeamMemberLocked(p, false)
	}
}

// Handle team management and voice-scope JSON control messages separately from chat.
func (w *world) handleTeam(p *player, data []byte, now time.Time) bool {
	var msg map[string]json.RawMessage
	if json.Unmarshal(data, &msg) != nil || len(msg) != 1 {
		return false
	}
	switch {
	case msg["teamInvite"] != nil:
		var targetID int
		if json.Unmarshal(msg["teamInvite"], &targetID) != nil || targetID <= 0 {
			return true
		}
		w.handleTeamInvite(p, targetID, now)
		return true
	case msg["teamRespond"] != nil:
		var req struct {
			From   int  `json:"from"`
			Accept bool `json:"accept"`
		}
		if json.Unmarshal(msg["teamRespond"], &req) != nil || req.From <= 0 {
			return true
		}
		w.handleTeamRespond(p, req.From, req.Accept, now)
		return true
	case msg["teamLeave"] != nil:
		var leave bool
		if json.Unmarshal(msg["teamLeave"], &leave) != nil || !leave {
			return true
		}
		w.mu.Lock()
		defer w.mu.Unlock()
		if _, active := w.players[p]; !active || p.seq == 0 {
			return true
		}
		w.removeTeamMemberLocked(p, true)
		return true
	case msg["voiceScope"] != nil:
		var scope string
		if json.Unmarshal(msg["voiceScope"], &scope) != nil || (scope != "team" && scope != "all") {
			return true
		}
		w.mu.Lock()
		defer w.mu.Unlock()
		if _, active := w.players[p]; !active || p.seq == 0 {
			return true
		}
		p.voiceScope = scope
		sendTeamState(p)
		return true
	default:
		return false
	}
}

func (w *world) handleTeamInvite(p *player, targetID int, now time.Time) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if _, active := w.players[p]; !active || p.seq == 0 || targetID == p.id {
		return
	}
	w.pruneTeamInvitesLocked(now, true)
	if now.Before(p.nextTeamInvite) {
		sendInviteResult(p, targetID, "busy")
		return
	}
	target := w.findPlayerByIDLocked(targetID)
	if target == nil {
		sendInviteResult(p, targetID, "offline")
		return
	}
	if p.team != nil && target.team == p.team {
		sendInviteResult(p, targetID, "accepted")
		return
	}
	if (p.team != nil && len(p.team.members) >= teamMaxMembers) ||
		(p.team == nil && target.team != nil && len(target.team.members) >= teamMaxMembers) {
		sendInviteResult(p, targetID, "full")
		return
	}
	pendingForTarget := 0
	for _, inv := range w.teamInvites {
		if inv.from == p && inv.to == target {
			sendInviteResult(p, targetID, "busy")
			return
		}
		if inv.to == target {
			pendingForTarget++
		}
	}
	if pendingForTarget >= teamMaxPendingPerTarget {
		sendInviteResult(p, targetID, "busy")
		return
	}
	p.nextTeamInvite = now.Add(teamInviteCooldown)
	w.teamInvites = append(w.teamInvites, &teamInvite{
		from:    p,
		to:      target,
		expires: now.Add(teamInviteTTL),
	})
	sendInviteNotice(target, p, teamInviteTTL)
	sendInviteResult(p, targetID, "sent")
}

func (w *world) handleTeamRespond(p *player, fromID int, accept bool, now time.Time) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if _, active := w.players[p]; !active || p.seq == 0 {
		return
	}
	w.pruneTeamInvitesLocked(now, true)
	idx := -1
	for i, inv := range w.teamInvites {
		if inv.to == p && inv.from.id == fromID {
			idx = i
			break
		}
	}
	if idx < 0 {
		sendInviteResult(p, fromID, "expired")
		return
	}
	inv := w.teamInvites[idx]
	last := len(w.teamInvites) - 1
	w.teamInvites[idx] = w.teamInvites[last]
	w.teamInvites[last] = nil
	w.teamInvites = w.teamInvites[:last]

	sender := inv.from
	if _, active := w.players[sender]; !active || sender.seq == 0 {
		sendInviteResult(p, fromID, "offline")
		return
	}
	if !accept {
		sendInviteResult(sender, p.id, "declined")
		return
	}
	if sender.team != nil && sender.team == p.team {
		sendInviteResult(sender, p.id, "accepted")
		sendTeamState(p)
		return
	}
	if sender.team != nil {
		if len(sender.team.members) >= teamMaxMembers {
			sendInviteResult(sender, p.id, "full")
			sendInviteResult(p, sender.id, "full")
			return
		}
		if p.team != nil {
			w.removeTeamMemberLocked(p, false)
		}
		p.team = sender.team
		p.voiceScope = "team"
		sender.team.members = append(sender.team.members, p)
	} else if p.team != nil {
		if len(p.team.members) >= teamMaxMembers {
			sendInviteResult(sender, p.id, "full")
			sendInviteResult(p, sender.id, "full")
			return
		}
		sender.team = p.team
		sender.voiceScope = "team"
		p.team.members = append(p.team.members, sender)
	} else {
		w.nextTeamID++
		t := &team{id: w.nextTeamID, members: []*player{sender, p}}
		sender.team = t
		p.team = t
		sender.voiceScope = "team"
		p.voiceScope = "team"
	}
	sendInviteResult(sender, p.id, "accepted")
	for _, m := range p.team.members {
		sendTeamState(m)
	}
}
