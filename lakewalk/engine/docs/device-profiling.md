# V14 device measurement

V14 keeps V13 rendering and adds an optional measurement mode. The target
pair is the standard 2025 Galaxy S25 running Chrome and iPhone 16 running
Safari 26 or newer. Record the actual phone model, OS, browser version,
display settings and power mode alongside each file. The browser cannot
attest that the device is physical. Unknown adapters require verification
in the lab. An emulator or a cloud video frame rate is not device evidence.

## Capture

Use the same display orientation and viewport on paired runs of each phone.
Use a secure origin accessible from the phone. Do not sign in to personal
accounts on a shared device. For a local Android phone a loopback test
server can be made accessible via `adb -s SERIAL reverse tcp:5173 tcp:5173`.

- WebGPU path `/?ride=alumni&capture=1&quality=high&scale=1&rt=off&renderer=webgpu&stats=1`
- WebGL path `/?ride=alumni&capture=1&quality=high&scale=1&rt=off&renderer=webgl2&stats=1`

Tap Play once. Do not interact until the summary appears. Captures use a
sunny 09:00 ride with the same camera rail. Three seconds of warm-up precede
the 15-second measurement. The game samples application draw intervals
and synchronous render call time, with no explicit wait for the GPU.
GPU queries are optional on WebGPU. Each query represents a sample returned
asynchronously. observedAt records the observation time, not the GPU start.
blocked counts skipped animation callbacks at the renderer gate. No result
is sent to a server. Use Save JSON or Copy. Exclude interrupted runs, changed
resolution, software, backend fallback, errors and insufficient sample counts.

## Correlate with the phone

On a trusted workstation connect the unlocked phone and start the capture
near the start of the ride. Prefer a warmed-up browser. If the first load
uses most of the recording window, repeat the capture. Trace sessions can
contain system-wide activity. Limit them to test devices and keep files local.

- Android with platform tools and an authorized ADB serial:
  `bash scripts/phone-trace.sh android SERIAL traces`.
  Open the result in Perfetto. Compare Chrome main and GPU process activity,
  SurfaceFlinger frames and scheduling/frequency changes with the exported
  intervals. Also inspect the Performance panel through chrome://inspect.
  The default trace collects system activity, not per-shader GPU counters.
- iOS with Xcode, a paired physical iPhone and Developer Mode:
  `bash scripts/phone-trace.sh ios UDID traces`.
  Inspect the recording in Instruments. Correlate Safari and WebKit processes
  with the ride's Web Inspector Timelines recording on the Mac. If supported,
  repeat with `TRACE_TEMPLATE='Time Profiler'`. Availability of Metal data
  depends on the OS and recording permissions. A Safari tab is not a native
  app launched under the Xcode Metal debugger.

Use the Madison/build/backend/ride, last5s and end marks in supporting
browser timelines. Compare P95 and the fraction over 20 ms across at least
three alternating runs per backend. Repeat after ten minutes of active play
and compare without instrumentation. A single 15-second ride cannot establish
sustained 60 FPS. Compare the two backends within each device before comparing
between devices with different display pixel counts.

## AWS Device Farm

In CloudShell with AWS CLI v2, run `python3 madison_farm.py` after uploading
the script from scripts/. The default action calls GetAccountSettings and
ListDevices in us-west-2. A missing trial balance means unknown. Availability
is a snapshot, and the script never creates a reservation. Check the remaining
device minutes and AWS billing conditions before starting a session.

For an existing, dedicated remote session with no app installed, use
`python3 madison_farm.py --session SESSION_ARN --site https://test.example/ --pairs 3`.
Use only a test build approved for a shared phone, with no login, tokens or
personal data. The private owner-only site is unsuitable for this step.
Keep session ARNs local. GetRemoteAccessSession and GetDevice are needed
for this mode. The AWS CLI looks up the Appium URL locally. The script
runs WebGPU and WebGL in the same browser, saves results in madison-results,
and stops at the first invalid measurement. End the AWS reservation manually
even on failure. Device minutes continue until AWS ends the session.
Keep the test output separate from platform traces. A valid Appium result
does not imply access to Metal System Trace or prove sustained frame rate.

- [Device support](https://docs.aws.amazon.com/devicefarm/latest/developerguide/devices.html)
- [Appium capability and endpoint](https://docs.aws.amazon.com/devicefarm/latest/developerguide/appium-endpoint-interaction.html)
- [Pricing](https://aws.amazon.com/device-farm/pricing/)
