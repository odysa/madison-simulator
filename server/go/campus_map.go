package main

import (
	"cmp"
	"encoding/json"
	"slices"
	"time"
)

// Called under w.mu. Only participants who requested both the roster and
// the campus map share positions. Send one immutable snapshot of IDs and
// game coordinates in centimetres. No names, interiors or other pose fields.
func (w *world) publishCampusMap(now time.Time) {
	if now.Before(w.nextCampusMap) {
		return
	}
	w.nextCampusMap = now.Add(500 * time.Millisecond)
	var rows [][3]int
	for p := range w.players {
		if p.seq == 0 || p.campusMap == nil {
			continue
		}
		if (w.hunt.phase == "hide" || w.hunt.phase == "seek") && w.hunt.roles[p] > 0 {
			continue
		}
		rows = append(rows, [3]int{p.id, p.x, p.z})
	}
	slices.SortFunc(rows, func(a, b [3]int) int { return cmp.Compare(a[0], b[0]) })
	if slices.Equal(rows, w.lastCampusMap) {
		return
	}
	w.lastCampusMap = rows
	if rows == nil {
		rows = [][3]int{}
	}
	data, _ := json.Marshal(struct {
		CampusMap [][3]int `json:"campusMap"`
	}{rows})
	for p := range w.players {
		if p.seq == 0 || p.campusMap == nil {
			continue
		}
		select {
		case <-p.campusMap:
		default:
		}
		p.campusMap <- data
	}
}
