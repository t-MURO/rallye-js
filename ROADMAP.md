# Rallye JS roadmap

The standalone release includes the features listed below. Open [the local game](http://127.0.0.1:4173/) while the server is running. See [development and test instructions](DEVELOPMENT.md) to reproduce the release.

Choose **Stage setup** for the route, elevation profile, weather and light. Choose **Championship** to drive all four countries in one car. **Settings** includes spoken calls, cockpit field of view, personal-best ghost and controller calibration.

## 1. Handling and the build

- [x] Keep editable modules for physics, tracks, cars, audio and UI. Build one offline HTML file from those sources.
- [x] Sample the road under all four wheels. Show independent travel, braking dive, acceleration squat and body roll. Let reduced contact affect steering and braking.
- [x] Tune each car’s steering, grip, brakes and boost response. Make it possible to initiate a slide and recover with throttle and countersteering.
- [x] Allow takeoff over crests, reduced control in the air and damped landings.

- [x] Drive with car-specific gearing, manual or automatic shifts, load transfer, per-wheel traction and unrestricted rotation.
- [x] Choose Gravel, Wet, Snow or Tarmac tires or let the game choose.

Steering is manual. The handling tests cover hands-off steering and a Finnish crest taken at two speeds.

## 2. Stages

The stages use fictional routes inspired by their locations. Each country has three routes including an endurance stage. All can be driven in either direction with separate personal bests.

- [x] Drive through paired 180° hairpins, tight streets, bridges and railway crossings.
- [x] Stream nearby road and scenery sections while racing, resetting and replaying.
- [x] Show animated spectators, camera flashes, start lights and direction boards.

| Stage | In the current build | Additional features |
| --- | --- | --- |
| Finland · Ouninpohja | Gravel, crests, jumps, lakes, wooden cabins and forest | Variable forest density |
| Monaco · Col de Turini | Patched tarmac, edge lines and cliffs | Hairpins, tunnels and stone walls |
| Sweden · Värmland | Snowbanks, packed tracks, drifts and frozen lakes | Ice patches and snowfall |
| Kenya · Lake Naivasha | Washouts, corrugated dirt, rocks, dust and acacias | Deeper ruts, larger dust clouds and river crossings |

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
- [x] Combine all four countries into a championship with cumulative times, penalties and repairs.
- [x] Support controllers with analog steering, throttle and braking, configurable dead zones and clear button prompts.

## 7. Cameras and presentation

- [x] Add hood and bumper views, adjustable cockpit field of view and a damped chase camera.
- [x] Preview the route and elevation before starting each stage.
- [x] Add a finish celebration and cinematic replay with a skip option.

## Verification

- Automated tests cover controls, damage, vehicle dynamics, road geometry, timing, weather, speech, ghosts and replays.
- Chrome loaded every car and country from the standalone HTML and the localhost release. Checks included fullscreen, view changes, the countdown, pause, recovery and restart controls.
- A simulated driver completed the original four championship stages in rain at dusk. The separate route test covered all 24 original-country routes and directions in changing weather. The event check exercised repair costs, replay playback and skipping, all four ghost saves and the final standings.
- The mobile check used Chrome touch emulation with a simulated standard gamepad. Rendering cost varies with stage, weather and view. Actual phone frame rates and physical controller compatibility remain unverified.
- Offline Web Audio rendered eight mixes across four cars in both exterior and cockpit views. All stayed below digital clipping. Speech availability and local record storage depend on the browser.
