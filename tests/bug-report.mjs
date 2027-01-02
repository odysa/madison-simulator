// CPU-only unit tests for the HUD bug-report diagnostics, URL sanitization,
// markdown formatting and GitHub issue URL length clamping.
import assert from 'node:assert/strict';
import {
  BUG_SHOT_COMPRESSION_STEPS,
  BUG_SHOT_MAX_UPLOAD_BYTES,
  MAX_ISSUE_URL_LENGTH,
  PUBLIC_BASE_URL,
  REPO_ISSUES_URL,
  bugScreenshotEndpoint,
  buildIssueUrl,
  buildReproduceUrl,
  collectDiagnostics,
  diagnosticsPreviewLines,
  encodeBugScreenshotJpeg,
  formatBugReport,
  isSafeScreenshotUrl,
  nearestPlaceId,
  qualityLabel,
  readWebGLRenderer,
  sanitizeUrl,
  screenshotFilename,
  uploadBugScreenshot
} from '../src/bug-report.js';

// 1. URL sanitization strips room hashes, sensitive params and local file paths.
assert.equal(
  sanitizeUrl('https://odysa.github.io/madverse/?start=terrace&mode=bike&refreshCampus=123&token=secret#room=23456789ABCDEFGH'),
  'https://odysa.github.io/madverse/?start=terrace&mode=bike'
);
assert.equal(
  sanitizeUrl('https://example.com/app/?room=SECRET&invite=xyz&key=k&auth=a&code=c&season=winter#room=SECRET'),
  'https://example.com/app/?season=winter'
);
assert.equal(sanitizeUrl('file:///Users/alice/Downloads/Madverse.html#room=23456789ABCDEFGH'), 'file:// (offline build)');
assert.equal(sanitizeUrl(''), '');
assert.equal(sanitizeUrl('not a url'), '');

// 2. Reproduce URL preserves public location/mode/climate/graphics params and strips hashes.
const reproOutdoors = buildReproduceUrl({
  location: {nearest: 'terrace', mode: 'moto', bike: 'vfour', inside: null},
  settings: {season: 'winter', weather: 'snow', time: 'sunset', quality: '2', rays: 'on', summerPiers: false}
}, 'https://odysa.github.io/madverse/?start=bascom#room=23456789ABCDEFGH');
const reproUrl = new URL(reproOutdoors);
assert.equal(reproUrl.origin + reproUrl.pathname, 'https://odysa.github.io/madverse/');
assert.equal(reproUrl.hash, '');
assert.equal(reproUrl.searchParams.get('start'), 'terrace');
assert.equal(reproUrl.searchParams.get('mode'), 'moto');
assert.equal(reproUrl.searchParams.get('bike'), 'vfour');
assert.equal(reproUrl.searchParams.get('season'), 'winter');
assert.equal(reproUrl.searchParams.get('weather'), 'snow');
assert.equal(reproUrl.searchParams.get('light'), 'sunset');
assert.equal(reproUrl.searchParams.get('quality'), 'high');
assert.equal(reproUrl.searchParams.get('rt'), 'on');
assert.equal(reproUrl.searchParams.get('piers'), 'fall');

// Offline file:// falls back to public GitHub Pages base; non-public modes (drone/bus/car) omit mode param.
const reproOffline = new URL(buildReproduceUrl({
  location: {nearest: 'bascom', mode: 'drone', inside: 'union'},
  settings: {season: 'auto', weather: 'auto', time: 'auto', quality: 'auto', rays: 'auto', summerPiers: true}
}, 'file:///tmp/Madverse.html#room=23456789ABCDEFGH'));
assert.equal(reproOffline.origin + reproOffline.pathname, PUBLIC_BASE_URL);
assert.equal(reproOffline.searchParams.get('start'), 'bascom');
assert.equal(reproOffline.searchParams.get('inside'), 'union');
assert.equal(reproOffline.searchParams.get('mode'), null);
assert.equal(reproOffline.searchParams.get('season'), null);
assert.equal(reproOffline.searchParams.get('piers'), null);

