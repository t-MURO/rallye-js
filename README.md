# Rallye JS

Drive 15 rally cars from 1975 to 2004. The 30 original stages and 10 mapped roads run in both directions, for 80 routes and 586.388 km of driving. The stylized cars and handling are inspired by historic rally machines. Displayed specifications are gameplay values.

Build once with `npm ci` and `npm run build`. Open `dist/index.html` in a WebGL 2 browser for offline play. For shared leaderboards, run `npm run serve` and open [Rallye JS](http://127.0.0.1:4173/). The server needs Node with `node:sqlite`. See [hosting, privacy and ghost exchange](design/COMPETITION.md).

## Start a stage

Choose **Settings → Language** from the main menu or while paused. English is the default. Choose **Deutsch** or **Español** to change the interface and on-screen pace notes. The browser remembers your choice. Spoken calls stay in English.

Use **arrow keys** to move through menus, **Enter** to choose and **Escape** to go back. In settings and setup, use **↑ ↓** to move between controls and **← →** to adjust values. **Enter** or **Space** toggles a checkbox.

Choose **Stage setup** for the route, elevation profile, weather, time of day, tires and gearbox. Select the grid counter between the arrows for a gallery of all ten countries, then select the stage name to pick a route. Each country offers a classic stage, a second route and a longer endurance stage. Each has a reverse direction with its own records. Clear, rain, snow and fog work with day, dusk and night. Dynamic weather brings in a front during the run, then clears again. Use **L** for lights and **V** for wipers.

Drive with WASD or the arrow keys. Hold S or Down at a stop to reverse. Turn into a tight bend, tap Space (H/B on touchscreens) to lock the rear wheels, then release and countersteer as grip returns. Short pulls keep more speed. Snow takes longer to regain grip than tarmac. Use F to toggle fullscreen, C to switch views, R to recover and Escape to pause. Choose **Pause → Settings** to adjust controls, sound, graphics and cockpit preferences mid-stage. **Done** or Escape returns to the pause menu. Vehicle damage changes apply to the next run. Recovery adds three seconds. On touchscreens, use the on-screen buttons. A lower pace-note number means a tighter turn.

**Co-driver** shows a corner grade, distance and up to two following notes. Enable **Spoken pace notes** in Settings to hear linked directions, distances and hazard calls, including cuts beside rocks. Choose a lead time of 1.5 to 5.5 seconds. At high speed a severe hazard can trigger an earlier warning. One male co-driver reads all calls in English, even offline with engine sound muted. For hazards outside his vocabulary, listen for “caution” and check the on-screen note. See [recording credits and the call vocabulary](sounds/CODRIVER.md).

**Manual gearbox** uses E to shift up and Q to shift down. On a controller use D-pad up and down. On touchscreens use + and −. Shift when the lamp lights. The gearbox holds the selected gear at the limiter and rejects downshifts that would over-rev the engine. Holding the brake at rest still engages reverse.

**Tires** default to Auto. Choose Gravel, Tarmac, Wet or Snow to override the recommendation. Brake before a bend to load the front wheels. Lifting off the throttle or flicking the wheel from one side to the other can rotate the rear. A long handbrake pull can spin the car completely around. The chase camera follows the car through the spin. Steering remains fully manual.

## Tuning and wheel controls

Open **Stage setup → Car setup**. Softer springs and damping help the wheels follow rough roads. Increase the final drive for shorter gearing, or reduce it for a faster straight. More differential lock sends drive to the tire that has grip when the other is slipping. Front brake bias changes the balance under braking. Adjust cold pressure to suit the stage and watch the pressure rise as the tires warm up.

Choose **Apply** to save for the selected car. **Cancel** discards edits, including a pending restore. Daily and weekly challenges use factory settings. **Pause → Wheel telemetry** shows individual tire and brake temperatures, pressure and longitudinal slip. Repeated hard braking can cause fade. Loose surfaces develop grooves as you drive. Recovery keeps heat and the grooves on the road. Restarting resets both. The thermal and suspension values are game estimates. Tires stay rigid.

For a USB wheel exposed by the browser, press a wheel button, then open **Settings → Steering wheel** and pick the device. Match the axes and travel to the live readout. Use opposite halves of one axis for combined pedals. Check that the pedals read zero at rest before starting. Map the handbrake and paddles if available. Experimental vibration uses compatible dual-rumble actuators. Directional force feedback is unavailable.

## Stage explorer

Open **Events → Stage explorer** to try [ten real-world road sections](design/WORLD_STAGES.md), including Whaanga Coast and Mineshaft, or revisit one of the original stages. The road lines and elevation profiles are adapted from map data. Landmarks, road widths and scenery are interpretations. The direction determines which pace notes and personal best are used.

Choose **Reconnaissance** to scout at up to 80 km/h. Pause and choose **Edit pace notes** to add instructions to the next calls, then save to resume. **Shakedown** times the first 800 m and offers a setup adjustment between attempts. Practice runs leave stage records alone. **Three-stage rally** carries wear through three locations with changing weather.

## Garage and replay

Open **Garage → Inspect car** for the selected vehicle. Drag to orbit and scroll or pinch to zoom. Open either door, the hood or the rear engine cover. **Engine bay** moves in for a closer look. The engines are illustrative models based on each car’s layout. Some cut edges can show seams where the original mesh combined multiple panels.

After a run, **Watch replay** starts with ten seconds of highlights. Drag the timeline to review the full run. Choose **Roadside**, **Helicopter** or **Free camera** and play at full, half or quarter speed. **Photo mode** pauses the replay. Drag to orbit, Shift-drag to pan and use **Save PNG** to capture the scene without the controls. Expand **Stage analysis** in the results for speed, braking, sliding time and sector comparisons.

## Events

- **Live lobby** runs a [staggered time trial](design/LOBBIES.md) for two to eight drivers on the same server. Open two browser profiles on the local server to try it. Each driver sees progress and results on a separate road.
- **Rally builder** lets you order two to twelve stages, choose the car, set direction, light and weather for each stage and compete against seven simulated rivals on total time. The [1985](https://www.motorsport.com/wrc/schedule/1985/) and [1997](https://www.juwra.com/calendar_1997.html) presets condense each calendar into six stages on adapted roads.
- **Privateer career** starts with €12,400, two spare kits and a choice of a project or prepared Stratos. Restore cars, hire a team, sign deals and fill the trophy room over [twelve stages in four eras](design/PRIVATEER.md). Your team saves in this browser, separately from Historic career and its backups.
- **Historic career** offers [four era-inspired calendars](design/SEASONS.md) with 31 stages, seven fictional rivals and three difficulty levels. Pick a period car and race for points. Compare splits with the fastest rival and manage the 20-minute service budget between stages. Wear and damage always apply. Changing tire compound alone keeps the existing wear.
- **Championship** takes your chosen car through the first stage of all ten countries. With damage enabled, you can spend up to 20 seconds repairing it between stages.
- **Daily and weekly challenges** put all drivers in the same car and conditions. Daily events change at midnight UTC. The weekly endurance stage changes on Mondays.
- **Leaderboard** compares runs on the same server. Choose **Post time** to share an alias, time and ghost. Download a recording or select **Load ghost file** to race a friend offline. Find past submissions under **My posted times**.
- **Driver record** shows achievements and best seasons. The browser saves one active career, including your service selections. Use **Save backup** and **Restore backup** to take it between devices or between offline and hosted play.

## Development

For development, run `npm ci` and `npm run dev`. Run `npm run build` to regenerate the standalone file. Run `npm test` for the unit tests and `npm run smoke` for the offline browser checks. See [development instructions](DEVELOPMENT.md) for championship, gamepad, replay and audio tests.

## Complete Blender cars

Select the car name to browse all 15 models by year and class. Use the arrows beside it to switch directly.

| Class | Cars by season |
| --- | --- |
| Group 4 | 1975 Lancia Stratos HF |
| Group B | 1983 Lancia 037, 1985 Audi Sport quattro S1, 1985 Peugeot 205 T16 Evo 2, 1986 Ford RS200, 1986 Lancia Delta S4 |
| Group A | 1992 Lancia Delta HF Integrale, 1993 Toyota Celica GT-Four, 1994 Ford Escort RS Cosworth, 1999 Mitsubishi Lancer Evolution VI |
| WRC | 1997 Subaru Impreza WRC, 2000 Peugeot 206 WRC, 2002 Ford Focus RS WRC, 2004 Subaru Impreza WRX STI, 2004 Citroën Xsara WRC |

Try the same tight bend in the Stratos, the 037 and the Delta S4. The first two send power to the rear wheels. The Stratos has a naturally aspirated V6 and the 037 a belt-driven supercharger. The S4 combines a low-speed blower, a turbo and all-wheel drive. See the [powertrain sources and estimates](design/POWERTRAINS.md) and [instrument references](design/HISTORIC_CABINS.md).

Drag the car on the main menu to inspect it. Double-click to reset the angle. Keyboard users can focus the preview, turn with the left and right arrows and press Home to reset. The preview angle is independent of driving physics.

The cars use original Blender meshes, including full cockpits, running gear and bodywork. The years in the menu describe the car specifications. Markings follow specific photographed examples, which sometimes competed in later seasons. Dimensions, panel contours, typefaces and small decals are approximate.

| Blender file in design/ | Reference | Event markings |
|---|---|---|
| `impreza-rally.blend` | [Girardo’s R19 WRC](https://girardo.com/car/1997-subaru-impreza-wrc97-3/) | Portugal 1998, no. 3 |
| `evo-rally.blend` | [Mitsubishi’s 1999 season](https://www.mitsubishi-motors.com/en/brand/motorsports/wrc/1999/index.html), [Tamiya 24220, page 10](https://cdn.simba-dickie-group.de/downloads/300024220/300024220_Mistubishi_Lancer_Evo_VI_WRC.pdf#page=10) | New Zealand 1999, no. 1 |
| `wrx-rally.blend` | [Girardo’s WT53 SRT](https://girardo.com/car/2004-subaru-impreza-wrc-2004/) | Sweden 2005, no. 5 |

With Blender 4.3's bpy installed, run `python design/impreza_body.py`, `python design/evo_body.py` or `python design/wrx_body.py`. Each loads the corresponding cockpit scene, adds its own body and graphics, and uses `design/exterior.py` for wheels, seats, harnesses and cage. Regeneration overwrites the full scene and its matching GLB in `models/`. Preserve separate copies of any manual edits. Use the Exterior, Rear three quarter, Profile and Driver cameras to inspect the assembled models.

The Vite build compresses each GLB independently. The offline game uses the browser's DecompressionStream API when a car is selected. Each model retains TireFL, TireFR, TireRL and TireRR pivots, Glazing and BrakeLens materials and its instrument pivots.

The eleven additional cars have [editable Blender scenes and inspection cameras](design/HISTORIC_EXTERIORS.md) in `design/historic/`. The Stratos carries its fixed lamps. The other ten get removable lamp pods in fog, changing weather, dusk and night. Switching the lights with **L** leaves the hardware in place. Run `python design/historic_build.py --out /tmp/rallye-cars --blend` with Blender’s Python module installed. To build just the Stratos, append `4`. Install the matching GLB and cockpit JSON together under `models/historic/`. Run `npm run previews` to update the garage and country images from the game.

## Archived third-party vehicle models

The original downloads remain in the project for reference. They are excluded from the current game. Their noncommercial licenses still apply to those separate assets.

| Mesh | Creator | License |
|---|---|---|
| [Subaru Impreza](https://sketchfab.com/3d-models/subaru-impreza-7fb4298d5d8f4185b25bb2c43d7f3787) | SpatialNeglect (jeandiz) | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |
| [Mitsubishi Lancer Evo VI Rally](https://sketchfab.com/3d-models/mitsubishi-lancer-evo-vi-rally-a1879f19abf2423a9c80f1df25038de4) | SpatialNeglect (jeandiz) | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |
| [Subaru Impreza WRX STI 2004 sedan](https://sketchfab.com/3d-models/subaru-impreza-wrx-sti-2004-sedan-2236d2d7bcde4ae590f821d1ccabadfd) | SpatialNeglect (jeandiz) | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |

Downloaded via [Objaverse](https://huggingface.co/datasets/allenai/objaverse). Meshes were optimized, textures compressed to WebP, scale and shading adjusted, wheels rigged and brake lighting added. The first Subaru is a period approximation. The later one has the 2004 Monte Carlo livery.

## Driver view

Press C to cycle between chase, cockpit, hood and bumper views, or select a view before starting. Each car has its own Blender cockpit, steering assembly and instruments. The lightweight fallback uses the original 2D dashboard while detailed models load. The interior and side mirrors sample one rear-facing view. Driver hands follow the wheel, selector and handbrake. The indicators respond to the engine, lights and damage. Auxiliary readings such as temperatures are estimates. Wipers sweep dirt and water off the glass. With damage enabled, impacts can leave cracks until the car is repaired.

Set seat height, forward position and field of view in Settings. You can hide the hands and the upcoming notes independently. The browser remembers these cockpit and co-driver choices when local storage is available.

### Subaru and Mitsubishi cockpits

The standalone cockpit scenes open on the overview camera and include Instruments and Driver cameras. The full car files include these modules in both camera views. Steering and primary gauges animate. Switches, auxiliary channels and navigation instruments are visual details. Dimensions, hidden fittings and hard-to-read legends are estimates.

- **1997 Impreza** — [Girardo’s R19 WRC gallery](https://girardo.com/car/1997-subaru-impreza-wrc97-3/) shows the ivory Prodrive display, blue rev arc, MOMO wheel and switch banks. See `design/impreza-cockpit.blend`.
- **1999 Lancer Evolution VI** — [FIA A-5585, page 18](https://historicdb.fia.com/sites/default/files/car_attachment/1601044202/homologation_form_number_5585_group_a.pdf#page=18) and [Tamiya 24220, page 6](https://cdn.simba-dickie-group.de/downloads/300024220/300024220_Mistubishi_Lancer_Evo_VI_WRC.pdf#page=6) informed the fascia and competition layout. A [competition Evo VI photograph](https://images.collectingcars.com/004244/DSC00862.jpg?q=75&w=1080) shows a different, right-hand-drive build. The works car’s exact event configuration remains unverified. See `design/evo-cockpit.blend`.
- **2004 Impreza** — [Girardo’s WT53 SRT gallery](https://girardo.com/car/2004-subaru-impreza-wrc-2004/) shows the amber display, Sparco steering wheel and carbon switch console. This chassis also competed in 2005. See `design/wrx-cockpit.blend`.

With Blender 4.3's bpy installed, run `python design/impreza.py`, `python design/evo.py` or `python design/wrx.py` from the project root. Each generator uses `design/cabin.py` and overwrites that car's native scene and GLB. Keep manual edits separately. The game uses Steering and Display pivots, plus Needle on the Evo. After building, `node checkCabins.mjs` drives all 15 cars offline and captures each dashboard at rest and in motion.

## 1985 Sport quattro S1 E2

The shell, cockpit, lettering, steering wheel and running gear were built from scratch in Blender. The car is a Sanremo-inspired interpretation. See the [FIA homologation photos on page 83](https://historicdb.fia.com/sites/default/files/car_attachment/1601077801/homologation_form_number_264_group_b.pdf#page=83) for the controls and cooling layout.

Open `design/Sport-quattro-S1.blend` for the editable scene with exterior and driver cameras. The Blender 4.3 Python script `design/quattro.py` regenerates both the native scene and the optimized game export from an empty scene. Running it overwrites both, so save manual edits separately. For manual exports preserve the four Tire pivots and the Steering, SpeedNeedle and RevNeedle nodes used by `quattro.js`.

### Cockpit references

The Blender scene opens on the **Cockpit overview** camera. **Instruments** gives an oblique detail view. **Driver** and **Exterior** are also available. The overview and detail cameras use near clipping to look past the seats. For a full assembly view, switch out of camera view.

- [FIA homologation B-264, extension 12/01 ES, photo X2, PDF page 83](https://historicdb.fia.com/sites/default/files/car_attachment/1601077801/homologation_form_number_264_group_b.pdf#page=83) supplies the eight instrument positions, flat carrier, paired vents, centre switch banks and co-driver ducts. The steering wheel is absent in this image.
- [1985 Audi Quattro E2, Beast of Burden](https://www.supercars.net/blog/beast-of-burden/) and its [cockpit photograph](https://www.supercars.net/blog/wp-content/uploads/2011/06/PRO201106-p3.jpg) show the solid-spoke MOMO wheel, blue horn button, white rail, VDO speedometer, yellow-green tachometer markings, red pull knob and black switchgear on a car raced at the 1985 RAC Rally.
- [Martin Eschborn’s photograph of an E2 in 2006](https://www.flickr.com/photos/eschborn/3406715011) helps identify the auxiliary dial labels and column bellows. Its steering wheel differs from the RAC car.

The reconstruction combines those references. It does not establish the precise Sanremo configuration. Unreadable legends, individual switch functions and some dial ranges remain uncertain. The speedometer, rev counter and steering wheel animate in game. The small gauges, trip counters and switches are visual details.

## Engine audio

Each car has a separate [engine recording and license](sounds/ENGINES.md). The Quattro uses a 1985 Sport Quattro S1 recording. Several other cars use related engines or different generations. The 037 and S4 add a modeled supercharger. Forests, villages and tunnels reflect the engine sound differently. The [co-driver](sounds/CODRIVER.md) uses a single set of recorded rally calls.

The four original sources are listed below. The full table documents all fifteen recordings and the processing used to prepare the loops.

- [Subaru Impreza STI · modified exhaust](https://commons.wikimedia.org/wiki/File:Subaru_Impreza_STI_with_modified_exhaust_-_engine_and_exhaust_sound_%28YouTube_7c4BSSRq3bo%29.opus) by Great Explorer · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) · `sounds/impreza.wav`
- [1985 Audi Sport Quattro S1](https://commons.wikimedia.org/wiki/File:Audi_Sport_Quattro_S1_%281985%29.ogg) by Edvvc · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) · `sounds/quattro.wav`
- [Mitsubishi Lancer Evolution VI](https://commons.wikimedia.org/wiki/File:Mitsubishi_Lancer_Evolution_VI_-_engine_and_exhaust_sound_%28YouTube_p2UANOqploM%29.opus) by prone · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) · `sounds/evo.wav`
- [Subaru WRX STI · Tomei exhaust](https://commons.wikimedia.org/wiki/File:Subaru_WRX_STI_with_Tomei_exhaust_-_engine_and_exhaust_sound_%28YouTube_t9X874j-g1E%29.opus) by Light Heart Media · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) · `sounds/wrx.wav`

The engine mix follows the displayed gear, speed and throttle. Throttle attack, timbre, shift cuts and overrun bursts vary between runs. Intake, road noise and shift transients are synthesized. The cockpit filters the exterior mix.

## Graphics

**Settings → Graphics quality** offers Performance, Balanced and High. Performance reduces pixel density, shadow and road texture resolution. High uses 2048 × 3072 road textures and captures the surrounding stage for paint and window reflections. Balanced uses the sky panorama and weather lighting. All three show suspension travel, hot discs, exhaust flames on shifts and lift-off and impact damage when damage is enabled. Daylight uses a reduced copy of [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) by Greg Zaal and Jarod Guest, [CC0](https://polyhaven.com/license). Dusk and night lighting are procedural.
