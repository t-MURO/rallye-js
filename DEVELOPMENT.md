# Rallye JS development

Build from this repository root. The generated offline release is `dist/index.html`. Run `npm run preview` to serve that build.

Run from this directory using Node.js and npm.

```sh
npm ci
npm run dev
```

Vite serves the source with live updates. To test and generate a new offline build, run the following commands.

```sh
npm test
npm run build
npm run smoke
```

The smoke test uses Playwright with Google Chrome. It opens the standalone file by default. To test the running server, use `npm run smoke -- http://127.0.0.1:4173/`. To restart that server, run `npm run preview` from the project root.

## Driving and competition

Choose **Stage setup** to inspect the route and elevation. The schematic shows the route in driving order, with up to 2.7× lateral exaggeration to show bends. A red circle marks the start and a white square marks the finish. Orange dots mark hairpins. Pick a second route, an endurance course or reverse direction with the two top fields. Clear, rain, snow and fog can be combined with day, dusk and night. Headlights switch on by default for dusk, night and fog. Wipers start automatically in rain and snow.

| Action | Keyboard | Standard controller |
| --- | --- | --- |
| Steer | A / D or arrows | Left stick |
| Accelerate / brake | W / S or arrows | RT / LT |
| Handbrake | Space | A |
| Manual upshift / downshift | E / Q | D-pad up / down |
| Recover with a three-second penalty | R | Y |
| Camera | C | X |
| Lights / wipers | L / V | LB / RB |
| Pause | Escape | Start |
| Skip replay | Escape, Space or Enter | A, B or Start |
| Fullscreen | F | Browser controls |

Hold the brake at a stop to reverse. On touchscreens use the HUD buttons. In the stage menu use controller left/right to pick a country, bumpers to change car, X for setup, Y for championship, View for settings and A to start. Use up/down in dialogs, left/right for values and A to confirm. Calibrate steering and trigger dead zones separately in Settings.

A championship starts in Finland with the selected car and conditions, then continues through Monaco, Sweden and Kenya. Vehicle damage is off by default. Collisions still slow the car. Enable **Vehicle damage** in Settings to apply lasting damage during a run. Damage reduces engine power, braking and steering response. Recovery keeps damage. Between stages, continuing without service carries damage forward. A repair restores full performance and adds one second for each started five percent of damage, up to 20 seconds. Stage times already include reset penalties. Leaving the championship ends the current run.

At the finish, a ten-second replay shows a driving highlight and the final approach. Skip it to view sector times and standings, or watch it again from the results. The translucent ghost appears when your best run is close enough to compare and fades as the cars overlap.

## Vehicle tuning

