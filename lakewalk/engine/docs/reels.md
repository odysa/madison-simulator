# Record a game shot or tour

Run from the project root after `npm ci`. Use Node.js 22.12+, local Chromium and the Vite **development** server. Finishing an MP4 also needs FFmpeg with libx264 and AAC, plus FFprobe. Keep the server running during capture and sound mixing.

```sh
npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

## Check the framing

In another terminal, adjust `CHROME` for your installation. The recorder reads the live game canvas before presentation, so the PNG contains the full native render without the HTML controls. Portrait shots render through the game camera in a tall viewport.

```sh
export URL=http://127.0.0.1:5174/ CHROME=/usr/bin/chromium
REEL=landscape FRAME=20 OUT=../stills node tests/reel.mjs arch
REEL=vertical PILOT=1 WIDTH=450 HEIGHT=800 OUT=../pilot node tests/reel.mjs coffee hall jump catch
```

The still goes to `../stills/arch/0020.png`. Frames start at zero. A pilot saves the first, middle and last JPEG per shot. Use a separate `OUT` for each pilot, orientation and final run. Omit shot names to capture all takes in an edit.

## Reproduce the watch pages

```sh
REEL=landscape OUT=../wide node tests/reel.mjs
REEL=landscape OUT=../wide node tests/reel-finish.mjs
REEL=vertical OUT=../tall node tests/reel.mjs
REEL=vertical OUT=../tall node tests/reel-finish.mjs
```

| Edit | Viewport | Movie at 24 fps | File |
| --- | --- | --- | --- |
| Landscape | 1920 × 1080 | 1280 × 720, 720 frames, 30 s | `../wide/madverse.mp4` |
| Vertical | 1080 × 1920 | 720 × 1280, 480 frames, 20 s | `../tall/madverse-vertical.mp4` |

The [edit lists](../tests/reel-edits.mjs) specify source frame ranges, camera inputs and sun angles. The game simulates walking, cycling, interiors, sailing and a seeded cast. Record `jump` and `catch` together for a continuous wake. The default quality is High (`Q=2`). Landscape and vertical request ray tracing. For a quicker test, set `URL=http://127.0.0.1:5174/?rt=off` and use a different output folder.

Rendering may be slower than playback. Reserve a few GB for frames. Rerun the capture command to resume or use `RETAKE=1` with shot names to replace takes.

Each shot has a `track.json`. Finishing writes an ordered `sequence-*/edits.json` and uses those frame times to mix the game's own ambience, footsteps, bike bell, sailing and recorded tackle events in 48 kHz stereo. The published presets use two-pass H.264 and AAC. Hardware, game changes and encoder versions can affect pixels and file sizes.

## One clip or the original walkthrough

```sh
REEL=landscape OUT=../bike node tests/reel.mjs ride
REEL=landscape OUT=../bike FILM=../ride.mp4 node tests/reel-finish.mjs ride:5:72

OUT=../reel node tests/reel.mjs
OUT=../reel node tests/reel-finish.mjs
```

`ride:5:72` includes frames 5 through 71. Pass several cuts in playback order, or a bare shot name for its whole take. Explicit cuts or an even `ENCODE_WIDTH` export a high-quality master. The default `walk` preset keeps the five-shot walkthrough and writes `../Madverse.mp4`.

## Verify offline

Run `node tests/reel-check.mjs` without a browser or media files. To compare every saved cut, frame and sound cue against its source tracks, append the paths to the two printed `edits.json` files. If you change the timing for the [watch pages](watch/), update `watch.js`, `sounds.vtt` and `vertical.vtt` there and run `node tests/watch.mjs`.
