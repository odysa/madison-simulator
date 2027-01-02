package main

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	_ "image/png"
	"io"
	"log/slog"
	"math"
	"mime"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	bugShotUploadPath = "/bug-screenshot"
	bugShotServePref  = "/bug-shots/"

	bugShotMaxUploadBytes         = 2 << 20   // 2 MiB hard body limit
	bugShotMaxDim                 = 2560      // max width or height before pixel allocation
	bugShotMaxPixels              = 4_000_000 // 4 MP cap against decompression bombs
	bugShotJPEGQuality            = 86
	bugShotDefaultTTL             = 30 * 24 * time.Hour
	bugShotDefaultMaxBytes        = 256 << 20 // 256 MiB disk ceiling
	bugShotDefaultMaxFiles        = 2000      // 2,000 file ceiling
	bugShotMemoryFallbackMaxBytes = 64 << 20  // bounded RAM ceiling in read-only containers
	bugShotMemoryFallbackMaxFiles = 500
	bugShotDefaultMaxConcurrent   = 3
	bugShotReadTimeout            = 10 * time.Second
	bugShotCleanupInterval        = 10 * time.Minute

	bugShotPerIPShortLimit  = 5
	bugShotPerIPShortWindow = 10 * time.Minute
	bugShotPerIPDayLimit    = 20
	bugShotPerIPDayWindow   = 24 * time.Hour
	bugShotGlobalLimit      = 60
	bugShotGlobalWindow     = time.Hour
	bugShotMaxTrackedIPs    = 4096
)

type bugShotConfig struct {
	Dir              string
	MemoryOnly       bool
	TTL              time.Duration
	MaxBytes         int64
	MaxFiles         int
	PublicURL        string
	TrustProxy       bool
	MaxConcurrent    int
	PerIPShortLimit  int
	PerIPShortWindow time.Duration
	PerIPDayLimit    int
	PerIPDayWindow   time.Duration
	GlobalLimit      int
	GlobalWindow     time.Duration
	MaxTrackedIPs    int
	Now              func() time.Time
}

type bugShotEntry struct {
	id        string
	size      int64
	createdAt time.Time
	data      []byte // populated only in memory-only / read-only fallback mode
}

type ipRateBucket struct {
	times    []time.Time
	lastSeen time.Time
}

type bugShotLimiter struct {
	mu          sync.Mutex
	shortLimit  int
	shortWindow time.Duration
	dayLimit    int
	dayWindow   time.Duration
	globalLimit int
	globalWin   time.Duration
	maxIPs      int
	global      []time.Time
	byIP        map[string]*ipRateBucket
}

func newBugShotLimiter(cfg bugShotConfig) *bugShotLimiter {
	return &bugShotLimiter{
		shortLimit:  cfg.PerIPShortLimit,
		shortWindow: cfg.PerIPShortWindow,
		dayLimit:    cfg.PerIPDayLimit,
		dayWindow:   cfg.PerIPDayWindow,
		globalLimit: cfg.GlobalLimit,
		globalWin:   cfg.GlobalWindow,
		maxIPs:      cfg.MaxTrackedIPs,
		byIP:        make(map[string]*ipRateBucket),
	}
}

func pruneTimes(ts []time.Time, cutoff time.Time) []time.Time {
	i := 0
	for i < len(ts) && !ts[i].After(cutoff) {
		i++
	}
	if i == 0 {
		return ts
	}
	if i >= len(ts) {
		return ts[:0]
	}
	copy(ts, ts[i:])
	return ts[:len(ts)-i]
}

func clampRetry(d time.Duration) time.Duration {
	if d < time.Second {
		return time.Second
	}
	return d
}

