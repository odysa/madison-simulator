# City buses

The buses of the game follow the printed timetable of Metro Transit, City of Madison, Wisconsin, by Madison's own clock. They are scheduled, not live. Do not use them to plan a trip. Metro Transit and the City have not reviewed or endorsed this game.

Routes A, B, C, D, E, F, J, O, R, 28, 38, 65, 80, 81, 82 and 84 run on the streets of the map, with every trip that the City prints for them, apart from the few named below. Between midnight and dawn there is often no bus. That is right.

## Sources and terms

| What | From | Terms |
| --- | --- | --- |
| Times, trips, holidays | [Metro's timetable pages](https://www.cityofmadison.com/metro/routes-schedules), effective December 6, 2026, read December 29, 2026. The end, March 6, 2027, is in the City's transit layers. | [Conditions of use](https://www.cityofmadison.com/policy/conditions): may generally be copied. Logos and pictures may not. |
| Sign texts, stop records | [The City's open transit layers](https://maps.cityofmadison.com/arcgis/rest/services/Public/OPEN_DATA_TRANS/MapServer), prepared by the Greater Madison MPO | [Data policy](https://www.cityofmadison.com/policy/data): no guarantee |
| Driving lines, most stop positions | [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors | ODbL 1.0 |

Metro's schedule feed for developers (GTFS) has terms of its own and was not used. Which routes call at which stop was first read on Metro's Bus Tracker site, which does not allow copying its text. No text, picture or live prediction from it is in the game. The City describes its open layers of stops and trips as developed from GTFS.

A second source for the routes at each stop is layer 63 of the City's open map, "Metro Ridership by Route Stop" (weekdays, fall 2023). It has 355 of the 357 pairs of stop and route in the game, and no record of Route E at stops 0263 and 0726. It also counts Routes C and J at stop 2820, which today's list does not have. None of this proves what the poles say today. Do not add data from the feed or the Tracker without a decision.

## How a day is made

`scripts/bus-plan.mjs` drives every bus of a day once, in steps of 0.2 seconds, through lights, stops and each other. The game plays the result back. A day is refused if a bus leaves a printed stop early, passes a red light, touches another bus, stands more than 100 seconds in the middle of a trip, or jumps. It is also refused if more than a tenth of the Route 80 departures after 7 pm are over two minutes late. A bus whose first or last stop lies inside the map drives there from the edge, or back to it, empty and without a sign.

There are eight kinds of day: weekday, Friday, Saturday, Sunday, the same in a UW break (Friday as a weekday), and a holiday.

## In the game

- `src/bus-clock.js` knows Madison's time and the kind of day, also for a visitor somewhere else. The traffic lights follow it too. The time of day chosen in Settings changes only the light: with **Night** at noon the noon buses run.
- `src/bus-net.js` and `src/bus-plan.js` read the lines and the stored day: where a bus is at any second.
- `src/bus-fleet.js` holds the buses around the visitor. `src/bus-driver.js` lets them stop for people, cars, the Hot Dog Mobile and each other. `src/bus-chassis.js` is the body that follows its front axle.
- `src/bus-body.js` draws them, with the shapes of `src/bus-coach.js`, the paint of `src/bus-paint.js` and the route signs of `src/bus-signs.js`.
- `src/bus-stops.js` puts up the signs at the stops and `src/bus-board.js` shows the card beside them.
- `src/bus-ride.js` lets the visitor get on, ride and get off. `src/bus-riders.js` puts a driver and passengers with faces into the two nearest buses.

Far from the visitor a bus is where the stored day has it. Within 250 meters it reacts:

- It stops for people, cars and other buses, runs late and catches up. For the visitor it stops in the lane, not at the curb. With a drone in the air it sees the visitor and not the drone.
- When a person has held it up for four and a half minutes, or anything else for a minute and a half, it gives up. It fades slowly and goes on where the clock has it, or comes back later if another bus stands there. A bus with the visitor in it never gives up. After 45 seconds the visitor can get off at the nearest stop.
- Cars see the way of a bus for the next seconds. Those that can still stop let it turn.
- A late bus that nobody can see any more goes to its place. So two visitors can see the same bus at two places for some minutes.
- After dark the signs and the cabin are lit, and `src/night-lights.js` adds the headlights and tail lamps.
- A bus that waits behind a visitor's car honks like the cars do.
- Nobody walks, rides or drives through a bus, and motorcycles brake for it. One on a bridge is in nobody's way below.
- With the visitor on board a bus keeps to its route and its times. It also stops where the visitor has asked for it, or waits at the curb, when the stored bus passes that stop. The driver holds the doors up to 15 seconds for someone within 6 meters, and makes up for it on the way. After a pause of the page the bus goes on from where it was, late. The ride ends at the last stop with a curb inside the map. Nobody can get on there or after it, although the doors open.
- Walkers and cyclists do not see the buses yet. A bus stops for those in front of it, but now and then one walks or rides into its side.

If a file with bus data cannot be loaded there are no buses, and the streets keep the plain stop poles of the map.

## Entering new times

1. Change `scripts/bus/times.json`: `valid`, `calendar`, then the `tables`. Each table is one line, its kinds of day and its printed points. Each trip has the route before, the minutes, and the route after. The first lines of the file explain the format. Copy the times from the pages. Until somebody does this, the game goes on with the old timetable after March 6, 2027. The calendar ends too: after Labor Day 2027 no holiday is known, so Thanksgiving counts as a weekday in a UW break.
2. A changed street belongs in `scripts/bus/lines.json`.
3. Run `node scripts/bus-lines.mjs`, then `node scripts/bus-plan.mjs --repair`. The second takes about five minutes. The game does not load a day that was made for other lines.
4. Run `node tests/bus-clock.mjs` and `node tests/bus-plan.mjs`. The second looks at all stored days in every step.

## What is left out or estimated

- Route 75, 26 rush-hour trips at the edge of the map, and the school routes.
- Detours. The game shows the published routes. Route 80 has used West Johnson and North Mills Streets since October 26, 2026, and Routes J and O skip stop 0269 on North Brooks Street.
- Delays, cancelled trips and live positions. Only printed minutes are the City's. The stops between them have no printed time.
- December 31, 2026 uses a weekday in a UW break, without Route 84. Its times for Route 80 are wrong: the holiday page names the weekend table of the break with 22 trips, and the game runs the 68 of a weekday. The City's trip list has no such day either.
- The Sunday page of Route 80 prints 36 trips and marks the last ones of the night with a star that it does not explain. The City's list has 34, without those at 2:00 and 2:40 am, and so has the game.
- The 1:20 am trip of Route 80 ends at Marsh and Lot 76 at 1:38 am, Monday to Thursday, as a footnote of the printed schedule and the City's trip list have it. The web page prints it until 1:55 am. On Sunday one trip of the City's list ends there too. That it is this one is an estimate.
- The page prints variant "16" for the trip of Route C to UW Hospital at 8:02 am. The game shows C1, like the trips around it.
- January 18 is put together from Saturday, the modified reduced table on the page of Route D for its westbound buses, and, for Route 80, a weekday in a UW break until midnight. June 19 uses the same day.
- The printed point of Route 84 named "Highland & UW Hospital" is taken to be stop 2125, where the City counts riders of that route. Which pole it means is printed nowhere.
- In UW breaks the page prints eight trips of Route 28 to UW Hospital that the City's trip list does not have. They are left out.
- Route C turns around near UW Hospital. Its way there is an estimate, and so are all drives of empty buses.
- "1:05 am" on the weekend pages of Route 80 is a misprint for 1:05 pm.
