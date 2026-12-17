import { vehicleState, stepVehicle, rollWheels } from "./handling";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "./style.css";
import { cockpit as cabin } from "./cockpit";
import * as T from "three";
import { detailedCar } from "./detailed";
import { gameAudio } from "./engine";
import { modelCredits } from "./credits";
import { soundCredits } from "./soundCredits";
import { cars, buildCar } from "./car";
import { stages, makeStage } from "./stage";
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
  cockpit = false,
  sound = true,
  assist = true;
let d = 0,
  X = 0,
  motion = vehicleState(),
  timer = 0,
  keys = {};
const audio = gameAudio();
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
function resize() {
  camera.aspect = innerWidth / innerHeight;
  renderer.setPixelRatio(Math.min(1.7, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight);
  camera.updateProjectionMatrix();
  render();
}
const dust = [];
for (let i = 0; i < 48; i++) {
  const puff = new T.Mesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
  );
  puff.visible = false;
  dust.push(puff);
}
let particle = 0,
  emit = 0;
function trail(dt) {
  const { v, slip, rearLock } = motion;
  const moving =
    Math.abs(v) > 4 &&
    !cockpit &&
    (stage !== 1 || Math.abs(slip) > 0.15 || rearLock > 0.55);
  emit += dt * Math.min(42, Math.abs(v) * 1.8);
  if (moving && emit >= 1) {
    const side = particle % 2 ? 1 : -1,
      p = dust[particle++ % dust.length];
    p.position
      .copy(car.position)
      .add(
        new T.Vector3(side * 0.9, 0.14, 1.68).applyQuaternion(car.quaternion),
      );
    p.material.color.set(stages[stage][5]);
    p.userData.life = 1;
    p.visible = true;
  }
  emit %= 1;
  for (const p of dust)
    if (p.visible) {
      const life = (p.userData.life -= dt * 1.35);
      p.visible = life > 0 && !cockpit;
      p.material.opacity = Math.max(0, life) * 0.28;
      p.position.y += dt * 0.68;
      p.scale.setScalar(0.12 + (1 - life) * 0.76);
    }
}
const icon = (path) => '<svg viewBox="0 0 24 24">' + path + "</svg>";
function changeStage(i) {
  stage = (i + 4) % 4;
  if (course) {
    course.scene.remove(car, ...dust);
    course.scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
  }
  course = makeStage(stage);
  course.scene.add(...dust);
  const [country, track, type, len] = stages[stage];
  $("country").textContent = country.toUpperCase();
  $("track").textContent = track;
  $("flag").style.background = [
    "linear-gradient(90deg,transparent 28%,#064597 28% 47%,transparent 47%),linear-gradient(white 37%,#064597 37% 63%,white 63%)",
    "linear-gradient(#e12443 50%,white 50%)",
    "linear-gradient(90deg,transparent 28%,#ffd82e 28% 47%,transparent 47%),linear-gradient(#065596 37%,#ffd82e 37% 63%,#065596 63%)",
    "linear-gradient(black 30%,white 30% 35%,#bd182c 35% 65%,white 65% 70%,green 70%)",
  ][stage];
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
    "Clear</span>";
  $("dots").innerHTML = "";
  stages.forEach(([name], j) => {
    let b = document.createElement("button");
    b.ariaLabel = name;
    b.className = j === stage ? "active" : "";
    b.onclick = () => changeStage(j);
    $("dots").append(b);
  });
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
  removeCar();
  const id = ++requestId;
  $("model").dataset.quality = "loading";
  vehicle = (i + cars.length) % cars.length;
  car = buildCar(vehicle);
  detailedCar(vehicle, renderer)
    .then((model) => {
      if (id !== requestId) return;
      removeCar();
      car = model;
      for (const pivot of car.userData.wheels) pivot.rotation.set(0, 0, 0);
      course.scene.add(car);
      $("model").dataset.quality = "detailed";
      render();
    })
    .catch((err) => {
      console.error(err);
      if (id === requestId) $("model").dataset.quality = "fallback";
    });
  course.scene.add(car);
  const [name, year, hp, weight] = cars[vehicle];
  $("model").textContent = name;
  $("era").textContent =
    year +
    "  /  " +
    (vehicle === 1 ? "GROUP B" : vehicle === 2 ? "GROUP A" : "WRC");
  $("spec").textContent =
    hp + " hp   ·   AWD   ·   " + weight.toLocaleString("en-US") + " kg";
  $("hood").setAttribute(
    "fill",
    "#" + cars[vehicle][4].toString(16).padStart(6, "0"),
  );
  reset(0);
  render();
}
function reset(pos) {
  for (const p of dust) p.visible = false;
  d = pos;
  motion = vehicleState(course.yaw(d));
  X = course.x(d);
}
function render() {
  const { v, angle, steer, slip } = motion;
  const { scene, y, dome, mountains } = course;
  let menu = state === "menu",
    narrow = camera.aspect < 1;
  car.position.set(X, y(d) + 0.012, -d);
  car.rotation.order = "YXZ";
  car.rotation.set(
    Math.atan((y(d + 1) - y(d - 1)) * 0.5 * Math.cos(angle)),
    menu ? previewAngle : angle,
    steer * -0.027,
  );
  const driver = car.userData.driver;
  const inside = !menu && cockpit;
  driver?.update(inside, steer, v, audio.rpm);
  $("hud").classList.toggle("inside", inside && !driver);
  $("hud").classList.toggle("driver", inside && !!driver);
  car.visible = !inside || !!driver;
  car.updateMatrixWorld(true);
  car.userData.brakeLight.emissiveIntensity =
    !menu && (keys.KeyS || keys.ArrowDown) ? 2 : 0.12;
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
    let dir = angle + (cockpit ? 0 : slip * 0.42),
      s = Math.sin(dir),
      c = Math.cos(dir);
    if (cockpit && driver) {
      camera.position.copy(driver.eye).applyMatrix4(car.matrixWorld);
      camera.quaternion.copy(car.quaternion);
      camera.rotateX(-0.145);
      camera.fov = camera.aspect < 1 ? 87 : 74;
    } else if (cockpit) {
      camera.position.set(X - 0.34 * c, y(d) + 1.23, -d + 0.34 * s);
      camera.lookAt(
        X - 0.34 * c - 12 * s,
        y(d) + 1.07 + 12 * Math.sin(car.rotation.x),
        -d + 0.34 * s - 12 * c,
      );
      camera.fov = 76;
    } else {
      camera.position.set(
        X + 6.85 * s,
        y(d) + 2.82 - 4 * Math.sin(car.rotation.x),
        -d + 6.85 * c,
      );
      camera.lookAt(
        X - 4 * s,
        y(d) + 1.01 + 4 * Math.sin(car.rotation.x),
        -d - 4 * c,
      );
      camera.fov = 60 + Math.abs(v) * 0.15;
    }
  }
  camera.updateProjectionMatrix();
  dome.position.copy(camera.position);
  mountains.position.copy(camera.position);
  course.sun.position.set(X - 22, y(d) + 30, -d - 16);
  course.sun.target.position.set(X, y(d), -d);
  if (inside) driver?.mirror?.(renderer, scene);
  renderer.render(scene, camera);
}
function toggleView() {
  cockpit = !cockpit;
  $("mode").textContent = cockpit ? "First person" : "Third person";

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
  last = performance.now();
  frame = requestAnimationFrame(loop);
}
function start() {
  reset(0);
  timer = 0;
  run();
}
function home() {
  state = "menu";
  $("modal").close();
  $("menu").hidden = false;
  $("hud").hidden = true;
  reset(0);
  render();
}
const format = (t) => new Date(t * 1000).toISOString().slice(14, 23);
function dialog(title, content, options) {
  keys = {};
  audio.stop();
  const m = $("modal");
  m.innerHTML = "<h2>" + title + "</h2>" + content;
  options.forEach(([label, action]) => {
    let b = document.createElement("button");
    b.textContent = label;
    b.onclick = action;
    m.append(b);
  });
  m.showModal();
}
function pause() {
  if (state !== "race") return;
  cancelAnimationFrame(frame);
  state = "paused";
  dialog("PAUSED", "", [
    ["Resume", run],
    ["Restart stage", start],
    ["Stage select", home],
  ]);
}
function finish() {
  state = "finished";
  const id = "best-" + stage + "-" + vehicle;
  let best = timer;
  try {
    best = Math.min(timer, +(localStorage.getItem(id) || Infinity));
    localStorage.setItem(id, best);
  } catch {}
  dialog(
    "STAGE FINISH",
    "<p>" +
      stages[stage][1] +
      " · " +
      cars[vehicle][0] +
      "</p><p>Time " +
      format(timer) +
      " &nbsp; Best " +
      format(best) +
      "</p>",
    [
      ["Race again", start],
      ["Stage select", home],
    ],
  );
}
function physics(dt) {
  const { x, yaw } = course,
    offset = (X - x(d)) * Math.cos(yaw(d)),
    off = Math.abs(offset) > 4.32;
  const turn =
    Number(!!(keys.KeyA || keys.ArrowLeft)) -
    Number(!!(keys.KeyD || keys.ArrowRight));
  const correction = assist
    ? clamp(
        yaw(d + motion.v * 0.28) - motion.angle - offset * 0.034,
        -0.75,
        0.75,
      ) * (turn ? 0.42 : 1.3)
    : 0;
  stepVehicle(
    motion,
    {
      turn,
      correction,
      off,
      grip: stages[stage][4] * (off ? 0.55 : 1),
      accel: (cars[vehicle][2] / cars[vehicle][3]) * 33,
      gas: keys.KeyW || keys.ArrowUp,
      brake: keys.KeyS || keys.ArrowDown,
      hand: keys.Space,
    },
    dt,
  );
  const { angle, slip, v } = motion;
  X -= Math.sin(angle + slip) * v * dt;
  d += Math.cos(angle + slip) * v * dt;
  if (Math.abs(offset) > 7 || d < -5) {
    reset(Math.max(0, d));
    timer += 3;
  }
  rollWheels(car.userData.wheels, motion, dt);
  timer += dt;
}
let last = 0,
  frame = 0;