func (l *bugShotLimiter) allow(ip string, now time.Time) (bool, time.Duration, string) {
	l.mu.Lock()
	defer l.mu.Unlock()

	l.global = pruneTimes(l.global, now.Add(-l.globalWin))
	if len(l.global) >= l.globalLimit {
		retry := clampRetry(l.global[0].Add(l.globalWin).Sub(now))
		return false, retry, "global"
	}

	dayCutoff := now.Add(-l.dayWindow)
	shortCutoff := now.Add(-l.shortWindow)

	b := l.byIP[ip]
	if b != nil {
		b.times = pruneTimes(b.times, dayCutoff)
		if len(b.times) >= l.dayLimit {
			retry := clampRetry(b.times[0].Add(l.dayWindow).Sub(now))
			return false, retry, "ip_day"
		}
		shortCount := 0
		var oldestShort time.Time
		for _, t := range b.times {
			if t.After(shortCutoff) {
				if shortCount == 0 {
					oldestShort = t
				}
				shortCount++
			}
		}
		if shortCount >= l.shortLimit {
			retry := clampRetry(oldestShort.Add(l.shortWindow).Sub(now))
			return false, retry, "ip_short"
		}
	} else {
		if len(l.byIP) >= l.maxIPs {
			for k, existing := range l.byIP {
				existing.times = pruneTimes(existing.times, dayCutoff)
				if len(existing.times) == 0 {
					delete(l.byIP, k)
				}
			}
		}
		if len(l.byIP) >= l.maxIPs {
			var oldestKey string
			var oldestTime time.Time
			first := true
			for k, existing := range l.byIP {
				if first || existing.lastSeen.Before(oldestTime) {
					oldestKey = k
					oldestTime = existing.lastSeen
					first = false
				}
			}
			if !first {
				delete(l.byIP, oldestKey)
			}
		}
		b = &ipRateBucket{}
		l.byIP[ip] = b
	}

	b.times = append(b.times, now)
	b.lastSeen = now
	l.global = append(l.global, now)
	return true, 0, ""
}

type bugShotStore struct {
	mu         sync.Mutex
	dir        string
	memoryOnly bool
	ttl        time.Duration
	maxBytes   int64
	maxFiles   int
	publicURL  string
	trustProxy bool
	now        func() time.Time
	sem        chan struct{}
	limiter    *bugShotLimiter

	entries    map[string]*bugShotEntry
	totalBytes int64
}

func normalizePublicURL(raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", nil
	}
	u, err := url.Parse(raw)
	if err != nil {
		return "", fmt.Errorf("invalid public URL: %w", err)
	}
	if (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" {
		return "", errors.New("public URL must be http(s)://host[:port][/prefix] without credentials or query")
	}
	u.Path = strings.TrimRight(u.Path, "/")
	return u.String(), nil
}

func probeWritableDir(dir string) error {
	if err := os.MkdirAll(dir, 0o750); err != nil {
		return err
	}
	f, err := os.CreateTemp(dir, ".probe-*")
	if err != nil {
		return err
	}
	name := f.Name()
	_ = f.Close()
	return os.Remove(name)
}