// 3. Nearest landmark, quality labels and filename generation.
assert.equal(nearestPlaceId(41.2, 30.8), 'terrace');
assert.equal(nearestPlaceId(45.2, 2.5), 'steps');
assert.equal(qualityLabel('auto', 1), 'Auto (Balanced)');
assert.equal(qualityLabel('2', 2), 'High');
assert.equal(qualityLabel('0', 0), 'Performance');
assert.equal(
  screenshotFilename('Memorial Union Terrace!', new Date('2026-12-31T09:21:40Z')),
  'madverse-bug-memorial-union-terrace-20261231-092140.png'
);

// 4. WebGL renderer extraction (unmasked, standard fallback, missing).
assert.equal(readWebGLRenderer({
  renderer: {
    getContext: () => ({
      RENDERER: 0x1f01,
      getExtension: name => name === 'WEBGL_debug_renderer_info' ? {UNMASKED_RENDERER_WEBGL: 0x9246} : null,
      getParameter: p => p === 0x9246 ? 'ANGLE (Apple, Apple M3 Pro, OpenGL 4.1)' : 'WebKit WebGL'
    })
  }
}), 'ANGLE (Apple, Apple M3 Pro, OpenGL 4.1)');
assert.equal(readWebGLRenderer({
  renderer: {
    getContext: () => ({
      RENDERER: 0x1f01,
      getExtension: () => null,
      getParameter: p => p === 0x1f01 ? 'WebKit WebGL' : ''
    })
  }
}), 'WebKit WebGL');
assert.equal(readWebGLRenderer(null), 'Unavailable');

// 5. collectDiagnostics collects exact location, mode, view, climate, graphics and device fields.
const mockGame = {
  character: 'm16',
  q: 1,
  camera: {position: {y: 2.34}},
  interior: {id: 'union'},
  rays: {active: true, failed: false},
  player: {eye: 1.65, sail: {viewYaw: 120}, driving: {viewYaw: 90}, ride: {viewYaw: 45}},
  drone: {x: 10.44, y: 42.68, z: -20.12, yaw: -15.2, pitch: -24.7},
  bus: {riding: false},
  renderer: {
    getContext: () => ({
      RENDERER: 0x1f01,
      getExtension: () => ({UNMASKED_RENDERER_WEBGL: 0x9246}),
      getParameter: () => 'Apple M3 Pro'
    })
  }
};
const diag = collectDiagnostics({
  game: mockGame,
  state: {x: 49.24, z: 6.66, yaw: -30.04, pitch: -11.96, mode: 'walk', foot: 0.7},
  settings: {season: 'auto', weather: 'auto', time: 'auto', quality: 'auto', rays: 'auto', summerPiers: true, reduce: false},
  area: 'Der Rathskeller',
  climate: {read: () => ({season: 'fall', weather: 'clear', time: 'afternoon'})},
  flying: false,
  seenFromBehind: true,
  loc: {href: 'https://odysa.github.io/madverse/?start=terrace#room=23456789ABCDEFGH'},
  win: {innerWidth: 1440, innerHeight: 900, devicePixelRatio: 2, matchMedia: () => ({matches: false})},
  nav: {userAgent: 'Mozilla/5.0 TestBrowser/1.0'}
});
assert.equal(diag.build.url, 'https://odysa.github.io/madverse/?start=terrace');
assert.ok(!diag.build.url.includes('23456789ABCDEFGH'));
assert.equal(diag.location.area, 'Der Rathskeller');
assert.equal(diag.location.x, 49.2);
assert.equal(diag.location.y, 2.3);
assert.equal(diag.location.z, 6.7);
assert.equal(diag.location.yaw, 330);
assert.equal(diag.location.pitch, -12);
assert.equal(diag.location.inside, 'union');
assert.equal(diag.location.mode, 'walk');
assert.equal(diag.location.view, 'Third-person');
assert.equal(diag.settings.character, 'm16');
assert.equal(diag.settings.seasonEffective, 'fall');
assert.equal(diag.settings.qualityLabel, 'Auto (Balanced)');
assert.equal(diag.settings.raysStatus, 'active');
assert.equal(diag.device.viewport, '1440×900 @ 2x');
assert.equal(diag.device.input, 'Mouse / keyboard');
assert.equal(diag.device.renderer, 'Apple M3 Pro');

