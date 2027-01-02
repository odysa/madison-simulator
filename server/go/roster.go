package main

import (
	"cmp"
	"encoding/json"
	"slices"
	"time"
)

// Deliberately separate from movement, voice and team state. A legacy client
// never agreed to publish its nickname outside the nearby set.
type rosterEntry struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
}

// Called with w.mu held after publishing the movement snapshots. Encode once
// per membership/name change, coalescing bursts and retaining only the latest
// version for each slow reader. No roster traffic on movement alone.
func (w *world) publishRoster(now time.Time, online int) {
	if !w.rosterDirty || now.Before(w.nextRoster) {
		return
	}
	w.rosterDirty = false
	w.nextRoster = now.Add(500 * time.Millisecond)
	if online == 0 {
		return
	}
	entries := make([]rosterEntry, 0, online)
	for p := range w.players {
		if p.seq == 0 {
			continue
		}
		e := rosterEntry{ID: p.id}
		if p.roster != nil && p.profile != nil {
			e.Name = p.profile.Name
		}
		entries = append(entries, e)
	}
	slices.SortFunc(entries, func(a, b rosterEntry) int { return cmp.Compare(a.ID, b.ID) })
	data, err := json.Marshal(struct {
		Roster []rosterEntry `json:"roster"`
	}{entries})
	if err != nil {
		return
	}
	for p := range w.players {
		if p.seq == 0 || p.roster == nil {
			continue
		}
		select {
		case <-p.roster:
		default:
		}
		p.roster <- data
	}
}