func newBugShotStore(cfg bugShotConfig) (*bugShotStore, error) {
	if cfg.TTL <= 0 {
		cfg.TTL = bugShotDefaultTTL
	}
	if cfg.MaxBytes <= 0 {
		cfg.MaxBytes = bugShotDefaultMaxBytes
	}
	if cfg.MaxFiles <= 0 {
		cfg.MaxFiles = bugShotDefaultMaxFiles
	}
	if cfg.MaxConcurrent <= 0 {
		cfg.MaxConcurrent = bugShotDefaultMaxConcurrent
	}
	if cfg.PerIPShortLimit <= 0 {
		cfg.PerIPShortLimit = bugShotPerIPShortLimit
	}
	if cfg.PerIPShortWindow <= 0 {
		cfg.PerIPShortWindow = bugShotPerIPShortWindow
	}
	if cfg.PerIPDayLimit <= 0 {
		cfg.PerIPDayLimit = bugShotPerIPDayLimit
	}
	if cfg.PerIPDayWindow <= 0 {
		cfg.PerIPDayWindow = bugShotPerIPDayWindow
	}
	if cfg.GlobalLimit <= 0 {
		cfg.GlobalLimit = bugShotGlobalLimit
	}
	if cfg.GlobalWindow <= 0 {
		cfg.GlobalWindow = bugShotGlobalWindow
	}
	if cfg.MaxTrackedIPs <= 0 {
		cfg.MaxTrackedIPs = bugShotMaxTrackedIPs
	}
	if cfg.Now == nil {
		cfg.Now = time.Now
	}

	pubURL, err := normalizePublicURL(cfg.PublicURL)
	if err != nil {
		return nil, err
	}

	s := &bugShotStore{
		dir:        strings.TrimSpace(cfg.Dir),
		memoryOnly: cfg.MemoryOnly,
		ttl:        cfg.TTL,
		maxBytes:   cfg.MaxBytes,
		maxFiles:   cfg.MaxFiles,
		publicURL:  pubURL,
		trustProxy: cfg.TrustProxy,
		now:        cfg.Now,
		sem:        make(chan struct{}, cfg.MaxConcurrent),
		limiter:    newBugShotLimiter(cfg),
		entries:    make(map[string]*bugShotEntry),
	}

	if !s.memoryOnly {
		if s.dir != "" {
			if err := probeWritableDir(s.dir); err != nil {
				return nil, fmt.Errorf("bug shot dir %q is not writable: %w", s.dir, err)
			}
		} else {
			candidate := filepath.Join(os.TempDir(), "madverse-bug-shots")
			if err := probeWritableDir(candidate); err != nil {
				s.memoryOnly = true
				s.dir = ""
				if s.maxBytes > bugShotMemoryFallbackMaxBytes {
					s.maxBytes = bugShotMemoryFallbackMaxBytes
				}
				if s.maxFiles > bugShotMemoryFallbackMaxFiles {
					s.maxFiles = bugShotMemoryFallbackMaxFiles
				}
				slog.Warn("bug_shots_memory_fallback", "dir", candidate, "max_bytes", s.maxBytes, "max_files", s.maxFiles)
			} else {
				s.dir = candidate
			}
		}
	}

	if !s.memoryOnly {
		if err := s.loadExisting(); err != nil {
			return nil, err
		}
	}
	return s, nil
}

func isValidBugShotID(id string) bool {
	if len(id) != 32 {
		return false
	}
	for i := 0; i < 32; i++ {
		c := id[i]
		if !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f')) {
			return false
		}
	}
	return true
}

func (s *bugShotStore) loadExisting() error {
	items, err := os.ReadDir(s.dir)
	if err != nil {
		return err
	}
	now := s.now()
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, item := range items {
		name := item.Name()
		if strings.HasPrefix(name, ".tmp-") || strings.HasPrefix(name, ".probe-") {
			_ = os.Remove(filepath.Join(s.dir, name))
			continue
		}
		if item.IsDir() || len(name) != 36 || !strings.HasSuffix(name, ".jpg") {
			continue
		}
		id := name[:32]
		if !isValidBugShotID(id) {
			continue
		}
		info, err := item.Info()
		if err != nil || !info.Mode().IsRegular() {
			continue
		}
		e := &bugShotEntry{
			id:        id,
			size:      info.Size(),
			createdAt: info.ModTime(),
		}
		s.entries[id] = e
		s.totalBytes += e.size
	}
	s.evictLocked(now, "")
	return nil
}

func (s *bugShotStore) pruneExpired() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.evictLocked(s.now(), "")
}

func (s *bugShotStore) evictLocked(now time.Time, protectID string) {
	// 1. Remove expired entries first.
	for id, e := range s.entries {
		if id == protectID {
			continue
		}
		if now.Sub(e.createdAt) >= s.ttl {
			s.removeEntryLocked(id, e)
		}
	}
	// 2. Evict oldest-first until both totalBytes and file count are within cap.
	for s.totalBytes > s.maxBytes || len(s.entries) > s.maxFiles {
		var oldestID string
		var oldest *bugShotEntry
		for id, e := range s.entries {
			if id == protectID {
				continue
			}
			if oldest == nil || e.createdAt.Before(oldest.createdAt) || (e.createdAt.Equal(oldest.createdAt) && id < oldestID) {
				oldestID = id
				oldest = e
			}
		}
		if oldest == nil {
			break
		}
		s.removeEntryLocked(oldestID, oldest)
	}
}

func (s *bugShotStore) removeEntryLocked(id string, e *bugShotEntry) {
	delete(s.entries, id)
	s.totalBytes -= e.size
	if s.totalBytes < 0 {
		s.totalBytes = 0
	}
	if !s.memoryOnly && s.dir != "" {
		_ = os.Remove(filepath.Join(s.dir, id+".jpg"))
	}
}