// Drone mode & bus mode detection
const droneDiag = collectDiagnostics({
  game: mockGame,
  state: {x: 0, z: 0, yaw: 0, pitch: 0, mode: 'walk'},
  settings: {season: 'summer', weather: 'clear', time: 'noon', quality: '2', rays: 'off', summerPiers: false, reduce: true},
  area: 'Lake Mendota',
  flying: true,
  loc: {href: 'https://odysa.github.io/madverse/'},
  win: {innerWidth: 390, innerHeight: 844, devicePixelRatio: 3, matchMedia: () => ({matches: true})},
  nav: {userAgent: 'MobileSafari'}
});
assert.equal(droneDiag.location.mode, 'drone');
assert.equal(droneDiag.location.view, 'Drone camera');
assert.equal(droneDiag.location.x, 10.4);
assert.equal(droneDiag.location.y, 42.7);
assert.equal(droneDiag.location.z, -20.1);
assert.equal(droneDiag.location.yaw, 344.8);
assert.equal(droneDiag.device.input, 'Touch (coarse pointer)');

const busDiag = collectDiagnostics({
  game: {...mockGame, interior: null, bus: {riding: true}},
  state: {x: -200, z: 300, yaw: 90, pitch: 0, mode: 'walk'},
  settings: {},
  area: 'University Avenue'
});
assert.equal(busDiag.location.mode, 'bus');

