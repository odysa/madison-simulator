#!/usr/bin/env bash
# Start a short system trace on an already connected, unlocked test phone.
# Keep unrelated apps and sensitive information off the test device.
set -euo pipefail
if [[ $# -ne 3 ]]; then
  printf 'Usage: %s android|ios SERIAL_OR_UDID OUTPUT_DIRECTORY\n' "$0" >&2
  exit 2
fi
platform=$1
serial=$2
mkdir -p "$3"
out=$(cd "$3" && pwd)
run=$(date -u +%Y%m%dT%H%M%SZ)
case "$platform" in
  android)
    adb -s "$serial" get-state | grep -qx device
    model=$(adb -s "$serial" shell getprop ro.product.model | tr -d '\r')
    [[ "$model" == SM-S931* ]] || { echo "Expected a Galaxy S25, found $model" >&2; exit 1; }
    remote="/data/misc/perfetto-traces/madison-$run.perfetto-trace"
    file="$out/galaxy-s25-$run.perfetto-trace"
    echo "Start the test ride when Perfetto starts recording."
    adb -s "$serial" shell perfetto -o "$remote" -t 45s -b 64mb sched freq idle gfx view wm am binder_driver
    adb -s "$serial" pull "$remote" "$file"
    test -s "$file"
    adb -s "$serial" shell rm "$remote"
    ;;
  ios)
    device=$(xcrun xctrace list devices 2>&1 | sed '/== Simulators ==/,$d' | grep -F "($serial)") || {
      echo "Pair and unlock the physical iPhone in Xcode first." >&2; exit 1;
    }
    printf 'Confirm that this paired device is an iPhone 16 before starting\n%s\n' "$device"
    template=${TRACE_TEMPLATE:-Metal System Trace}
    xcrun xctrace list templates 2>&1 | grep -F -- "$template" >/dev/null || {
      echo "Template unavailable. Inspect xcrun xctrace list templates." >&2; exit 1;
    }
    file="$out/iphone-$run.trace"
    echo "Start the Safari test ride when Instruments starts recording."
    xcrun xctrace record --template "$template" --device "$serial" --time-limit 45s --all-processes --output "$file"
    test -e "$file"
    ;;
  *) echo "Unknown platform $platform" >&2; exit 2;;
esac
printf 'Trace saved to %s\n' "$file"
