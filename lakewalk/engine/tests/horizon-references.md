# Lake Mendota visual checks

The geographic source for the far shore is the lake polygon in `world/campus.gz`. The heights come from the USGS one-third arc-second terrain raster sampled in `scripts/backdrop.py`. All heights share the campus datum of 259.04 m at lake level. The renderer reduces the 64 m grid to 128 m spacing, keeps a portion of adjacent crests, and adds a low canopy. The University Bay treeline and ridge use a subset of campus trees at their mapped positions. Trees beyond the local survey are estimates placed along the actual shore. The skyline uses simplified building footprints and heights, with the separate Capitol model supplied by the world streamer.

The following UW–Madison photographs informed the look of the original geometry and shaders. The game does not embed these images.

| UW–Madison reference | Visual cue |
| --- | --- |
| [Sailboats on Mendota](https://news.wisc.edu/content/uploads/2019/05/sailboats_Mendota17_6687-768x511.jpg) | A low, uneven line of wooded hills with muted autumn colors, and finer ripples in the distance |
| [Carillon and lake](https://news.wisc.edu/content/uploads/2022/01/Carillon-and-lake-775x366.jpg) | Successive near and distant wooded silhouettes across the water |
| [Hoofers race](https://news.wisc.edu/content/uploads/2025/04/Hoofers-Race2024-09-28XS-6875-775x516.jpg) | Capitol dome rising above the roofline, dark blue-green water in side light |
| [Sailboat close-up](https://news.wisc.edu/content/uploads/2026/08/sailboat-Mendota-2026-06-12JM_6332-775x493.jpg) | Small, broken highlights along crossing waves |

A two-metre distance field controls a modeled shallow shelf and the extinction of a procedural gravel bed. This is a visual estimate of water color. It provides no navigable depth or bathymetric information. At the Memorial Union and Alumni Park landings, the visible waterline follows the same curve used for the lower step.

Run `node tests/horizon.mjs` from the game directory to check raster registration, the shoreline, the skyline triangle budget, water mesh continuity, mirror alignment, clipping, throttling and inland culling. Run `node tests/horizon-live.mjs` with the development server open on port 5174 to render the actual scene in Chromium. The optional `OUT` environment variable selects the screenshot directory.