// 6. Markdown formatting & preview lines
const md = formatBugReport(diag, {description: 'Chairs flicker near the stairs.', screenshotReady: true, mac: true});
assert.match(md, /## What went wrong\nChairs flicker near the stairs\./);
assert.match(md, /Cmd\+V/);
assert.match(md, /Der Rathskeller/);
assert.match(md, /x=49\.2, y=2\.3, z=6\.7/);
assert.match(md, /yaw `330\.0°`, pitch `-12\.0°`/);
assert.match(md, /Indoors: `union`/);
assert.match(md, /`walk` · Third-person/);
assert.match(md, /season=`auto \(fall\)`/);
assert.match(md, /quality=`Auto \(Balanced\)`/);
assert.match(md, /rays=`auto \(active\)`/);
assert.match(md, /1440×900 @ 2x/);
assert.match(md, /\*\*WebGL 2:\*\* Apple M3 Pro/);
assert.ok(!md.includes('23456789ABCDEFGH'));

const mdNoShot = formatBugReport(droneDiag, {description: '', screenshotReady: false, mac: false});
assert.match(mdNoShot, /_Describe what you saw and what you expected\._/);
assert.match(mdNoShot, /_Screenshot was unavailable\._/);
assert.match(mdNoShot, /reduceMotion=`on`/);

const previewRows = diagnosticsPreviewLines(diag);
assert.ok(previewRows.some(([k, v]) => k === 'Avatar ID' && v === 'm16'));
const unknownAvatar = collectDiagnostics({settings: {character: 'private name'}});
assert.ok(!formatBugReport(unknownAvatar).includes('private name'));
assert.ok(!diagnosticsPreviewLines(unknownAvatar).some(([k]) => k === 'Avatar ID'));
assert.ok(previewRows.some(([k, v]) => k === 'WebGL 2' && v === 'Apple M3 Pro'));
assert.ok(previewRows.some(([k, v]) => k === 'Reproduce' && v.includes('inside=union')));

const gpuDiag = collectDiagnostics({
  game: {...mockGame, native: {adapter: {description: 'Test GPU'}}},
  state: {}, settings: {}
});
assert.ok(diagnosticsPreviewLines(gpuDiag).some(([k, v]) => k === 'WebGPU' && v === 'Test GPU'));
assert.match(formatBugReport(gpuDiag), /\*\*WebGPU:\*\* Test GPU/);

// 7. Issue URL generation & strict length clamping (including multi-byte emoji)
const issueHref = buildIssueUrl(diag, {
  title: 'Flickering stairs in Rathskeller',
  description: 'Saw flicker when turning left.',
  screenshotReady: true,
  mac: true
});
const parsedIssue = new URL(issueHref);
assert.equal(parsedIssue.origin + parsedIssue.pathname, REPO_ISSUES_URL);
assert.equal(parsedIssue.searchParams.get('labels'), 'bug');
assert.equal(parsedIssue.searchParams.get('title'), 'Flickering stairs in Rathskeller');
assert.match(parsedIssue.searchParams.get('body'), /Saw flicker when turning left\./);
assert.match(parsedIssue.searchParams.get('body'), /Avatar ID:\*\* `m16`/);
assert.ok(!issueHref.includes('23456789ABCDEFGH'));
assert.ok(issueHref.length <= MAX_ISSUE_URL_LENGTH);

// Default title fallback
const defaultIssue = new URL(buildIssueUrl(diag));
assert.equal(defaultIssue.searchParams.get('title'), 'Bug near Der Rathskeller');

// Oversized description with emoji must clamp cleanly under MAX_ISSUE_URL_LENGTH without broken surrogates.
const longHref = buildIssueUrl(diag, {
  title: 'Huge report',
  description: '🌊🐛 '.repeat(3000),
  screenshotReady: true,
  mac: false
});
assert.ok(longHref.length <= MAX_ISSUE_URL_LENGTH, `Expected <= ${MAX_ISSUE_URL_LENGTH}, got ${longHref.length}`);
const longBody = new URL(longHref).searchParams.get('body');
assert.match(longBody, /trimmed for URL length/);
assert.match(longBody, /Apple M3 Pro/);
assert.ok(!/[\uD800-\uDFFF]/.test(longBody.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')), 'Broken surrogate pair');

// Extreme tight cap also clamps body safely without crashing.
const tightHref = buildIssueUrl(diag, {title: 'Tight', description: 'abc', maxLength: 450});
assert.ok(tightHref.length <= 450, `Expected <= 450, got ${tightHref.length}`);
assert.match(new URL(tightHref).searchParams.get('body'), /truncated/);

// 8. Bug screenshot endpoint derivation (wss/https/ws/http/offline/mixed-content).
assert.equal(
  bugScreenshotEndpoint({protocol: 'https:'}, 'wss://world.madverse.example/api/world/v1?roster=1'),
  'https://world.madverse.example/bug-screenshot'
);
assert.equal(
  bugScreenshotEndpoint({protocol: 'https:'}, 'https://world.madverse.example/'),
  'https://world.madverse.example/bug-screenshot'
);
assert.equal(
  bugScreenshotEndpoint({protocol: 'http:'}, 'ws://127.0.0.1:17601/api/world/v1'),
  'http://127.0.0.1:17601/bug-screenshot'
);
assert.equal(
  bugScreenshotEndpoint({protocol: 'https:'}, 'http://127.0.0.1:17601'),
  null,
  'Must block http upload endpoint from https page'
);
assert.equal(
  bugScreenshotEndpoint({protocol: 'file:'}, 'https://world.madverse.example'),
  null,
  'Offline file:// builds must skip upload'
);
assert.equal(bugScreenshotEndpoint({protocol: 'https:'}, ''), null);
assert.equal(bugScreenshotEndpoint({protocol: 'https:'}, 'not a url'), null);

// 9. Safe screenshot URL validation & embedded markdown formatting.
const validShotUrl = 'https://world.madverse.example/bug-shots/0123456789abcdef0123456789abcdef.jpg';
assert.equal(isSafeScreenshotUrl(validShotUrl, 'https://world.madverse.example/bug-screenshot'), true);
assert.equal(isSafeScreenshotUrl('http://127.0.0.1:17601/bug-shots/0123456789abcdef0123456789abcdef.jpg', 'http://127.0.0.1:17601/bug-screenshot'), true);
assert.equal(isSafeScreenshotUrl('http://world.madverse.example/bug-shots/0123456789abcdef0123456789abcdef.jpg', 'https://world.madverse.example/bug-screenshot'), false);
assert.equal(isSafeScreenshotUrl('https://world.madverse.example/bug-shots/0123456789abcdef0123456789abcdef.jpg)![x](https://evil.test'), false);
assert.equal(isSafeScreenshotUrl('https://world.madverse.example/bug-shots/UPPERCASE00000000000000000000000.jpg'), false);
assert.equal(isSafeScreenshotUrl('javascript:alert(1)'), false);

const mdUploaded = formatBugReport(diag, {
  description: 'Shadow seam near terrace.',
  screenshotReady: true,
  screenshotUrl: validShotUrl,
  mac: true
});
assert.match(mdUploaded, /## Screenshot\n!\[Bug screenshot\]\(https:\/\/world\.madverse\.example\/bug-shots\/0123456789abcdef0123456789abcdef\.jpg\)/);
assert.ok(!mdUploaded.includes('Cmd+V'), 'Uploaded markdown should not include manual paste comment');

// Unsafe screenshotUrl falls back cleanly to manual paste comment.
const mdUnsafeUrl = formatBugReport(diag, {
  description: 'Test',
  screenshotReady: true,
  screenshotUrl: 'https://evil.example/not-a-shot.png',
  mac: false
});
assert.match(mdUnsafeUrl, /Ctrl\+V/);
assert.ok(!mdUnsafeUrl.includes('evil.example'));

// Trimming a long description preserves the embedded screenshot URL.
const longUploadedHref = buildIssueUrl(diag, {
  title: 'Long report with upload',
  description: 'Long text '.repeat(1200),
  screenshotReady: true,
  screenshotUrl: validShotUrl
});
assert.ok(longUploadedHref.length <= MAX_ISSUE_URL_LENGTH);
assert.match(new URL(longUploadedHref).searchParams.get('body'), /!\[Bug screenshot\]\(https:\/\/world\.madverse\.example\/bug-shots\/0123456789abcdef0123456789abcdef\.jpg\)/);

// 10. Adaptive JPEG compression ladder steps down oversized 4K Retina captures under 1.5 MiB.
assert.equal(BUG_SHOT_MAX_UPLOAD_BYTES, Math.floor(1.5 * 1024 * 1024));
assert.equal(BUG_SHOT_COMPRESSION_STEPS[0].maxDim, 1920);
const attempts = [];
const mockCanvasFactory = () => {
  const c = {
    width: 0,
    height: 0,
    getContext: () => ({
      fillStyle: '',
      fillRect() {},
      drawImage() {}
    }),
    toBlob(cb, type, quality) {
      assert.equal(type, 'image/jpeg');
      attempts.push({width: c.width, height: c.height, quality});
      // Simulate extreme-entropy 4K frame exceeding 1.5 MiB until 1280@0.60.
      const simulatedSize = c.width > 1280 ? BUG_SHOT_MAX_UPLOAD_BYTES + 200_000 : 820_000;
      cb({size: simulatedSize, type: 'image/jpeg'});
    }
  };
  return c;
};
const compressed = await encodeBugScreenshotJpeg(
  {width: 3840, height: 2160},
  {createCanvas: mockCanvasFactory}
);
assert.ok(compressed, 'Expected compression ladder to succeed');
assert.equal(compressed.width, 1280);
assert.equal(compressed.height, 720);
assert.equal(compressed.quality, 0.60);
assert.ok(compressed.blob.size <= BUG_SHOT_MAX_UPLOAD_BYTES);
assert.deepEqual(
  attempts.map(a => `${a.width}x${a.height}@${a.quality}`),
  ['1920x1080@0.85', '1920x1080@0.72', '1440x810@0.7', '1280x720@0.6']
);

// When every step still exceeds maxBytes, encodeBugScreenshotJpeg returns null rather than an oversized blob.
const neverFits = await encodeBugScreenshotJpeg(
  {width: 1920, height: 1080},
  {
    maxBytes: 100,
    createCanvas: () => ({
      width: 0, height: 0,
      getContext: () => ({fillStyle: '', fillRect() {}, drawImage() {}}),
      toBlob(cb) { cb({size: 500, type: 'image/jpeg'}); }
    })
  }
);
assert.equal(neverFits, null);

// 11. uploadBugScreenshot success, 404 fallback, 429 rate limit, timeout, bad payload and >2 MiB guard.
let capturedReq = null;
const okRes = await uploadBugScreenshot(
  {size: 4096, type: 'image/jpeg'},
  'https://world.madverse.example/bug-screenshot',
  {
    fetchImpl: async (url, opts) => {
      capturedReq = {url, opts};
      return {
        ok: true,
        status: 200,
        json: async () => ({id: '0123456789abcdef0123456789abcdef', url: validShotUrl})
      };
    }
  }
);
assert.deepEqual(okRes, {ok: true, id: '0123456789abcdef0123456789abcdef', url: validShotUrl});
assert.equal(capturedReq.opts.method, 'POST');
assert.equal(capturedReq.opts.headers['Content-Type'], 'image/jpeg');
assert.equal(capturedReq.opts.credentials, 'omit');
assert.equal(capturedReq.opts.referrerPolicy, 'no-referrer');

const notFoundRes = await uploadBugScreenshot(
  {size: 1024, type: 'image/jpeg'},
  'https://world.madverse.example/bug-screenshot',
  {fetchImpl: async () => ({ok: false, status: 404})}
);
assert.deepEqual(notFoundRes, {ok: false, status: 404, reason: 'unsupported'});

const rateLimitRes = await uploadBugScreenshot(
  {size: 1024, type: 'image/jpeg'},
  'https://world.madverse.example/bug-screenshot',
  {fetchImpl: async () => ({ok: false, status: 429})}
);
assert.deepEqual(rateLimitRes, {ok: false, status: 429, reason: 'rate_limit'});

const badUrlRes = await uploadBugScreenshot(
  {size: 1024, type: 'image/jpeg'},
  'https://world.madverse.example/bug-screenshot',
  {fetchImpl: async () => ({ok: true, status: 200, json: async () => ({id: 'x', url: 'http://downgrade.example/bug-shots/0123456789abcdef0123456789abcdef.jpg'})})}
);
assert.deepEqual(badUrlRes, {ok: false, reason: 'invalid_response'});

let fetchCalledForHuge = false;
const hugeRes = await uploadBugScreenshot(
  {size: 2 * 1024 * 1024 + 1, type: 'image/jpeg'},
  'https://world.madverse.example/bug-screenshot',
  {fetchImpl: async () => { fetchCalledForHuge = true; return {ok: true}; }}
);
assert.equal(hugeRes.ok, false);
assert.equal(fetchCalledForHuge, false, 'Oversized blob must never be sent');

const timeoutRes = await uploadBugScreenshot(
  {size: 1024, type: 'image/jpeg'},
  'https://world.madverse.example/bug-screenshot',
  {
    timeoutMs: 15,
    fetchImpl: (_url, {signal}) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        reject(err);
      });
    })
  }
);
assert.deepEqual(timeoutRes, {ok: false, reason: 'timeout'});

console.log('Bug report URL sanitization, diagnostics, markdown, adaptive JPEG compression, upload and length clamping checks passed.');