func generateBugShotID() (string, error) {
	var raw [16]byte
	if _, err := io.ReadFull(rand.Reader, raw[:]); err != nil {
		return "", err
	}
	return hex.EncodeToString(raw[:]), nil
}

func (s *bugShotStore) save(data []byte) (string, error) {
	if int64(len(data)) > s.maxBytes || s.maxFiles <= 0 {
		return "", errors.New("screenshot exceeds store capacity")
	}
	id, err := generateBugShotID()
	if err != nil {
		return "", err
	}
	now := s.now()

	if !s.memoryOnly {
		tmp, err := os.CreateTemp(s.dir, ".tmp-*.jpg")
		if err != nil {
			return "", err
		}
		tmpName := tmp.Name()
		if _, err := tmp.Write(data); err != nil {
			_ = tmp.Close()
			_ = os.Remove(tmpName)
			return "", err
		}
		if err := tmp.Close(); err != nil {
			_ = os.Remove(tmpName)
			return "", err
		}
		finalPath := filepath.Join(s.dir, id+".jpg")
		if err := os.Rename(tmpName, finalPath); err != nil {
			_ = os.Remove(tmpName)
			return "", err
		}
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	e := &bugShotEntry{
		id:        id,
		size:      int64(len(data)),
		createdAt: now,
	}
	if s.memoryOnly {
		buf := make([]byte, len(data))
		copy(buf, data)
		e.data = buf
	}
	s.entries[id] = e
	s.totalBytes += e.size
	s.evictLocked(now, id)
	return id, nil
}

func (s *bugShotStore) get(id string) ([]byte, bool) {
	if !isValidBugShotID(id) {
		return nil, false
	}
	now := s.now()
	s.mu.Lock()
	e, ok := s.entries[id]
	if !ok {
		s.mu.Unlock()
		return nil, false
	}
	if now.Sub(e.createdAt) >= s.ttl {
		s.removeEntryLocked(id, e)
		s.mu.Unlock()
		return nil, false
	}
	if s.memoryOnly {
		data := e.data
		s.mu.Unlock()
		return data, true
	}
	path := filepath.Join(s.dir, id+".jpg")
	s.mu.Unlock()

	data, err := os.ReadFile(path)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			s.mu.Lock()
			if cur, exists := s.entries[id]; exists {
				s.removeEntryLocked(id, cur)
			}
			s.mu.Unlock()
		}
		return nil, false
	}
	return data, true
}

func parseIPString(raw string) (string, bool) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", false
	}
	if host, _, err := net.SplitHostPort(raw); err == nil {
		raw = host
	}
	raw = strings.TrimPrefix(strings.TrimSuffix(raw, "]"), "[")
	addr, err := netip.ParseAddr(raw)
	if err != nil {
		return "", false
	}
	return addr.Unmap().String(), true
}

func (s *bugShotStore) clientIP(r *http.Request) string {
	if s.trustProxy {
		// Take the right-most valid IP appended by the trusted edge proxy so
		// client-supplied leading entries cannot spoof the rate-limit key.
		if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
			parts := strings.Split(xff, ",")
			for i := len(parts) - 1; i >= 0; i-- {
				if ip, ok := parseIPString(parts[i]); ok {
					return ip
				}
			}
		}
	}
	if ip, ok := parseIPString(r.RemoteAddr); ok {
		return ip
	}
	return "unknown"
}

func validHostHeader(host string) bool {
	if host == "" || len(host) > 255 {
		return false
	}
	for i := 0; i < len(host); i++ {
		c := host[i]
		if c <= 0x20 || c >= 0x7f || c == '/' || c == '\\' || c == '@' || c == '?' || c == '#' {
			return false
		}
	}
	return true
}

