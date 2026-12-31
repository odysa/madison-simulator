# Local spike logs

Recording is off by default. Add `?perflog=1` to a [developer build](../README.md) on `localhost`, `127.0.0.1` or `[::1]`. Opening the HUD alone does not save logs. The first qualifying spike creates one JSON file per session. Later recordings update the same file. The development server ignores these writes for hot reload.

| HUD | Minimum frame, CPU, shader or upload time | Group nearby spikes | Entries retained |
| --- | --- | --- | --- |
| Hidden | 65, 45, 10 or 20 ms | Within 3 seconds | Up to 15 |
| Visible | 40, 25, 5 or 8 ms, or a shader event | Within 1.5 seconds | Up to 40 |

Grouped spikes with the same cause and area keep the worst sample and an event count. The CLI counts the events in retained entries. Older spikes may have been discarded. Files remain on your machine until you delete them. Each includes a build ID, device and graphics settings, timing measurements and in-game locations. Keep them out of source control.

From the repository root, run `node devtool/perf/analyze.mjs --logs` for a summary or add `--json` for structured output.
