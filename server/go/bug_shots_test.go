package main

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"hash/crc32"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func makeTestImage(w, h int) image.Image {
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			img.SetRGBA(x, y, color.RGBA{
				R: uint8((x * 7) % 256),
				G: uint8((y * 11) % 256),
				B: uint8(((x + y) * 5) % 256),
				A: 255,
			})
		}
	}
	return img
}

func encodeTestPNG(t *testing.T, img image.Image) []byte {
	t.Helper()
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func encodeTestJPEG(t *testing.T, img image.Image, q int) []byte {
	t.Helper()
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, img, &jpeg.Options{Quality: q}); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

// injectPNGTextChunk inserts a valid PNG tEXt chunk right before IEND.
func injectPNGTextChunk(t *testing.T, raw []byte, keyword, text string) []byte {
	t.Helper()
	const iendLen = 12 // 4 len + 4 "IEND" + 4 crc
	if len(raw) < iendLen {
		t.Fatal("png too short")
	}
	payload := append([]byte(keyword), 0)
	payload = append(payload, []byte(text)...)
	var chunk bytes.Buffer
	_ = binary.Write(&chunk, binary.BigEndian, uint32(len(payload)))
	chunk.WriteString("tEXt")
	chunk.Write(payload)
	crc := crc32.ChecksumIEEE(append([]byte("tEXt"), payload...))
	_ = binary.Write(&chunk, binary.BigEndian, crc)

	var out bytes.Buffer
	out.Write(raw[:len(raw)-iendLen])
	out.Write(chunk.Bytes())
	out.Write(raw[len(raw)-iendLen:])
	return out.Bytes()
}

// injectJPEGApp1Exif inserts an APP1 EXIF segment right after SOI (FF D8).
func injectJPEGApp1Exif(t *testing.T, raw []byte, secret string) []byte {
	t.Helper()
	if len(raw) < 2 || raw[0] != 0xff || raw[1] != 0xd8 {
		t.Fatal("not jpeg")
	}
	payload := append([]byte("Exif\x00\x00"), []byte(secret)...)
	segLen := uint16(len(payload) + 2)
	var out bytes.Buffer
	out.Write(raw[:2])
	out.Write([]byte{0xff, 0xe1, byte(segLen >> 8), byte(segLen)})
	out.Write(payload)
	out.Write(raw[2:])
	return out.Bytes()
}

// makeMinimalPNGHeader creates a tiny 33-byte PNG signature + IHDR chunk with
// arbitrary claimed dimensions so DecodeConfig sees the dimensions without any
// pixel data or memory usage.
func makeMinimalPNGHeader(w, h uint32) []byte {
	var out bytes.Buffer
	out.Write([]byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'})
	var ihdr [13]byte
	binary.BigEndian.PutUint32(ihdr[0:4], w)
	binary.BigEndian.PutUint32(ihdr[4:8], h)
	ihdr[8] = 8 // bit depth
	ihdr[9] = 2 // truecolor RGB
	_ = binary.Write(&out, binary.BigEndian, uint32(len(ihdr)))
	out.WriteString("IHDR")
	out.Write(ihdr[:])
	crc := crc32.ChecksumIEEE(append([]byte("IHDR"), ihdr[:]...))
	_ = binary.Write(&out, binary.BigEndian, crc)
	return out.Bytes()
}

func newTestBugWorld(t *testing.T, cfg bugShotConfig, origins string) (*world, http.Handler) {
	t.Helper()
	store, err := newBugShotStore(cfg)
	if err != nil {
		t.Fatalf("newBugShotStore: %v", err)
	}
	w := &world{
		players:  make(map[*player]struct{}),
		bugShots: store,
	}
	return w, w.handler(16, origins)
}

func TestBugShotUploadAndServePNGAndJPEGStripMetadata(t *testing.T) {
	dir := t.TempDir()
	_, handler := newTestBugWorld(t, bugShotConfig{
		Dir:       dir,
		PublicURL: "https://world.madverse.example/",
	}, "https://odysa.github.io")

	// 1. PNG with embedded tEXt metadata chunk + trailing HTML polyglot.
	pngBytes := injectPNGTextChunk(t, encodeTestPNG(t, makeTestImage(160, 90)), "Comment", "SECRET_PNG_METADATA_123")
	pngBytes = append(pngBytes, []byte("<html><script>alert('xss')</script></html>")...)

	req := httptest.NewRequest(http.MethodPost, bugShotUploadPath, bytes.NewReader(pngBytes))
	req.Header.Set("Origin", "https://odysa.github.io")
	req.Header.Set("Content-Type", "image/png")
	req.RemoteAddr = "198.51.100.10:12345"
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("PNG upload status = %d, body = %s", rec.Code, rec.Body.String())
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "https://odysa.github.io" {
		t.Fatalf("ACAO = %q, want exact origin", got)
	}
	var resp struct {
		ID  string `json:"id"`
		URL string `json:"url"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("unmarshal response: %v", err)
	}
	if !isValidBugShotID(resp.ID) {
		t.Fatalf("invalid id %q", resp.ID)
	}
	wantURL := "https://world.madverse.example/bug-shots/" + resp.ID + ".jpg"
	if resp.URL != wantURL {
		t.Fatalf("url = %q, want %q", resp.URL, wantURL)
	}

	// Serve via GET and inspect headers + stripped bytes.
	getReq := httptest.NewRequest(http.MethodGet, "/bug-shots/"+resp.ID+".jpg", nil)
	getRec := httptest.NewRecorder()
	handler.ServeHTTP(getRec, getReq)
	if getRec.Code != http.StatusOK {
		t.Fatalf("GET status = %d", getRec.Code)
	}
	if got := getRec.Header().Get("Content-Type"); got != "image/jpeg" {
		t.Fatalf("Content-Type = %q", got)
	}
	if got := getRec.Header().Get("X-Content-Type-Options"); got != "nosniff" {
		t.Fatalf("X-Content-Type-Options = %q", got)
	}
	if got := getRec.Header().Get("Content-Security-Policy"); got != "default-src 'none'; sandbox" {
		t.Fatalf("CSP = %q", got)
	}
	if got := getRec.Header().Get("Cache-Control"); got != "public, max-age=86400" {
		t.Fatalf("Cache-Control = %q", got)
	}
	served := getRec.Body.Bytes()
	if bytes.Contains(served, []byte("SECRET_PNG_METADATA_123")) || bytes.Contains(served, []byte("<script>")) {
		t.Fatal("re-encoded JPEG retained PNG metadata or HTML polyglot")
	}
	cfg, format, err := image.DecodeConfig(bytes.NewReader(served))
	if err != nil || format != "jpeg" || cfg.Width != 160 || cfg.Height != 90 {
		t.Fatalf("served JPEG decode config failed: %v format=%q %dx%d", err, format, cfg.Width, cfg.Height)
	}

	// 2. JPEG with APP1 EXIF marker + trailing polyglot.
	jpgBytes := injectJPEGApp1Exif(t, encodeTestJPEG(t, makeTestImage(120, 80), 90), "GPS_LAT_43_LON_89_SECRET")
	jpgBytes = append(jpgBytes, []byte("POLYGLOT_TRAILER_PAYLOAD")...)

	req2 := httptest.NewRequest(http.MethodPost, bugShotUploadPath, bytes.NewReader(jpgBytes))
	req2.Header.Set("Origin", "https://odysa.github.io")
	req2.Header.Set("Content-Type", "image/jpeg")
	req2.RemoteAddr = "198.51.100.10:12346"
	rec2 := httptest.NewRecorder()
	handler.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusOK {
		t.Fatalf("JPEG upload status = %d, body = %s", rec2.Code, rec2.Body.String())
	}
	var resp2 struct {
		ID string `json:"id"`
	}
	_ = json.Unmarshal(rec2.Body.Bytes(), &resp2)
	getRec2 := httptest.NewRecorder()
	handler.ServeHTTP(getRec2, httptest.NewRequest(http.MethodGet, "/bug-shots/"+resp2.ID+".jpg", nil))
	served2 := getRec2.Body.Bytes()
	if bytes.Contains(served2, []byte("GPS_LAT_43_LON_89_SECRET")) || bytes.Contains(served2, []byte("POLYGLOT_TRAILER_PAYLOAD")) || bytes.Contains(served2, []byte{0xff, 0xe1}) {
		t.Fatal("re-encoded JPEG retained EXIF APP1 or polyglot trailer")
	}
}

func TestBugShotCORSAndOriginEnforcement(t *testing.T) {
	_, handler := newTestBugWorld(t, bugShotConfig{MemoryOnly: true}, "https://odysa.github.io, http://127.0.0.1:5173")

	// Allowed OPTIONS preflight
	optOK := httptest.NewRequest(http.MethodOptions, bugShotUploadPath, nil)
	optOK.Header.Set("Origin", "https://odysa.github.io")
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, optOK)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("OPTIONS allowed status = %d, want 204", rec.Code)
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "https://odysa.github.io" {
		t.Fatalf("ACAO = %q, want https://odysa.github.io (never *)", got)
	}
	if !strings.Contains(rec.Header().Get("Access-Control-Allow-Methods"), "POST") {
		t.Fatalf("ACAM = %q", rec.Header().Get("Access-Control-Allow-Methods"))
	}

	// Disallowed OPTIONS preflight
	optBad := httptest.NewRequest(http.MethodOptions, bugShotUploadPath, nil)
	optBad.Header.Set("Origin", "https://evil.example")
	recBad := httptest.NewRecorder()
	handler.ServeHTTP(recBad, optBad)
	if recBad.Code != http.StatusForbidden {
		t.Fatalf("OPTIONS disallowed status = %d, want 403", recBad.Code)
	}
	if got := recBad.Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Fatalf("disallowed OPTIONS echoed ACAO = %q", got)
	}

	// POST with missing origin or disallowed origin
	jpg := encodeTestJPEG(t, makeTestImage(32, 32), 80)
	for _, origin := range []string{"", "https://evil.example", "https://odysa.github.io.evil.com"} {
		req := httptest.NewRequest(http.MethodPost, bugShotUploadPath, bytes.NewReader(jpg))
		if origin != "" {
			req.Header.Set("Origin", origin)
		}
		req.Header.Set("Content-Type", "image/jpeg")
		r := httptest.NewRecorder()
		handler.ServeHTTP(r, req)
		if r.Code != http.StatusForbidden {
			t.Fatalf("POST origin=%q status = %d, want 403", origin, r.Code)
		}
		if got := r.Header().Get("Access-Control-Allow-Origin"); got != "" {
			t.Fatalf("disallowed POST echoed ACAO = %q", got)
		}
	}
}

func TestBugShotValidationDecodeBombAndBodyLimit(t *testing.T) {
	_, handler := newTestBugWorld(t, bugShotConfig{
		MemoryOnly:      true,
		PerIPShortLimit: 50,
		PerIPDayLimit:   50,
		GlobalLimit:     100,
	}, "https://odysa.github.io")

	post := func(ct string, body []byte) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, bugShotUploadPath, bytes.NewReader(body))
		req.Header.Set("Origin", "https://odysa.github.io")
		if ct != "" {
			req.Header.Set("Content-Type", ct)
		}
		req.RemoteAddr = "198.51.100.20:1000"
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		return rec
	}

	// Unsupported media types
	for _, ct := range []string{"", "text/html", "image/svg+xml", "application/octet-stream", "multipart/form-data"} {
		if rec := post(ct, []byte("hello")); rec.Code != http.StatusUnsupportedMediaType {
			t.Fatalf("Content-Type %q status = %d, want 415", ct, rec.Code)
		}
	}

	// Empty body & corrupt payloads
	if rec := post("image/jpeg", nil); rec.Code != http.StatusBadRequest {
		t.Fatalf("empty body status = %d, want 400", rec.Code)
	}
	if rec := post("image/jpeg", []byte("not an image at all")); rec.Code != http.StatusBadRequest {
		t.Fatalf("corrupt body status = %d, want 400", rec.Code)
	}

	// Oversized body (> 2 MiB) -> 413
	huge := bytes.Repeat([]byte("A"), bugShotMaxUploadBytes+1)
	if rec := post("image/jpeg", huge); rec.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("oversized body status = %d, want 413", rec.Code)
	}

	// Decode-bomb headers rejected by DecodeConfig BEFORE pixel allocation!
	bombs := [][2]uint32{
		{2561, 16},     // width > 2560
		{16, 2561},     // height > 2560
		{2200, 2000},   // 4,400,000 pixels > 4,000,000 cap
		{65535, 65535}, // 4.29 billion pixel decompression bomb
	}
	for _, dims := range bombs {
		rec := post("image/png", makeMinimalPNGHeader(dims[0], dims[1]))
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("bomb %dx%d status = %d, want 400", dims[0], dims[1], rec.Code)
		}
	}
}

func TestBugShotConcurrencySemaphore(t *testing.T) {
	w, handler := newTestBugWorld(t, bugShotConfig{
		MemoryOnly:    true,
		MaxConcurrent: 2,
	}, "https://odysa.github.io")

	// Saturate all decode slots.
	w.bugShots.sem <- struct{}{}
	w.bugShots.sem <- struct{}{}

	jpg := encodeTestJPEG(t, makeTestImage(32, 32), 80)
	req := httptest.NewRequest(http.MethodPost, bugShotUploadPath, bytes.NewReader(jpg))
	req.Header.Set("Origin", "https://odysa.github.io")
	req.Header.Set("Content-Type", "image/jpeg")
	req.RemoteAddr = "198.51.100.30:1000"
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("saturated semaphore status = %d, want 503", rec.Code)
	}
	if rec.Header().Get("Retry-After") == "" {
		t.Fatal("missing Retry-After on 503")
	}

	// Release one slot -> next request succeeds immediately.
	<-w.bugShots.sem
	req2 := httptest.NewRequest(http.MethodPost, bugShotUploadPath, bytes.NewReader(jpg))
	req2.Header.Set("Origin", "https://odysa.github.io")
	req2.Header.Set("Content-Type", "image/jpeg")
	req2.RemoteAddr = "198.51.100.31:1000"
	rec2 := httptest.NewRecorder()
	handler.ServeHTTP(rec2, req2)
	<-w.bugShots.sem

	if rec2.Code != http.StatusOK {
		t.Fatalf("after releasing slot status = %d, want 200", rec2.Code)
	}
}

func TestBugShotTwoTierRateLimitsAndXFFSpoofing(t *testing.T) {
	var mu sync.Mutex
	curTime := time.Date(2026, 12, 31, 12, 0, 0, 0, time.UTC)
	now := func() time.Time {
		mu.Lock()
		defer mu.Unlock()
		return curTime
	}
	advance := func(d time.Duration) {
		mu.Lock()
		curTime = curTime.Add(d)
		mu.Unlock()
	}

	_, handler := newTestBugWorld(t, bugShotConfig{
		MemoryOnly: true,
		TrustProxy: false,
		Now:        now,
	}, "https://odysa.github.io")

	jpg := encodeTestJPEG(t, makeTestImage(32, 32), 80)
	upload := func(remoteAddr, xff string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, bugShotUploadPath, bytes.NewReader(jpg))
		req.Header.Set("Origin", "https://odysa.github.io")
		req.Header.Set("Content-Type", "image/jpeg")
		req.RemoteAddr = remoteAddr
		if xff != "" {
			req.Header.Set("X-Forwarded-For", xff)
		}
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		return rec
	}

	// 1. Per-IP short window (5 / 10 min) + XFF spoofing blocked when TrustProxy=false.
	for i := 0; i < 5; i++ {
		rec := upload("203.0.113.5:5000", fmt.Sprintf("10.0.0.%d", i+1))
		if rec.Code != http.StatusOK {
			t.Fatalf("upload %d status = %d, want 200", i+1, rec.Code)
		}
	}
	rec6 := upload("203.0.113.5:5001", "10.0.0.99")
	if rec6.Code != http.StatusTooManyRequests {
		t.Fatalf("6th upload with spoofed XFF status = %d, want 429", rec6.Code)
	}
	if rec6.Header().Get("Retry-After") == "" {
		t.Fatal("missing Retry-After on 429")
	}

	// 2. Per-IP daily window (20 / 24h): advance across 3 more 11-min windows -> 20 total ok, 21st blocked.
	for batch := 0; batch < 3; batch++ {
		advance(11 * time.Minute)
		for i := 0; i < 5; i++ {
			if rec := upload("203.0.113.5:5002", ""); rec.Code != http.StatusOK {
				t.Fatalf("batch %d upload %d status = %d, want 200", batch, i, rec.Code)
			}
		}
	}
	advance(11 * time.Minute)
	if rec := upload("203.0.113.5:5003", ""); rec.Code != http.StatusTooManyRequests {
		t.Fatalf("21st upload in 24h status = %d, want 429", rec.Code)
	}

	// Advancing past 24h resets the daily window.
	advance(24 * time.Hour)
	if rec := upload("203.0.113.5:5004", ""); rec.Code != http.StatusOK {
		t.Fatalf("after 24h status = %d, want 200", rec.Code)
	}
}

func TestBugShotTrustProxyXFFRightMostAndGlobalLimitAndBoundedIPMap(t *testing.T) {
	curTime := time.Date(2026, 12, 31, 12, 0, 0, 0, time.UTC)
	w, handler := newTestBugWorld(t, bugShotConfig{
		MemoryOnly:    true,
		TrustProxy:    true,
		GlobalLimit:   10,
		GlobalWindow:  time.Hour,
		MaxTrackedIPs: 4,
		Now:           func() time.Time { return curTime },
	}, "https://odysa.github.io")

	jpg := encodeTestJPEG(t, makeTestImage(32, 32), 80)
	upload := func(xff string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, bugShotUploadPath, bytes.NewReader(jpg))
		req.Header.Set("Origin", "https://odysa.github.io")
		req.Header.Set("Content-Type", "image/jpeg")
		req.Header.Set("X-Forwarded-For", xff)
		req.RemoteAddr = "127.0.0.1:8080"
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		return rec
	}

	// Spoofing leading XFF entries still attributes to right-most real IP 198.51.100.77.
	for i := 0; i < 5; i++ {
		rec := upload(fmt.Sprintf("1.2.3.%d, 198.51.100.77", i))
		if rec.Code != http.StatusOK {
			t.Fatalf("upload %d status = %d, want 200", i+1, rec.Code)
		}
	}
	if rec := upload("9.9.9.9, 198.51.100.77"); rec.Code != http.StatusTooManyRequests {
		t.Fatalf("spoofed leading XFF bypassed IP limit: status = %d", rec.Code)
	}

	// Remaining 5 slots of global limit (10 total) from distinct IPs succeed, keeping byIP bounded <= 4!
	for i := 0; i < 5; i++ {
		curTime = curTime.Add(time.Second)
		rec := upload(fmt.Sprintf("198.51.101.%d", i+1))
		if rec.Code != http.StatusOK {
			t.Fatalf("distinct IP %d status = %d, want 200", i+1, rec.Code)
		}
		w.bugShots.limiter.mu.Lock()
		mapSize := len(w.bugShots.limiter.byIP)
		w.bugShots.limiter.mu.Unlock()
		if mapSize > 4 {
			t.Fatalf("byIP grew to %d > MaxTrackedIPs=4", mapSize)
		}
	}

	// 11th total upload in 1 hour from a brand new IP hits the global limit!
	if rec := upload("198.51.102.99"); rec.Code != http.StatusTooManyRequests {
		t.Fatalf("global limit not enforced: status = %d, want 429", rec.Code)
	}

	// Advancing > 1 hour clears global window.
	curTime = curTime.Add(61 * time.Minute)
	if rec := upload("198.51.102.99"); rec.Code != http.StatusOK {
		t.Fatalf("after global window reset status = %d, want 200", rec.Code)
	}
}

func TestBugShotPathTraversalAndInvalidIDs(t *testing.T) {
	dir := t.TempDir()
	// Place a sensitive decoy file in dir to prove it can never be served.
	_ = os.WriteFile(filepath.Join(dir, "secret.txt"), []byte("top-secret"), 0o600)
	w, handler := newTestBugWorld(t, bugShotConfig{Dir: dir}, "https://odysa.github.io")

	badPaths := []string{
		"/bug-shots/",
		"/bug-shots/secret.txt",
		"/bug-shots/../secret.txt",
		"/bug-shots/..%2fsecret.txt",
		"/bug-shots/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA.jpg", // uppercase hex rejected
		"/bug-shots/0123456789abcdef0123456789abcde.jpg",  // 31 chars
		"/bug-shots/0123456789abcdef0123456789abcdef.png", // wrong ext
		"/bug-shots/0123456789abcdef/0123456789abcdef.jpg",
		"/bug-shots/0123456789abcdef0123456789abcdef.jpg/extra",
		"/bug-shots/ffffffffffffffffffffffffffffffff.jpg", // valid format, nonexistent
	}
	for _, p := range badPaths {
		// Direct handler check: must strictly return 404 + nosniff.
		directRec := httptest.NewRecorder()
		w.bugShots.handleGet(directRec, httptest.NewRequest(http.MethodGet, p, nil))
		if directRec.Code != http.StatusNotFound {
			t.Fatalf("direct handleGet %q status = %d, want 404", p, directRec.Code)
		}
		if directRec.Header().Get("X-Content-Type-Options") != "nosniff" {
			t.Fatalf("direct handleGet %q missing nosniff header", p)
		}
		if bytes.Contains(directRec.Body.Bytes(), []byte("top-secret")) {
			t.Fatalf("direct handleGet %q leaked secret", p)
		}

		// Full mux check: never serves secret (404, or 307 canonicalizing .. to a 404 path).
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, p, nil))
		if rec.Code == http.StatusTemporaryRedirect {
			loc := rec.Header().Get("Location")
			rec2 := httptest.NewRecorder()
			handler.ServeHTTP(rec2, httptest.NewRequest(http.MethodGet, loc, nil))
			if rec2.Code != http.StatusNotFound {
				t.Fatalf("mux %q -> %q status = %d, want 404", p, loc, rec2.Code)
			}
		} else if rec.Code != http.StatusNotFound {
			t.Fatalf("mux GET %q status = %d, want 404", p, rec.Code)
		}
		if bytes.Contains(rec.Body.Bytes(), []byte("top-secret")) {
			t.Fatalf("mux GET %q leaked secret", p)
		}
	}
}

func TestBugShotTTLExpiryDiskCapFileCapAndReload(t *testing.T) {
	dir := t.TempDir()
	curTime := time.Date(2026, 12, 31, 12, 0, 0, 0, time.UTC)
	now := func() time.Time { return curTime }

	// 1. File count cap (MaxFiles = 3) with oldest-first eviction.
	store, err := newBugShotStore(bugShotConfig{
		Dir:      dir,
		TTL:      30 * 24 * time.Hour,
		MaxBytes: 10 << 20,
		MaxFiles: 3,
		Now:      now,
	})
	if err != nil {
		t.Fatal(err)
	}
	var ids []string
	for i := 0; i < 4; i++ {
		curTime = curTime.Add(time.Minute)
		id, err := store.save([]byte(fmt.Sprintf("jpeg-data-%d", i)))
		if err != nil {
			t.Fatal(err)
		}
		ids = append(ids, id)
	}
	if _, ok := store.get(ids[0]); ok {
		t.Fatal("oldest file should have been evicted by MaxFiles=3")
	}
	if _, err := os.Stat(filepath.Join(dir, ids[0]+".jpg")); !os.IsNotExist(err) {
		t.Fatal("evicted file still exists on disk")
	}
	for _, id := range ids[1:] {
		if _, ok := store.get(id); !ok {
			t.Fatalf("newer file %s missing after eviction", id)
		}
	}

	// 2. Restart reload picks up existing disk files & removes stale .tmp-* files.
	_ = os.WriteFile(filepath.Join(dir, ".tmp-leftover.jpg"), []byte("junk"), 0o600)
	reloaded, err := newBugShotStore(bugShotConfig{
		Dir:      dir,
		TTL:      30 * 24 * time.Hour,
		MaxBytes: 10 << 20,
		MaxFiles: 3,
		Now:      now,
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(dir, ".tmp-leftover.jpg")); !os.IsNotExist(err) {
		t.Fatal("stale .tmp file was not cleaned on startup")
	}
	if _, ok := reloaded.get(ids[3]); !ok {
		t.Fatal("reloaded store did not serve persisted screenshot")
	}

	// 3. Byte cap eviction (MaxBytes = 250 bytes, each payload 100 bytes -> max 2 kept).
	dir2 := t.TempDir()
	byteStore, err := newBugShotStore(bugShotConfig{
		Dir:      dir2,
		TTL:      30 * 24 * time.Hour,
		MaxBytes: 250,
		MaxFiles: 100,
		Now:      now,
	})
	if err != nil {
		t.Fatal(err)
	}
	p100 := bytes.Repeat([]byte("x"), 100)
	curTime = curTime.Add(time.Minute)
	b1, _ := byteStore.save(p100)
	curTime = curTime.Add(time.Minute)
	b2, _ := byteStore.save(p100)
	curTime = curTime.Add(time.Minute)
	b3, _ := byteStore.save(p100)

	if _, ok := byteStore.get(b1); ok {
		t.Fatal("oldest file should be evicted by MaxBytes=250")
	}
	if _, ok := byteStore.get(b2); !ok {
		t.Fatal("b2 should still exist")
	}
	if _, ok := byteStore.get(b3); !ok {
		t.Fatal("b3 should still exist")
	}

	// 4. TTL expiry removes expired files lazily on get and proactively via pruneExpired.
	curTime = curTime.Add(31 * 24 * time.Hour)
	if _, ok := byteStore.get(b2); ok {
		t.Fatal("expired file b2 was still served")
	}
	byteStore.pruneExpired()
	if _, err := os.Stat(filepath.Join(dir2, b3+".jpg")); !os.IsNotExist(err) {
		t.Fatal("pruneExpired did not delete expired file b3 from disk")
	}
}

func TestBugShotPublicURLDerivation(t *testing.T) {
	jpg := encodeTestJPEG(t, makeTestImage(24, 24), 80)

	// Without TrustProxy: ignores spoofed X-Forwarded-Proto.
	_, hNoTrust := newTestBugWorld(t, bugShotConfig{MemoryOnly: true, TrustProxy: false}, "https://odysa.github.io")
	req := httptest.NewRequest(http.MethodPost, "http://world.local:3000"+bugShotUploadPath, bytes.NewReader(jpg))
	req.Header.Set("Origin", "https://odysa.github.io")
	req.Header.Set("Content-Type", "image/jpeg")
	req.Header.Set("X-Forwarded-Proto", "https")
	rec := httptest.NewRecorder()
	hNoTrust.ServeHTTP(rec, req)
	var r1 struct{ URL string }
	_ = json.Unmarshal(rec.Body.Bytes(), &r1)
	if !strings.HasPrefix(r1.URL, "http://world.local:3000/bug-shots/") {
		t.Fatalf("TrustProxy=false url = %q, want http://", r1.URL)
	}

	// With TrustProxy: honors X-Forwarded-Proto: https.
	_, hTrust := newTestBugWorld(t, bugShotConfig{MemoryOnly: true, TrustProxy: true}, "https://odysa.github.io")
	req2 := httptest.NewRequest(http.MethodPost, "http://world.example"+bugShotUploadPath, bytes.NewReader(jpg))
	req2.Header.Set("Origin", "https://odysa.github.io")
	req2.Header.Set("Content-Type", "image/jpeg")
	req2.Header.Set("X-Forwarded-Proto", "https")
	rec2 := httptest.NewRecorder()
	hTrust.ServeHTTP(rec2, req2)
	var r2 struct{ URL string }
	_ = json.Unmarshal(rec2.Body.Bytes(), &r2)
	if !strings.HasPrefix(r2.URL, "https://world.example/bug-shots/") {
		t.Fatalf("TrustProxy=true url = %q, want https://", r2.URL)
	}
}
