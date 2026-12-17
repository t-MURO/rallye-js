import { initLanguage, bindLanguage, translate } from "./language.js";
import { openWorkshop } from "./workshop.js";
import { createBroadcast, introCamera } from "./broadcast.js";
import { analysisReport } from "./telemetry.js";
import { stageInfo } from "./locations.js";
import {
  graphicsPicker,
  pixelRatio,
  bindGraphics,
  applyGraphics,
  reflectStage,
  runningGearEffects,
} from "./graphics.js";
import {
  wheelSettings,
  sampleWheel,
  wheelPanel,
  bindWheel,
  createWheelFeedback,
} from "./wheel-input.js";
import {
  setupSheet,
  bindTune,
  readTune,
  wheelReport,
  thermalWarning,
} from "./tuning.js";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "./style.css";
import { cockpit as cabin } from "./cockpit";
import * as T from "three";
import { detailedCar } from "./detailed";
import { createRadio } from "./voice.js";
import { gameAudio } from "./engine";
import { modelCredits } from "./credits";
import { soundCredits, radioCredits } from "./soundCredits";
import { cars } from "./garage.js";
import { flag, openGallery, moveInGallery } from "./gallery.js";
import { moveMenuFocus } from "./event-navigation.js";
import { buildCar } from "./car";
import { drivetrains, gearLabel } from "./drivetrain.js";
import { stages, makeStage } from "./stage";
import { resetVehicle, stepVehicle } from "./physics";
import { createNotes } from "./notes";
import { rivalTargets, signedGap } from "./split-targets.js";
import { createTiming, format } from "./timing";
import { createRaceCamera, views } from "./camera";
import { escapeText } from "./event-panel.js";
import { createEvents } from "./events.js";
import { rememberRun } from "./board-client.js";
import { beginWear, snapshotWear, wearIndicator, jobs } from "./service.js";
import { createChampionship } from "./championship";
import { createReplay } from "./replay";
import { createWeather } from "./weather";
import {
  samplePad,
  startController,
  navigateDialog,
  moveDialogFocus,
} from "./controls";
import { createShifter } from "./shifting";
import {
  preferences,
  resultsPanel,
  standings,
  setupPanel,
  bindSetup,
} from "./event-ui";
const $ = (id) => document.getElementById(id),
  renderer = new T.WebGLRenderer({ antialias: true }),
  camera = new T.PerspectiveCamera(43, 1, 0.04, 850);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
$("world").append(renderer.domElement);
$("hud").insertAdjacentHTML("afterbegin", cabin);
let stage = 0,
  vehicle = 0,
  course,
  car,
  state = "menu",
  view = 0,
  sound = true;
let keys = {},
  notes,
  clock,
  splitTargets,
  splitUntil = 0,
  vehicleReady;
let broadcast,
  weather,
  replay,
  rally,
  startingDamage = 0,
  ghostEnabled = true;
let conditions = "Clear",
  daylight = "Day",
  steeringZone = 0.12,
  pedalZone = 0.05;
let landing = 0,
  impact = 0;
let damagePreference = false;
const body = { damageEnabled: false, manual: false, tires: "Auto" };
let outing,
  finishAt,
  season,
  opponent,
  eventId = "open",
  previousSelection,
  finishedRun;
const events = createEvents({
  dialog,
  select: selection,
  launch: enterEvent,
  quick: championshipIntro,
  home,
  watch: watchReplay,
});
const cockpit = {
  fov: 74,
  seatHeight: 0,
  seatReach: 0,
  showHands: true,
  noteLead: 3.5,
  nextNotes: true,
  spoken: false,
};
const settingsKey = "rallye-cockpit-1";
try {
  const saved = JSON.parse(localStorage.getItem(settingsKey));
  for (const key of ["showHands", "nextNotes", "spoken"]) {
    if (typeof saved?.[key] === "boolean") cockpit[key] = saved[key];
  }
  for (const [key, min, max] of [
    ["fov", 55, 95],
    ["seatHeight", -5, 5],
    ["seatReach", -8, 8],
    ["noteLead", 1.5, 5.5],
  ]) {
    if (Number.isFinite(saved?.[key]))
      cockpit[key] = T.MathUtils.clamp(saved[key], min, max);
  }
} catch {
  /* Storage is optional when opening the standalone file. */
}
const padKeys = {};
const wheelConfig = wheelSettings();
const feedback = createWheelFeedback();
let previewWheel;
const inputs = { shift: 0 };
const shifter = createShifter((direction) => {
  if (state === "race" && !clock.waiting && body.manual)
    inputs.shift = direction;
});
function discardReplay() {
  replay?.dispose();
  replay = undefined;
}
const cameraRig = createRaceCamera(camera);
const audio = gameAudio();
const radio = createRadio(audio.context);
const loading = $("loading");
const nextPaint = () =>
  new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)),
  );