func (s *bugShotStore) publicBaseURL(r *http.Request) (string, bool) {
	if s.publicURL != "" {
		return s.publicURL, true
	}
	if !validHostHeader(r.Host) {
		return "", false
	}
	scheme := "http"
	if r.TLS != nil {
		scheme = "https"
	}
	if s.trustProxy {
		if proto := r.Header.Get("X-Forwarded-Proto"); proto != "" {
			first, _, _ := strings.Cut(proto, ",")
			switch strings.ToLower(strings.TrimSpace(first)) {
			case "https":
				scheme = "https"
			case "http":
				scheme = "http"
			}
		}
	}
	return scheme + "://" + r.Host, true
}

func reencodeBugScreenshot(raw []byte) ([]byte, error) {
	cfg, format, err := image.DecodeConfig(bytes.NewReader(raw))
	if err != nil {
		return nil, errors.New("invalid image")
	}
	if format != "jpeg" && format != "png" {
		return nil, errors.New("unsupported image format")
	}
	if cfg.Width <= 0 || cfg.Height <= 0 || cfg.Width > bugShotMaxDim || cfg.Height > bugShotMaxDim || int64(cfg.Width)*int64(cfg.Height) > bugShotMaxPixels {
		return nil, errors.New("image dimensions exceed limit")
	}
	img, format2, err := image.Decode(bytes.NewReader(raw))
	if err != nil || format2 != format {
		return nil, errors.New("corrupt image")
	}
	bounds := img.Bounds()
	if bounds.Dx() != cfg.Width || bounds.Dy() != cfg.Height {
		return nil, errors.New("image bounds mismatch")
	}
	var out bytes.Buffer
	if err := jpeg.Encode(&out, img, &jpeg.Options{Quality: bugShotJPEGQuality}); err != nil {
		return nil, errors.New("failed to encode jpeg")
	}
	if out.Len() == 0 || out.Len() > bugShotMaxUploadBytes {
		return nil, errors.New("encoded image exceeds limit")
	}
	return out.Bytes(), nil
}

func writeBugShotError(rw http.ResponseWriter, status int, msg string) {
	rw.Header().Set("Content-Type", "application/json")
	rw.WriteHeader(status)
	_ = json.NewEncoder(rw).Encode(struct {
		Error string `json:"error"`
	}{Error: msg})
}

func (s *bugShotStore) handleOptions(checkOrigin func(*http.Request) bool) http.HandlerFunc {
	return func(rw http.ResponseWriter, r *http.Request) {
		rw.Header().Set("Vary", "Origin")
		origin := r.Header.Get("Origin")
		if origin == "" || !checkOrigin(r) {
			rw.WriteHeader(http.StatusForbidden)
			return
		}
		rw.Header().Set("Access-Control-Allow-Origin", origin)
		rw.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
		rw.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		rw.Header().Set("Access-Control-Max-Age", "600")
		rw.WriteHeader(http.StatusNoContent)
	}
}

