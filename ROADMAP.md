# Rallye JS roadmap

The offline release includes driving, career and file exchange. Shared rankings use the [timing server](design/COMPETITION.md). Open [the local game](http://127.0.0.1:4173/) while the server is running. See [development and test instructions](DEVELOPMENT.md) to reproduce the release.

Choose **Stage setup** for the route, elevation profile, weather and light. Choose **Events → Championship** to drive all ten countries in one car. **Settings** includes spoken calls, cockpit field of view, personal-best ghost and controller calibration.

## Expansion phases 6–11

| Phase | Where to try it |
| --- | --- |
| 6 · Driving | **Stage setup → Car setup** adjusts each car. Check slip, tire pressure and temperature, and brake fade in **Pause → Wheel telemetry**. Steering is manual and tires remain rigid. **Settings → Steering wheel** supports compatible browser axes and experimental rumble. |
| 7 · Graphics | Compare the three quality presets, especially live reflections on High, rough roads and rain at night. |
| 8 · Audio | Compare cockpit and exterior mixes, [recorded engine sources](sounds/ENGINES.md) and [spoken calls](sounds/CODRIVER.md). |
| 9 · Routes | **Events → Stage explorer** adds [ten mapped sections](design/WORLD_STAGES.md), recce, shakedown, per-direction pace notes and three-stage rallies. |
| 10 · Presentation and competition | Inspect all 15 cars, build a championship or open a [local lobby](design/LOBBIES.md). Review a stage on the replay timeline, save a PNG and compare sector telemetry. |
| 11 · Team management | **Events → Privateer career** adds [four three-stage series](design/PRIVATEER.md), car restoration, sponsors, staff and trophies. |

The sections below describe the original feature set. The earlier verification figures cover the original 30 roads. The expanded route checks drove all 80 directions with the Impreza under dynamic weather, including ghost validation. The privateer check completed all twelve stages and reloaded all four trophies.

## 1. Handling and the build

- [x] Keep editable modules for physics, tracks, cars, audio and UI. Build one offline HTML file from those sources.
- [x] Sample the road under all four wheels. Show independent travel, braking dive, acceleration squat and body roll. Let reduced contact affect steering and braking.
- [x] Tune each car’s steering, grip, brakes and boost response. Make it possible to initiate a slide and recover with throttle and countersteering.
- [x] Allow takeoff over crests, reduced control in the air and damped landings.

- [x] Drive with car-specific gearing, manual or automatic shifts, load transfer, per-wheel traction and unrestricted rotation.
- [x] Choose Gravel, Wet, Snow or Tarmac tires or let the game choose.

Steering is manual. The handling tests cover hands-off steering and a Finnish crest taken at two speeds.

## Historic garage

- [x] Drive 15 cars from 1975 to 2004. Filter by Group 4, Group B, Group A and WRC.
- [x] Match vehicle length, width and wheel locations to the models for barrier and tree contacts.
- [x] Model rear-wheel drive, all-wheel drive, naturally aspirated, supercharged, turbocharged and twincharged engines.

## 2. Stages

The original stages use fictional routes inspired by their locations. Each country has three routes including an endurance stage. All can be driven in either direction with separate personal bests.

- [x] Drive through paired 180° hairpins, tight streets, bridges and railway crossings.
- [x] Stream nearby road and scenery sections while racing, resetting and replaying.
- [x] Show animated spectators, camera flashes, start lights and direction boards.

| Country | Stages (km) | Surface | Roadside features |
| --- | --- | --- | --- |
| Finland | Ouninpohja 3.24 · Päijälä 4.88 · Lake District 13.60 | Gravel | Blind crests, a yellow farmhouse jump, forest cabins and lakes |
| Monaco | Col de Turini 3.82 · Peïra Cava 5.46 · Alpine Traverse 11.52 | Tarmac | Patched asphalt, clifftop roads, hairpin crowds and tunnels |
| Sweden | Värmland 2.96 · Finnskogen 4.28 · Icebound Lakes 10.80 | Snow | Snow poles, timber huts, ploughed banks, ice patches and frozen lakes |
| Kenya | Lake Naivasha 4.15 · Sleeping Warrior 5.98 · Rift Valley 16.40 | Gravel | Corrugated dirt, acacias, washouts and giraffes beyond the ford |
| Greece | Bauxites 4.36 · Elatia 6.14 · Parnassus 14.72 | Gravel | Rocky mountain cuts, rough bends and blue-domed chapels |
| Portugal | Fafe 3.92 · Arganil 5.86 · Serra da Lousã 13.94 | Gravel | Red earth, hillside windmills, a spectator arch and the Fafe jump |
| Japan | Isegami 3.78 · Ena 5.26 · Mikawa Highlands 12.64 | Tarmac | Narrow cedar lanes, shrine gates, convex mirrors and tunnels |
| Wales | Dyfi 4.08 · Hafren 5.62 · Clocaenog Forest 15.18 | Gravel | Muddy ruts, timber stacks, grazing sheep, dry-stone walls and fords |
| Italy | Sanremo 4.24 · Colle d’Oggia 5.74 · Ligurian Alps 13.88 | Tarmac | Cliffside switchbacks, olive terraces, bell towers and tunnels |
| Germany | Mosel 3.86 · Baumholder 5.46 · Saar Valley 14.26 | Tarmac and concrete | Vineyard lanes, concrete training roads and roadside tank blocks |

- [x] Place spectators, photographers, marshals and sponsor banners at safe viewing points.
- [x] Review each stage from the cockpit at racing speed. Check scenery placement, road edges and rendering cost in mobile emulation.

## 3. Rally cues and sound

- [x] Give visual and optional spoken co-driver calls early enough to brake. Keep visual cues available when speech is unavailable.
- [x] Show a 3, 2, 1, GO countdown. Start the clock only when the car is released.
- [x] Add distinct gravel strikes under the car and landing thumps. Check the existing turbo flutter, exhaust pops and gearshift effects in both camera positions.

- [x] Link co-driver calls with recorded English clips, adjustable lead, hazard warnings and a two-note preview.
- [x] Fit the gloves to each wheel and animate gear selection and handbrake pulls.
- [x] Render mirrors, dashboard warnings, night illumination and windshield cracks. Allow seat and view adjustment.
- [x] Mix wipers, tire spray and water crossings under the spoken calls.

## 4. Impacts and damage

- [x] Slow the car at the outer verge without teleporting it. Keep manual recovery for a stuck car.
- [x] Add physical impacts against individual barriers and trees.
- [x] Model damage that affects handling. Show consequences clearly and offer repairs between stages.

## 5. Weather and visibility

- [x] Offer weather and time-of-day selection. Match lighting, visibility and grip to conditions.
- [x] Extend the current dust trail with mud spray, accumulating windshield dirt and snow.
- [x] Add working windshield wipers and headlights.
- [x] Model a passing weather front, changing grip, moving clouds, localized mist, reflective wet roads, accumulating dirt and tire marks.

## 6. Competition and controls

- [x] Record a personal-best ghost for each car and stage. Provide a visibility toggle and discard incompatible recordings after route changes.
- [x] Show sector times and signed green/red differences against the best completed run.
- [x] Combine all ten countries into a championship with cumulative times, penalties and repairs.
- [x] Support controllers with analog steering, throttle and braking, configurable dead zones and clear button prompts.

- [x] Race four historic careers against seven persistent rivals, with stage points, standings, titles and driver records.
- [x] Save career progress, setup, wear and pending repairs. Transfer a backup between offline and served play.
- [x] Model mechanical wear and limp mode. Budget 20 service minutes between career stages.
- [x] Compare live splits against a rival or downloaded ghost and review each sector at the finish.
- [x] Offer daily and weekly fixed setups and opt-in per-server rankings. Download, load, race and remove public ghosts.

## 7. Cameras and presentation

- [x] Add hood and bumper views, adjustable cockpit field of view and a damped chase camera.
- [x] Preview the route and elevation before starting each stage.
- [x] Add a finish celebration and cinematic replay with a skip option.

- [x] Fit removable auxiliary lights to ten cars when preparing for dusk, night, fog or changing conditions.
- [x] Store personal-best traces in IndexedDB and migrate existing local recordings.

## Original verification

- Automated tests cover controls, damage, vehicle dynamics, road geometry, timing, weather, speech, ghosts and replays.
- Chrome loaded every car and country from the standalone HTML and the localhost release. Checks included fullscreen, view changes, the countdown, pause, recovery and restart controls.
- A simulated driver completed the ten championship stages in rain at dusk. A separate driving test ran each of the 900 car and route pairings with mechanical wear in five weather modes. Node accepted all 4,500 resulting ghosts, covering 34,504.5 km. The automated driver finished that set without using recovery. The event check exercised repair costs, replay playback and skipping, all ten ghost saves and the final standings.
- The mobile check used Chrome touch emulation with a simulated standard gamepad. The timing overlay and header were checked at 13 viewport sizes. Rendering cost varies with stage, weather and view. Actual phone frame rates and physical controller compatibility remain unverified.
- Offline Web Audio rendered 30 mixes across 15 cars in both exterior and cockpit views. All stayed below digital clipping. Spoken directions use the offline audio bank. Saved records depend on the browser’s storage quota.
- Career tests cover all 31 rounds plus changes to setup and repair choices. Competition tests exchange runs between two browser profiles on an isolated server. Chrome, WebKit and Firefox validate all 60 route signatures before importing a recording in the release build.
- Real-time tests use the same frame loop as the game. A Ford Focus completed the 38.41 km quick championship, a manual Stratos completed the Group 4 career, and a manual Quattro finished a 16.4 km rainy night trial in Kenya. The test server accepted the Quattro recording and loaded it as an opponent.