function loop(now) {
  if (state !== "race") return;
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  trail(dt);
  while (dt > 0) {
    let step = Math.min(0.01, dt);
    physics(step);
    dt -= step;
  }
  const { v, steer, slip, rearLock } = motion;
  const speed = Math.abs(v),
    gear = Math.min(6, 1 + Math.floor(speed / 9));
  const drive = v < 0 ? keys.KeyS || keys.ArrowDown : keys.KeyW || keys.ArrowUp;
  audio.update({
    speed: v,
    drive: !!drive,
    gear: v < 0 ? 1 : gear,
    inside: cockpit,
    slip,
    rearLock,
    surface: stage,
  });
  if (cockpit) {
    $("wheel").setAttribute("transform", "rotate(" + -steer * 94 + " 460 685)");
    $("digital").textContent = gear + "  " + Math.round(speed * 3.6);
  }
  $("time").textContent = format(timer);
  $("progress").firstChild.style.width = (100 * d) / course.len + "%";
  $("speed").innerHTML =
    Math.round(speed * 3.6) +
    " <small>KM/H &nbsp; " +
    (v < 0 ? "R" : gear) +
    "</small>";
  let bend = course.yaw(d + 36) - course.yaw(d + 8);
  $("note").textContent =
    course.len - d < 65
      ? "FINISH"
      : Math.abs(bend) < 0.21
        ? ""
        : (bend > 0 ? "↰ LEFT" : "RIGHT ↱") +
          " " +
          (Math.abs(bend) > 0.7 ? "2" : "4");
  render();
  if (d >= course.len) finish();
  else frame = requestAnimationFrame(loop);
}
$("settings").onclick = () => {
  dialog(
    "SETTINGS",
    '<label>Steering assist <input type="checkbox" id="assist"></label><label>Engine sound <input type="checkbox" id="sound"></label><p>Use arrow keys or WASD to drive. Hold brake to reverse. Tap Space or H/B while turning, then release and countersteer. Resetting adds 3 seconds.</p>' +
      modelCredits +
      soundCredits,
    [["Done", () => $("modal").close()]],
  );
  $("assist").checked = assist;
  $("assist").onchange = (e) => (assist = e.target.checked);
  $("sound").checked = sound;
  $("sound").onchange = (e) => {
    sound = e.target.checked;
    soundIcon();
  };
};
$("audio").onclick = () => {
  sound = !sound;
  soundIcon();
};
$("modal").oncancel = (e) => {
  e.preventDefault();
  if (state === "paused") run();
  else if (state === "finished") home();
  else $("modal").close();
};
$("prev").onclick = () => changeStage(stage - 1);
$("next").onclick = () => changeStage(stage + 1);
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
  if (e.code === "KeyF" && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    if (!e.repeat) toggleFullscreen();
    return;
  }
  if ($("modal").open) return;
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === "KeyC") toggleView();
  if (state === "race") {
    if (e.code === "Escape") {
      e.preventDefault();
      pause();
    }
    if (e.code === "KeyR") {
      reset(Math.max(0, d));
      timer += 3;
    }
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
onresize = resize;
history.scrollRestoration = "manual";
soundIcon();
$("mode").textContent = "Third person";
changeStage(0);
resize();