async function loadStage(index, variant = 0, reverse = false) {
  const previous = $("menu").contains(document.activeElement)
    ? document.activeElement
    : null;
  $("menu").inert = true;
  loading.hidden = false;
  loading.classList.remove("ready");
  $("loadStage").textContent = stageInfo(
    (index + stages.length) % stages.length,
    variant,
  ).country;
  $("loadPhase").textContent = "Loading stage";
  await nextPaint();
  changeStage(index, variant, reverse);
  $("loadPhase").textContent = "Loading car";
  await vehicleReady;
  resize();
  await nextPaint();
  loading.classList.add("ready");
  await Promise.all(
    loading.getAnimations().map((anim) => anim.finished.catch(() => {})),
  );
  loading.hidden = true;
  $("menu").inert = false;
  previous?.focus({ preventScroll: true });
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(innerWidth, innerHeight);
  camera.updateProjectionMatrix();
  if (state !== "replay" && state !== "workshop") render();
}
function applyConditions() {
  weather.configure(conditions, daylight);
  sampleConditions(0);
  $("conditions").textContent = conditions + " · " + daylight;
}
function sampleConditions(distance) {
  if (conditions === "Dynamic") weather.sample(distance);
  course.weather = weather.current ?? conditions;
  course.grip = course.baseGrip * weather.grip;
  course.wetness = weather.wetness;
  course.snowfall = weather.snow ?? Number(conditions === "Snow");
}
function stageSetup() {
  dialog(
    "STAGE SETUP",
    setupPanel(course, conditions, daylight, body.manual, body.tires) +
      setupSheet(vehicle, cars[vehicle][0]),
    [
      [
        "Apply",
        () => {
          applyTune();
          conditions = $("weather").value;
          daylight = $("daylight").value;
          body.manual = $("gearbox").value === "Manual";
          body.tires = $("tires").value;
          const variant = $("route").selectedIndex;
          const reverse = $("direction").value === "Reverse";
          $("modal").close();
          if (variant !== course.variant || reverse !== course.reverse) {
            loadStage(stage, variant, reverse);
          } else {
            applyConditions();
            render();
          }
        },
      ],
      ["Cancel", () => $("modal").close()],
    ],
  );
  bindSetup(course);
  const applyTune = bindTune(vehicle);
}
const icon = (path) => '<svg viewBox="0 0 24 24">' + path + "</svg>";
function changeStage(i, variant, reverse) {
  stage = (i + stages.length) % stages.length;
  if (course) {
    discardReplay();
    weather.dispose();
    course.scene.remove(car);
    course.sun.shadow.dispose();
    const resources = new Set();
    course.scene.traverse((o) => {
      if (o.geometry) resources.add(o.geometry);
      if (o.material?.map) resources.add(o.material.map);
      if (o.material) resources.add(o.material);
    });
    for (const resource of resources) resource.dispose();
  }
  course = makeStage(stage, variant, reverse);
  course.baseGrip = course.grip;
  weather = createWeather(course, course.biome);
  applyGraphics(course);
  notes = createNotes(course, radio);

  const { country, name: track, surface: type, km: len } = course;
  $("country").textContent = country.toUpperCase();
  $("track").textContent = track + (course.reverse ? " · Reverse" : "");
  $("flag").innerHTML = flag(course.character.flag);
  $("countryCount").textContent =
    String(stage + 1).padStart(2, "0") + " / " + stages.length;
  $("stats").innerHTML =
    "<span>" +
    icon('<path d="M4 20 9 4m11 16L15 4m-3 0v3m0 4v3m0 4v2"/>') +
    len.toFixed(2) +
    " km</span><span>" +
    icon('<path d="m2 17 4-6 4 6Zm8 0 5-9 7 9ZM7 6h1m11-2h1M3 20h18"/>') +
    type +
    "</span><span>" +
    icon(
      '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
    ) +
    '<span id="conditions"></span></span>';
  applyConditions();
  changeCar(vehicle);
}
let requestId = 0;
let previewAngle = 0;
const turntable = $("turntable");
let drag;
turntable.onpointerdown = (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  turntable.setPointerCapture(event.pointerId);
  drag = { x: event.clientX, angle: previewAngle };
};
turntable.onpointermove = (event) => {
  if (
    !drag ||
    !turntable.hasPointerCapture(event.pointerId) ||
    state !== "menu"
  )
    return;
  previewAngle =
    drag.angle +
    ((event.clientX - drag.x) * Math.PI * 2) / turntable.clientWidth;
  render();
};
turntable.onlostpointercapture = () => {
  drag = null;
};
turntable.ondblclick = () => {
  previewAngle = 0;
  render();
};
turntable.onkeydown = (event) => {
  if (event.key === "ArrowLeft") previewAngle -= Math.PI / 12;
  else if (event.key === "ArrowRight") previewAngle += Math.PI / 12;
  else if (event.key === "Home") previewAngle = 0;
  else return;
  event.preventDefault();
  render();
};
function removeCar() {
  if (car) {
    course.scene.remove(car);
    if (!car.userData.detailed)
      car.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
  }
}
function changeCar(i) {
  const id = ++requestId;
  $("model").dataset.quality = "loading";
  vehicle = (i + cars.length) % cars.length;
  const requested = vehicle;
  $("start").disabled = true;
  // Leave the previous paintwork on screen while the selected GLB loads.
  // The procedural fallback is only built when the asset actually fails.
  vehicleReady = detailedCar(requested, renderer)
    .catch((err) => {
      if (id !== requestId) return;
      console.warn("Detailed model unavailable", err);
      return buildCar(requested);
    })
    .then((model) => {
      if (id !== requestId) return;
      removeCar();
      car = model;
      for (const pivot of car.userData.wheels) pivot.rotation.set(0, 0, 0);
      course.scene.add(car);
      $("model").dataset.quality = car.userData.detailed
        ? "detailed"
        : "fallback";
      reset(0);
      render();
      $("start").disabled = false;
    });
  const [name, year, hp, weight] = cars[vehicle];
  $("model").textContent = name;
  const { gears, frontShare } = drivetrains[vehicle];
  const layout = frontShare === 0 ? "RWD" : frontShare === 1 ? "FWD" : "AWD";
  $("era").textContent =
    year +
    "  /  " +
    cars[vehicle][6] +
    "  ·  " +
    String(vehicle + 1).padStart(2, "0") +
    "/" +
    cars.length;
  $("spec").innerHTML =
    `${hp} hp · ${layout} · <span class="ratios">${gears.length}-spd · </span>${weight.toLocaleString("en-US")}&nbsp;kg`;
  $("hood").setAttribute(
    "fill",
    "#" + cars[vehicle][4].toString(16).padStart(6, "0"),
  );
}
function reset(pos, recovering = false) {
  inputs.shift = 0;
  landing = impact = 0;
  notes.cancel();
  resetVehicle(body, course, car, vehicle, pos, recovering);
  cameraRig.reset();
}
function render(dt = 0, cameraView = view) {
  if (!car || state === "replay" || state === "workshop") return;
  const { X, d, v, steer, angle, height, pitch, roll } = body;
  const { scene, y, dome, mountains } = course;
  let menu = state === "menu",
    narrow = camera.aspect < 1;
  const point = course.route.point(d, X);
  car.position.set(point.x, height + 0.012, point.z);
  car.rotation.order = "YXZ";
  car.rotation.set(
    menu ? 0 : pitch,
    menu ? previewAngle : angle,
    menu ? 0 : roll,
  );
  const driver = car.userData.driver;
  const inside = !menu && cameraView === 1;
  body.raceTime = menu ? 0 : clock.elapsed;
  body.lights = weather.lights;
  body.wipers = weather.wipers;
  body.night = course.inTunnel?.(d)
    ? 1
    : daylight === "Night"
      ? 1
      : daylight === "Dusk"
        ? 0.5
        : 0;
  body.showHands = cockpit.showHands;
  body.seatHeight = cockpit.seatHeight;
  body.seatReach = cockpit.seatReach;
  driver?.update(inside, steer, v, body.rpm, body.gear, body, dt);
  $("hud").classList.toggle("inside", inside && !driver);
  $("hud").classList.toggle("driver", inside && !!driver);
  car.visible = menu || (cameraView !== 3 && (!inside || !!driver));
  car.updateMatrixWorld(true);
  car.userData.brakeLight.emissiveIntensity =
    !menu && (keys.KeyS || keys.ArrowDown || padKeys.brake) ? 2 : 0.12;
  if (menu) {
    const k = narrow ? 0.95 : Math.max(0.89, 1.47 / camera.aspect);
    camera.position.set(-5.45 * k, 1.91 * k, -6.32 * k);
    camera.lookAt(
      narrow ? 0 : 1.34,
      narrow ? 1.65 * k : 0.77 * k,
      narrow ? 0 : -1.05,
    );
    camera.fov = narrow
      ? (2 * Math.atan(0.425 / camera.aspect) * 180) / Math.PI
      : 39;
  } else {
    cameraRig.update(cameraView, body, car, course, dt, cockpit.fov);
    if (
      cameraView === 0 &&
      state === "race" &&
      clock.waiting &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      introCamera(camera, course, car, clock.countdownElapsed);
  }
  camera.updateProjectionMatrix();
  dome.position.copy(camera.position);
  mountains.position.copy(camera.position);
  course.startLights(state === "race" ? clock.signal : "", d);
  course.update(d, performance.now() / 1000);
  course.sun.position.set(point.x - 22, y(d) + 30, point.z - 16);
  course.sun.target.position.set(point.x, y(d), point.z);
  if (state === "race") replay.ghost(clock.elapsed, ghostEnabled || !!opponent);
  weather.update(dt, body, car, camera, cameraView, state);
  if ($("lights").ariaPressed !== String(weather.lights))
    $("lights").ariaPressed = String(weather.lights);
  if ($("wipers").ariaPressed !== String(weather.wipers))
    $("wipers").ariaPressed = String(weather.wipers);
  runningGearEffects(car, body, dt, state === "race", sound ? audio.flash : 0);
  if (!inside) reflectStage(renderer, course, car, performance.now());
  if (inside) driver?.mirror?.(renderer, scene);
  renderer.render(scene, camera);
}
function toggleView() {
  view = (view + 1) % views.length;
  cameraRig.reset();
  $("mode").textContent = views[view];
  render();
}
function soundIcon() {
  $("audio").innerHTML = icon(
    '<path d="M3 9h4l5-4v14l-5-4H3Z"/>' +
      (sound
        ? '<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>'
        : '<path d="m16 9 6 6m0-6-6 6"/>'),
  );
}
function run() {
  $("modal").close();
  $("menu").hidden = true;
  $("hud").hidden = false;
  state = "race";
  if (sound) audio.play(vehicle);
  if (cockpit.spoken) radio.prepare();
  // Build the live instruments, windshield and rear-view shaders before
  // releasing the car. Both draws happen in one paint, so only the chosen
  // camera is presented. A resume with the clock running skips this work.
  if (clock.waiting && view !== 1 && car.userData.driver) render(0, 1);
  render();
  last = performance.now();
  frame = requestAnimationFrame(loop);
}
function selection() {
  return {
    stage,
    variant: course.variant,
    reverse: course.reverse,
    conditions,
    daylight,
    vehicle,
    tires: body.tires,
    manual: body.manual,
    event: eventId,
  };
}

async function prepareEvent(setup) {
  discardReplay();
  $("modal").close();
  $("hud").hidden = true;
  $("menu").hidden = false;
  state = "menu";
  vehicle = setup.vehicle;
  conditions = setup.conditions;
  daylight = setup.daylight;
  body.manual = setup.manual ?? previousSelection?.manual ?? false;
  body.tires = setup.tires ?? previousSelection?.tires ?? "Auto";
  await loadStage(setup.stage, setup.variant, setup.reverse);
}

async function enterEvent(setup, ghost, activeSeason) {
  if (!loading.hidden) return;
  previousSelection ??= selection();
  outing = setup.outing;
  season = activeSeason;
  opponent = ghost;
  eventId = setup.event ?? "open";
  rally = undefined;
  startingDamage = 0;
  await prepareEvent(setup);
  start();
}
function raceCaption() {
  const caption = raceDescription();
  return season?.lobby || opponent ? caption : translate(caption);
}
function raceDescription() {
  if (season?.lobby) return season.caption();
  if (outing) return outing.caption;
  if (season)
    return `SS ${season.index + 1}/${season.rounds.length} · Target ${format(season.target)}`;
  if (rally) return `SS ${stage + 1}/${stages.length} · ${stages[stage][0]}`;
  if (opponent) return `${opponent.name} · ${format(opponent.timeMs / 1000)}`;
  if (eventId !== "open")
    return eventId.startsWith("daily-")
      ? "Daily challenge"
      : "Weekly challenge";
  return "";
}

function start() {
  if ($("start").disabled) return;
  discardReplay();
  weather.reset();
  sampleConditions(0);
  finishAt = outing?.finishAt ?? course.len;
  if (!rally) body.damageEnabled = damagePreference;
  body.tune = readTune(vehicle, season?.lobby ? "lobby" : eventId);
  reset(0);
  beginWear(
    body,
    season?.wear ?? outing?.wear,
    !!outing?.series ||
      !!season ||
      eventId !== "open" ||
      (!rally && body.damageEnabled),
  );
  if (rally) body.damage = startingDamage;
  finishedRun = undefined;
  const scope = outing?.practice
    ? "-practice-" + finishAt
    : eventId === "open"
      ? ""
      : "-" + eventId;
  replay = createReplay(
    course,
    car,
    course.id + "-" + vehicle + scope,
    opponent,
  );
  splitTargets =
    season && !season.lobby
      ? rivalTargets(course, season.target, conditions, stages[stage][4])
      : replay.opponentSplits;
  clock = createTiming(
    stage,
    vehicle,
    finishAt,
    outing?.practice ? null : window,
    "v3-" + replay.signature + scope,
  );
  replay.record(0, body);
  $("round").textContent = raceCaption();
  $("damage").textContent = "";
  shifter.update(body);
  splitUntil = 0;
  $("split").textContent =
    $("note").textContent =
    $("noteQueue").textContent =
      "";
  $("note").removeAttribute("data-danger");
  $("time").textContent = format(0);
  $("progress").firstChild.style.width = "0%";
  $("countdown").textContent = translate(clock.signal);
  $("countdown").removeAttribute("data-go");
  run();
}
function home() {
  if (season?.lobby) season.leave();
  discardReplay();
  const saved = previousSelection;
  outing = season = opponent = previousSelection = finishedRun = undefined;
  eventId = "open";
  beginWear(body, null, false);
  rally = undefined;
  startingDamage = 0;
  weather.reset();
  state = "menu";
  $("modal").close();
  $("menu").hidden = false;
  $("hud").hidden = true;
  if (saved) return prepareEvent(saved);
  reset(0);
  render();
}

function dialog(title, content, options, cancel = cancelDialog) {
  inputs.shift = 0;
  keys = {};
  audio.stop();
  notes.cancel();
  const m = $("modal");
  m.oncancel = (e) => {
    e.preventDefault();
    cancel();
  };
  m.innerHTML = "<h2>" + title + "</h2>" + content;
  options.forEach(([label, action]) => {
    let b = document.createElement("button");
    b.textContent = label;
    b.onclick = action;
    m.append(b);
  });
  if (!m.open) m.showModal();
  else
    m.querySelector(
      "button:enabled, select:enabled, input:enabled:not([hidden])",
    )?.focus({ preventScroll: true });
  m.scrollTop = 0;
}
function pause() {
  if (state !== "race") return;
  cancelAnimationFrame(frame);
  state = "paused";
  feedback.stop();
  pauseMenu();
}
function pauseMenu() {
  const condition = body.wear
    ? jobs
        .map(
          (job) =>
            `<span>${job.label} <strong>${Math.ceil((job.key === "damage" ? body.damage : body.wear[job.key]) * 100)}%</strong></span>`,
        )
        .join("")
    : "";
  dialog(
    "PAUSED",
    (body.wear
      ? `<p>${cars[vehicle][0]} · +${clock.penalties}s penalties</p>
    <div class="wearReport">${condition}</div>
    <p class="hint">Wear and damage remain after a reset. ${season?.lobby ? "The live clock continues while paused. Leaving retires your entry." : season ? "Your season saves after each stage. Leaving restarts this stage." : "Restart the stage for a fresh car."}</p>`
      : `<p>Damage ${body.damageEnabled ? Math.ceil(body.damage * 100) + "%" : "off"} · Reset penalties +${clock.penalties}s</p>
  ${body.damageEnabled ? '<p class="hint">Damage reduces power, steering and braking. Resetting keeps damage.</p>' : ""}${rally ? standings(rally, stages) : ""}`) +
      wheelReport(body),
    [
      ["Resume", run],
      ["Settings", openSettings],
      ...(outing?.recce
        ? [
            [
              "Edit pace notes",
              () =>
                events.editNotes(course, body.d, () => {
                  notes = createNotes(course, radio);
                  run();
                }),
            ],
          ]
        : []),
      ...(season?.lobby ? [] : [["Restart stage", start]]),
      [
        season
          ? "Exit to main menu"
          : rally
            ? "Leave championship"
            : "Main menu",
        home,
      ],
    ],
  );
  $("modal").querySelector("button").focus();
}
function championshipIntro() {
  if ($("start").disabled) return;
  const entry = createChampionship(stages.length);
  dialog(
    "CHAMPIONSHIP",
    `<p>${cars[vehicle][0]} · ${conditions} · ${daylight}</p>
   ${standings(entry, stages)}
   <p class="hint">${stages.length} stages, one car. ${damagePreference ? "Damage carries over. Between stages, repair for up to 20 seconds or keep your time and drive with reduced performance." : "Vehicle damage is off."}</p>`,
    [
      [
        "Start championship",
        () => {
          body.damageEnabled = damagePreference;
          rally = entry;
          nextRound(false);
        },
      ],
      ["Back", events.hub],
    ],
  );
}
async function nextRound(repair) {
  if (repair) rally.repair();
  startingDamage = rally.damage;
  $("modal").close();
  $("hud").hidden = true;
  discardReplay();
  state = "menu";
  await loadStage(rally.results.length);
  start();
}
function finish() {
  audio.stop();
  keys = {};
  notes.cancel();
  replay.finish(!outing?.practice && clock.best === clock.elapsed);
  if (outing) outing.finish(clock.elapsed, snapshotWear(body));
  else if (season)
    season.finish(clock.elapsed, clock.penalties, snapshotWear(body), {
      sectors: clock.sectors,
      targets: splitTargets,
    });
  else if (rally)
    rally.finish(stage, clock.elapsed, clock.penalties, body.damage);
  else {
    finishedRun = {
      ...selection(),
      version: 1,
      name: "You",
      timeMs: Math.round(clock.elapsed * 1000),
      penalties: clock.penalties,
      signature: replay.signature,
      trace: replay.trace(),
    };
    rememberRun(finishedRun);
  }
  watchReplay();
}
function watchReplay() {
  $("modal").close();
  $("hud").hidden = true;
  $("cinema").hidden = false;
  state = "replay";
  car.userData.driver?.update(false, 0, 0);
  weather.reset(true);
  broadcast = createBroadcast(replay, course, car, camera, renderer);
  const begin = performance.now();
  let prev = begin;
  function show(now) {
    if (state !== "replay") return;
    if (!broadcast.update(Math.max(0, (now - prev) / 1000))) return results();
    course.update(replay.playback.d, replay.playback.time);
    weather.update(
      broadcast.delta,
      { ...body, ...replay.playback },
      car,
      camera,
      0,
      state,
    );
    prev = now;
    renderer.render(course.scene, camera);
    frame = requestAnimationFrame(show);
  }
  show(begin);
}
function results() {
  if (state !== "replay") return;
  state = "finished";
  cancelAnimationFrame(frame);
  $("cinema").hidden = true;
  broadcast?.dispose();
  broadcast = undefined;
  replay.restore();
  render();
  showResults();
}
function showResults() {
  renderResults();
  const panel = $("modal");
  const controls =
    panel.querySelector(".eventActions") ??
    panel.querySelector(":scope > button");
  if (controls && !panel.querySelector(".analysisReport"))
    controls.insertAdjacentHTML(
      "beforebegin",
      analysisReport(replay.samples, finishAt, clock.sectors),
    );
}
function renderResults() {
  if (outing) return outing.results();
  if (season) return events.sessionResults(season);
  const options = [];
  if (!rally)
    options.push(
      ["Race again", start],
      [
        "Leaderboard & ghost",
        () => events.board(finishedRun, showResults, finishedRun),
      ],
    );
  else if (!rally.complete) {
    const next = stages[stage + 1][0];
    options.push(["Continue to " + next, () => nextRound(false)]);
    if (rally.damage > 0)
      options.push([
        `Repair & continue · +${rally.repairCost}s`,
        () => nextRound(true),
      ]);
  }
  options.push(
    ["Watch replay", watchReplay],
    [rally && !rally.complete ? "Leave championship" : "Main menu", home],
  );
  const gap = opponent
    ? (Math.round(clock.elapsed * 1000) - opponent.timeMs) / 1000
    : null;
  const versus = opponent
    ? `<p class="ghostGap">Ghost · <bdi translate="no">${escapeText(opponent.name)}</bdi> · ${signedGap(gap, 3)} s</p>`
    : "";
  dialog(
    rally?.complete ? "CHAMPIONSHIP FINISH" : "STAGE FINISH",
    `<p>${course.name}${course.reverse ? " · Reverse" : ""} · ${cars[vehicle][0]}</p>${versus}${resultsPanel(clock, body.wear || body.damageEnabled ? body.damage : null, splitTargets)}${rally ? standings(rally, stages) : ""}`,
    options,
  );
}
function recover() {
  const damage = body.damage;
  reset(Math.max(0, body.d), true);
  body.damage = damage;
  clock.penalty();
  replay.record(clock.elapsed, body);
  $("split").textContent = translate("RESET  +3 s");
  $("split").dataset.delta = "behind";
  splitUntil = clock.elapsed + 2;
}
function physics(dt) {
  if (conditions === "Dynamic") sampleConditions(body.d);
  const falling = body.airborne ? Math.max(0, -body.heave) : 0;
  if (stepVehicle(body, course, car, vehicle, inputs, dt)) recover();
  if (outing?.recce) body.v = Math.min(body.v, 80 / 3.6);
  inputs.shift = 0;
  if (!body.airborne) landing = Math.max(landing, Math.min(1, falling / 6));
  impact = Math.max(impact, body.impact || 0);
  body.brakeInput = inputs.KeyS || inputs.ArrowDown ? 1 : (inputs.brake ?? 0);
  const split = clock.update(dt, body.d);
  replay.record(clock.elapsed, body);
  if (!split) return;
  const { number, duration } = split;
  const delta = splitTargets
    ? clock.elapsed - splitTargets[number - 1]
    : split.delta;
  const comparison = delta === null ? "" : `  ${signedGap(delta)} s`;
  $("split").textContent = `S${number}  ${format(duration)}${comparison}`;
  $("split").dataset.delta =
    delta === null || Math.abs(delta) < 0.005
      ? ""
      : delta < 0
        ? "ahead"
        : "behind";
  splitUntil = clock.elapsed + 3;
}
let last = 0,
  frame = 0;
function loop(now) {
  if (state !== "race") return;
  const elapsed = Math.max(0, (now - last) / 1000);
  last = now;
  let dt = Math.min(
    0.1,
    season?.lobby
      ? season.advance(clock, elapsed, body.d)
      : clock.advance(elapsed),
  );
  for (const key of [
    "KeyA",
    "ArrowLeft",
    "KeyD",
    "ArrowRight",
    "KeyW",
    "ArrowUp",
    "KeyS",
    "ArrowDown",
    "Space",
  ])
    inputs[key] = keys[key] || padKeys[key];
  inputs.axis = padKeys.axis;
  inputs.brake = padKeys.brake;
  inputs.throttle = padKeys.throttle;
  while (dt > 0 && body.d < finishAt) {
    const step = Math.min(0.01, dt);
    physics(step);
    dt -= step;
  }
  const { v, d, steer, slip } = body;
  const inside = view === 1;
  $("countdown").textContent = translate(clock.signal);
  $("countdown").toggleAttribute("data-go", !clock.waiting);
  if (clock.elapsed >= splitUntil) $("split").textContent = "";
  audio.update({
    speed: v,
    drive: body.throttle,
    gear: body.gear,
    rpm: body.rpm,
    shiftTimer: body.shiftTimer,
    limiter: body.limiter,
    inside,
    speaking: radio.playing,
    rain: course.inTunnel?.(d) ? 0 : weather.rain,
    wetness: course.inTunnel?.(d) ? 0 : course.wetness,
    water: !!course.inWater?.(d),
    wipers: weather.wipers,
    slip,
    rearLock: body.rearLock,
    surface: course.biome,
    tunnel: !!course.inTunnel?.(d),
    village: !!course.inVillage?.(d),
    forest: ["Finland", "Sweden", "Japan", "Wales", "Germany"].includes(
      course.country,
    ),
    corners: body.corners,
    heave: body.heave,
    differential: body.tune?.lock,
    gearing: body.tune?.gearing,
    landing,
    impact,
    airborne: body.airborne,
  });
  landing = impact = 0;
  $("damage").textContent = translate(
    thermalWarning(body) || wearIndicator(body),
  );
  if (inside) {
    $("wheel").setAttribute("transform", "rotate(" + -steer * 94 + " 460 685)");
    $("digital").textContent =
      gearLabel(body.gear) + "  " + Math.round(Math.abs(v) * 3.6);
  }
  $("time").textContent = format(clock.elapsed);
  $("progress").firstChild.style.width =
    T.MathUtils.clamp((100 * d) / finishAt, 0, 100) + "%";
  shifter.update(body);
  const forward = v * Math.cos(body.angle + slip - course.yaw(d));
  if (forward < -2 && !clock.waiting) {
    notes.cancel();
    $("note").textContent = translate("WRONG WAY");
  } else {
    $("note").textContent = clock.waiting
      ? ""
      : translate(
          notes.update(
            d,
            forward,
            cockpit.spoken,
            cockpit.noteLead,
            season?.noteLeadBonus,
          ),
        );
  }
  $("note").toggleAttribute(
    "data-danger",
    !!notes.current?.danger || forward < -2,
  );
  const queued =
    cockpit.nextNotes && notes.current
      ? notes.queue.map((call) => translate(call)).join("   /   ")
      : "";
  if ($("noteQueue").textContent !== queued)
    $("noteQueue").textContent = queued;
  render(elapsed);
  if (d >= finishAt) finish();
  else frame = requestAnimationFrame(loop);
}
$("settings").onclick = openSettings;
function openSettings() {
  function done() {
    previewWheel = undefined;
    if (state === "paused") pauseMenu();
    else $("modal").close();
  }
  dialog(
    "SETTINGS",
    preferences +
      graphicsPicker +
      wheelPanel +
      modelCredits +
      soundCredits +
      radioCredits,
    [["Done", done]],
    done,
  );
  bindLanguage(() => {
    if (state === "paused" && !opponent)
      $("round").textContent = raceCaption();
  });
  bindGraphics(course, resize);
  previewWheel = bindWheel(wheelConfig);
  $("ghost").checked = ghostEnabled;
  $("ghost").onchange = (e) => (ghostEnabled = e.target.checked);
  function range(id, label, value, onChange) {
    const field = $(id);
    field.value = Math.round(100 * value);
    field.oninput = () => {
      $(label).textContent = field.value + "%";
      onChange(Number(field.value) / 100);
    };
    field.oninput();
  }
  range("steerZone", "steerPercent", steeringZone, (v) => (steeringZone = v));
  range("pedalZone", "brakePercent", pedalZone, (v) => (pedalZone = v));
  function save() {
    try {
      localStorage.setItem(settingsKey, JSON.stringify(cockpit));
    } catch {}
  }
  for (const key of ["showHands", "spoken", "nextNotes"]) {
    $(key).checked = cockpit[key];
    $(key).onchange = (e) => {
      cockpit[key] = e.target.checked;
      if (key === "spoken" && cockpit.spoken) radio.prepare();
      save();
    };
  }
  $("spoken").disabled = !window.AudioContext;
  for (const [key, label, unit] of [
    ["fov", "degrees", "°"],
    ["noteLead", "leadSeconds", " s"],
    ["seatHeight", "heightCm", " cm"],
    ["seatReach", "reachCm", " cm"],
  ]) {
    const field = $(key);
    field.value = cockpit[key];
    const display = () => {
      cockpit[key] = Number(field.value);
      $(label).textContent =
        (unit === " cm" && cockpit[key] > 0 ? "+" : "") + field.value + unit;
    };
    display();
    field.oninput = () => {
      display();
      save();
    };
  }
  const damage = $("damageEnabled");
  if (state === "paused") damage.before("· next run ");
  damage.checked = damagePreference;
  damage.onchange = () => (damagePreference = damage.checked);
  $("sound").checked = sound;
  $("sound").onchange = (e) => {
    sound = e.target.checked;
    soundIcon();
  };
}
$("audio").onclick = () => {
  sound = !sound;
  soundIcon();
};
function cancelDialog() {
  if (events.back()) return;
  if (state === "menu" && $("modal").querySelector(".rounds"))
    return events.hub();
  if (state === "paused") run();
  else if (state === "finished") home();
  else $("modal").close();
}
$("skip").onclick = results;
function openEvents() {
  if (!$("start").disabled && loading.hidden) events.hub();
}
$("championship").onclick = openEvents;
$("countryPicker").onclick = () =>
  openGallery(dialog, "country", stage, (i) => {
    if (i !== stage) loadStage(i);
  });
$("garage").onclick = () => {
  openGallery(dialog, "vehicle", vehicle, (i) => {
    if (i !== vehicle) changeCar(i);
  });
  const button = document.createElement("button");
  button.id = "inspectCar";
  button.textContent = "Inspect car";
  button.title = "Open " + cars[vehicle][0] + " in the 3D workshop";
  $("modal").querySelector(".filters").append(button);
  button.onclick = async () => {
    button.disabled = true;
    await vehicleReady;
    if (!button.isConnected || !$("modal").open) return;
    $("modal").close();
    $("menu").hidden = true;
    state = "workshop";
    keys = {};
    const restore = () => {
      state = "menu";
      $("menu").hidden = false;
      resize();
      $("garage").focus({ preventScroll: true });
    };
    try {
      openWorkshop({ car, vehicle, renderer, onClose: restore });
    } catch (error) {
      restore();
      throw error;
    }
  };
};
$("setup").onclick = $("track").onclick = stageSetup;
$("lights").onclick = () => weather.toggleLights();
$("wipers").onclick = () => weather.toggleWipers();
$("prev").onclick = () => loadStage(stage - 1);
$("next").onclick = () => loadStage(stage + 1);
$("left").onclick = () => changeCar(vehicle - 1);
$("right").onclick = () => changeCar(vehicle + 1);
$("view").onclick = $("swap").onclick = toggleView;
$("pause").onclick = pause;
$("start").onclick = start;
let fullscreenNotice;
async function toggleFullscreen() {
  const root = document.documentElement;
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      await (document.exitFullscreen ?? document.webkitExitFullscreen).call(
        document,
      );
    } else {
      await (root.requestFullscreen ?? root.webkitRequestFullscreen).call(root);
    }
    $("fullscreenNotice").hidden = true;
  } catch {
    $("fullscreenNotice").hidden = false;
    clearTimeout(fullscreenNotice);
    fullscreenNotice = setTimeout(
      () => ($("fullscreenNotice").hidden = true),
      4000,
    );
  }
}
onkeydown = (e) => {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
  // Repeated native dialog dismissals can become non-cancelable in Chrome.
  // Route Escape through the same back action as the controller.
  if ($("modal").open && e.key === "Escape") {
    e.preventDefault();
    if (!e.repeat)
      $("modal").dispatchEvent(new Event("cancel", { cancelable: true }));
    return;
  }
  const arrow = e.key.startsWith("Arrow");
  if (
    e.target.matches?.("input[type=text]") &&
    !["ArrowUp", "ArrowDown"].includes(e.key)
  )
    return;
  if (e.code === "KeyF") {
    e.preventDefault();
    if (!e.repeat) toggleFullscreen();
    return;
  }
  if (!loading.hidden || state === "workshop") return;
  if ($("modal").open) {
    if (arrow) {
      e.preventDefault();
      if (!moveInGallery(document.activeElement, e.key))
        moveDialogFocus($("modal"), e.key);
    } else if (e.key === "Enter" && e.target.type === "checkbox") {
      e.preventDefault();
      if (!e.repeat) e.target.click();
    }
    return;
  }
  if (state === "menu" && arrow) {
    e.preventDefault();
    moveMenuFocus($("menu"), e.key);
    return;
  }
  if (state === "replay") {
    if (
      e.code !== "Escape" &&
      e.target.closest?.("#cinema :is(button,input,select)")
    )
      return;
    if (!e.repeat && ["Space", "Enter", "Escape"].includes(e.code)) {
      e.preventDefault();
      results();
    }
    return;
  }
  if (state === "menu" && e.code === "Space" && e.target.tagName === "BUTTON")
    return;
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === "KeyC") toggleView();
  if (state === "race") {
    if (e.code === "Escape") {
      e.preventDefault();
      pause();
    }
    if (e.code === "KeyL") weather.toggleLights();
    if (e.code === "KeyV") weather.toggleWipers();
    if (e.code === "KeyR" && !clock.waiting) recover();
  } else if (
    state === "menu" &&
    e.code === "Enter" &&
    document.activeElement === document.body
  )
    start();
};
onkeyup = (e) => (keys[e.code] = false);
onblur = () => {
  keys = {};
  pause();
};
for (let b of document.querySelectorAll("[data-key]")) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    keys[b.dataset.key] = true;
  };
  b.onlostpointercapture = () => (keys[b.dataset.key] = false);
}
startController(
  (pad, previous, isWheel) => {
    const showPad = pad && !isWheel;
    if ($("padHelp").hidden !== !showPad)
      $("padHelp").hidden = $("padRace").hidden = !showPad;
    if (
      isWheel &&
      wheelConfig.rumble &&
      state === "race" &&
      !clock.waiting &&
      document.hasFocus() &&
      !document.hidden
    )
      feedback.update(pad, body, performance.now());
    else feedback.stop();
    if (!pad) {
      padKeys.axis = padKeys.throttle = padKeys.brake = 0;
      padKeys.Space = false;
      return [];
    }
    const { axis, throttle, brake, hand, pressed, buttons } = isWheel
      ? sampleWheel(pad, previous, wheelConfig, pedalZone)
      : samplePad(pad, previous, steeringZone, pedalZone);
    Object.assign(padKeys, { axis, throttle, brake, Space: hand });
    if (!loading.hidden || !document.hasFocus()) return buttons;
    if (isWheel) {
      if (state === "race" && pressed(12)) shifter.shift(1);
      else if (state === "race" && pressed(13)) shifter.shift(-1);
      return buttons;
    }
    if ($("modal").open) {
      const dir = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].find(
        (_, i) => pressed(i + 12),
      );
      if (!dir || !moveInGallery(document.activeElement, dir))
        navigateDialog($("modal"), pressed, dir);
    } else if (state === "menu") {
      if (pressed(14)) loadStage(stage - 1);
      else if (pressed(15)) loadStage(stage + 1);
      else if (pressed(4)) changeCar(vehicle - 1);
      else if (pressed(5)) changeCar(vehicle + 1);
      else if (pressed(12)) $("countryPicker").click();
      else if (pressed(13)) $("garage").click();
      else if (pressed(2)) stageSetup();
      else if (pressed(3)) openEvents();
      else if (pressed(0) || pressed(9)) start();
      else if (pressed(8)) $("settings").click();
    } else if (state === "race") {
      if (pressed(9)) pause();
      else if (pressed(2)) toggleView();
      else if (pressed(3) && !clock.waiting) recover();
      else if (pressed(4)) weather.toggleLights();
      else if (pressed(5)) weather.toggleWipers();
      else if (pressed(12)) shifter.shift(1);
      else if (pressed(13)) shifter.shift(-1);
    } else if (state === "replay" && (pressed(0) || pressed(1) || pressed(9)))
      results();
    return buttons;
  },
  wheelConfig,
  (devices) => {
    if ($("wheelDevice")) previewWheel?.(devices, pedalZone);
  },
);
onresize = resize;
history.scrollRestoration = "manual";
initLanguage();
soundIcon();
$("mode").textContent = "Third person";
loadStage(0);