The four original cars use selectable rally gearing and peak torque figures from the [WRC97](https://tech-racingcars.wikidot.com/subaru-impreza-gc8-wrc97), [Sport quattro](https://tech-racingcars.wikidot.com/audi-sport-quattro-s1), [Evo VI](https://tech-racingcars.wikidot.com/mitsubishi-lancer-evo-vi) and [WRC2004](https://tech-racingcars.wikidot.com/subaru-impreza-gd-wrc2004) specification sheets. The intermediate torque curve points, effective tire radius, shift times, turbo response, axle splits and chassis response are gameplay approximations. The same simulation state drives the audio, instruments and HUD, including when audio is muted.

## Extended checks

Run `npm run drive` against the built release to exercise manual shifting, touch input, the tachometer, gear selection, pause, recovery and reverse. Run `npm run bench` to compare each car's launch, 100 km/h braking distance and maximum speed over 45 seconds. This uses a flat test road, full throttle and automatic shifting. The stopping test starts with settled suspension and the gear reached at 100 km/h.


Run `npm run roads` to test settings, representative routes, scene streaming, hazards, grip changes and the finish. Set `MATRIX=1` for every course and direction. The test drives via the same steering and pedal inputs as the player in 10 ms substeps. It renders selected checkpoints, not every physics step. Use `npm run weather` to render and check skies, precipitation, tracks, spray and the cockpit in Chrome.

Run `npm run event` for the accelerated full-route championship test with mobile and gamepad emulation. It uses a test driver injected into the development server by Playwright. Run `npm run audio` for the eight offline Web Audio mixes. Both checks start and stop their own temporary Vite servers. Set `SHOTS` to an existing directory to save browser screenshots during event or smoke tests.

## Source map

| File | Responsibility |
| --- | --- |
| `main.js`, `index.html`, `style.css` | Menus, loader, input, HUD and race lifecycle |
| `physics.js`, `handling.js` | Car setup, control response, suspension, tire contact, weight transfer and wheel poses |
| `garage.js`, `drivetrain.js`, `shifting.js` | Car specifications, gearing, torque, boost, shift controls and instruments |
| `locations.js`, `routes.js` | Stage catalogue, centreline, curvature, elevation, projection and reverse direction |
| `stage.js`, `stage-mesh.js`, `terrain.js` | Streamed 80 m sections, surface hazards and wheel contact heights |
| `scenery.js`, `landmarks.js`, `settlements.js`, `vegetation.js`, `crowd.js`, `race-signs.js` | Roadside objects, villages, spectators and timing gates |
| `sky.js`, `atmosphere.js`, `climate.js`, `tracks.js` | Horizons, mist, shaders, weather fronts, skid marks and gravel |
| `impacts.js` | Tree and barrier contacts, impact forces and damage |
| `weather.js`, `windshield.js` | Lighting, precipitation, spray, dust, glass and wipers |
| `championship.js`, `event-ui.js`, `preview.js` | Standings, service costs, stage setup and profiles |
| `controls.js` | Gamepad input and calibration |
| `replay.js` | Personal-best recording, playback, finish camera and confetti |
| `camera.js` | Chase, cockpit, hood and bumper views |
| `notes.js`, `timing.js` | Co-driver cues, countdown, sector times and personal bests |
| `detailed.js`, `driver.js`, `quattro.js` | Detailed models and cockpit instruments |
| `car.js`, `livery.js`, `cockpit.js` | Vehicle specifications and fallback graphics |
| `engine.js`, `audio-output.js`, `sounds/` | Engine samples, weather sound, output levels and sound effects |
| `pace-survey.js`, `notes.js`, `voice.js`, `call-timing.js` | Stage survey, call scheduling and recorded word playback |
| `hands.js`, `cockpit-controls.js`, `driver.js`, `mirrors.js`, `instruments.js`, `windshield.js` | Cockpit controls, gauges and visibility |
| `vite.config.js`, `export.mjs` | Embed assets and write the standalone release |

The GLB assets are in `models/` and the favicon is in the repository root. For offline play, only the exported HTML is needed. Recorded calls use a [local clip bank](sounds/CODRIVER.md) and share a Web Audio output with the engine. Browser speech is a fallback. Once enabled, the co-driver can run with the engine muted.

Run `npm run instruments` to compile the dashboard materials and check mirror pixels in day and night lighting. Run `npm run radio` after building to exercise audio overlap, cancellation, levels, cockpit preferences and playback in the standalone file with speech synthesis disabled. Set `SHOTS` to a directory to capture the browser views.

Stage progress `body.d` measures horizontal distance along the centreline. `body.X` is the lateral offset, positive to the right, and `body.angle` is world yaw. Use `course.route.point(d, offset)` and `course.route.project(x, z, nearD)` for the two directions of conversion. Use `course.ground(d, offset)` for contact with the triangular road mesh and `course.y(d)` for the smooth elevation baseline. The scenery seed and survey run forward for both directions. Reverse mode maps the same buildings, obstacles and hazards into the return journey. Advance vehicle physics in steps of at most 10 ms.

Timing stores the cumulative splits from the fastest complete run per car, stage and route signature. Weather and time of day share the same record. Ghosts use the same route signature to discard recordings after the course changes. Earlier records are left untouched. Browser storage is specific to the origin, so the file and localhost can have different records.