func (s *bugShotStore) handleUpload(checkOrigin func(*http.Request) bool, diag *diagnostics) http.HandlerFunc {
	return func(rw http.ResponseWriter, r *http.Request) {
		rw.Header().Set("Vary", "Origin")
		rw.Header().Set("Cache-Control", "no-store")
		rw.Header().Set("X-Content-Type-Options", "nosniff")

		origin := r.Header.Get("Origin")
		if origin == "" || !checkOrigin(r) {
			if diag != nil {
				diag.reject("bug_shot_origin")
			}
			writeBugShotError(rw, http.StatusForbidden, "origin not allowed")
			return
		}
		rw.Header().Set("Access-Control-Allow-Origin", origin)

		mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
		if err != nil || (mediaType != "image/jpeg" && mediaType != "image/png") {
			if diag != nil {
				diag.reject("bug_shot_media_type")
			}
			writeBugShotError(rw, http.StatusUnsupportedMediaType, "content type must be image/jpeg or image/png")
			return
		}

		ip := s.clientIP(r)
		if ok, retryAfter, reason := s.limiter.allow(ip, s.now()); !ok {
			secs := int(math.Ceil(retryAfter.Seconds()))
			if secs < 1 {
				secs = 1
			}
			rw.Header().Set("Retry-After", strconv.Itoa(secs))
			if diag != nil {
				diag.reject("bug_shot_rate_" + reason)
			}
			writeBugShotError(rw, http.StatusTooManyRequests, "rate limit exceeded")
			return
		}

		select {
		case s.sem <- struct{}{}:
			defer func() { <-s.sem }()
		default:
			rw.Header().Set("Retry-After", "2")
			if diag != nil {
				diag.reject("bug_shot_busy")
			}
			writeBugShotError(rw, http.StatusServiceUnavailable, "server busy")
			return
		}

		_ = http.NewResponseController(rw).SetReadDeadline(time.Now().Add(bugShotReadTimeout))
		r.Body = http.MaxBytesReader(rw, r.Body, bugShotMaxUploadBytes)
		raw, err := io.ReadAll(r.Body)
		if err != nil {
			var maxErr *http.MaxBytesError
			if errors.As(err, &maxErr) {
				if diag != nil {
					diag.reject("bug_shot_too_large")
				}
				writeBugShotError(rw, http.StatusRequestEntityTooLarge, "image exceeds 2 MiB limit")
				return
			}
			writeBugShotError(rw, http.StatusBadRequest, "failed to read image body")
			return
		}
		if len(raw) == 0 {
			writeBugShotError(rw, http.StatusBadRequest, "empty image body")
			return
		}

		cleanJPEG, err := reencodeBugScreenshot(raw)
		if err != nil {
			if diag != nil {
				diag.reject("bug_shot_invalid_image")
			}
			writeBugShotError(rw, http.StatusBadRequest, err.Error())
			return
		}

		baseURL, ok := s.publicBaseURL(r)
		if !ok {
			writeBugShotError(rw, http.StatusBadRequest, "invalid host")
			return
		}

		id, err := s.save(cleanJPEG)
		if err != nil {
			slog.Warn("bug_shot_save_failed", "error", err)
			writeBugShotError(rw, http.StatusInternalServerError, "could not store screenshot")
			return
		}

		if diag != nil {
			diag.record("bug_shot_upload", 0)
		}
		rw.Header().Set("Content-Type", "application/json")
		rw.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(rw).Encode(struct {
			ID  string `json:"id"`
			URL string `json:"url"`
		}{
			ID:  id,
			URL: baseURL + bugShotServePref + id + ".jpg",
		})
	}
}

func (s *bugShotStore) handleGet(rw http.ResponseWriter, r *http.Request) {
	rest, ok := strings.CutPrefix(r.URL.Path, bugShotServePref)
	if !ok || len(rest) != 36 || !strings.HasSuffix(rest, ".jpg") {
		rw.Header().Set("X-Content-Type-Options", "nosniff")
		rw.Header().Set("Cache-Control", "no-store")
		http.NotFound(rw, r)
		return
	}
	id := rest[:32]
	if !isValidBugShotID(id) {
		rw.Header().Set("X-Content-Type-Options", "nosniff")
		rw.Header().Set("Cache-Control", "no-store")
		http.NotFound(rw, r)
		return
	}
	data, found := s.get(id)
	if !found {
		rw.Header().Set("X-Content-Type-Options", "nosniff")
		rw.Header().Set("Cache-Control", "no-store")
		http.NotFound(rw, r)
		return
	}
	rw.Header().Set("Content-Type", "image/jpeg")
	rw.Header().Set("X-Content-Type-Options", "nosniff")
	rw.Header().Set("Content-Security-Policy", "default-src 'none'; sandbox")
	rw.Header().Set("Cache-Control", "public, max-age=86400")
	rw.Header().Set("Content-Length", strconv.Itoa(len(data)))
	rw.WriteHeader(http.StatusOK)
	_, _ = rw.Write(data)
}

func parseDurationWithDays(raw string) (time.Duration, error) {
	raw = strings.TrimSpace(raw)
	if strings.HasSuffix(raw, "d") {
		days, err := strconv.Atoi(strings.TrimSuffix(raw, "d"))
		if err != nil || days <= 0 {
			return 0, fmt.Errorf("invalid day duration %q", raw)
		}
		return time.Duration(days) * 24 * time.Hour, nil
	}
	d, err := time.ParseDuration(raw)
	if err != nil || d <= 0 {
		return 0, fmt.Errorf("invalid duration %q", raw)
	}
	return d, nil
}
