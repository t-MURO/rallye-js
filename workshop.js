import { localize } from "./language.js";
import * as T from "three";
import { cars } from "./garage.js";
import { drivetrains } from "./drivetrain.js";
import { inspectionModel } from "./workshop-model.js";
import { inspectionStudio } from "./workshop-studio.js";
import { engines } from "./workshop-engine.js";
import "./workshop.css";

const paths = {
  left: "M18 20H5V9l6-5h7v16ZM5 11h13m-4 3h1",
  right: "M6 20h13V9l-6-5H6v16Zm0-9h13M9 14h1",
  lid: "M3 16h18v3H3z M4 16l2-4 12-1 2 5M6 12 4 5l14 3",
  engine:
    "M5 8h3l2-2h6l2 3h2v8h-3l-2 2H8l-3-3z M12 6V3m-3 0h6M2 9v7m0-4h3m16-2h1v6h-1",
  reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  close: "M5 5l14 14M19 5 5 19",
  minus: "M5 12h14",
  plus: "M5 12h14m-7-7v14",
};
const icon = (key) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
const clamp = T.MathUtils.clamp;
function workshopOverlay(vehicle, mid) {
  const [name, year, hp, weight, , , era] = cars[vehicle],
    drive = drivetrains[vehicle];
  const ui = document.createElement("section");
  ui.id = "workshop";
  ui.setAttribute("aria-label", "Vehicle inspection");
  const panel = (key, text) =>
    `<button data-part="${key}" aria-pressed="false">${icon(key)}<span>${text}</span></button>`;
  ui.innerHTML = `
 <div class="wsTitle">
 <div class="wsKicker"><i></i>WORKSHOP <span>/</span> ${year} · ${era}</div>
 <h2>${name}</h2>
 <div class="wsSpec">${hp} hp <i></i> ${weight.toLocaleString("en-US")} kg <i></i> ${drive.frontShare ? "AWD" : "RWD"} <i></i> ${drive.gears.length}-speed</div>
 </div>
 <button class="wsClose" aria-label="Close workshop">${icon("close")}</button>
 <div class="wsEngine" hidden><div>${mid ? "Mid-engine" : "Front-engine"}</div><b>${engines[vehicle][1]}</b></div>
 <div class="wsZoom"><button data-zoom="in" aria-label="Zoom in">${icon("plus")}</button>
 <button data-zoom="out" aria-label="Zoom out">${icon("minus")}</button></div>
 <div class="wsDock">
 <div class="wsPanel">${panel("left", "Left door")}${panel("right", "Right door")}${panel("lid", mid ? "Rear cover" : "Hood")}${panel("engine", "Engine bay")}
 <button data-part="reset">${icon("reset")}<span>Reset</span></button></div>
 <div class="wsHint">Drag to orbit <i></i> Scroll or pinch to zoom</div>
 </div>`;
  localize(ui);
  document.body.append(ui);
  return ui;
}

export function openWorkshop({ car, vehicle, renderer, onClose }) {
  const stage = inspectionStudio();
  const { model, layout, animate, dispose } = inspectionModel(car, vehicle);
  stage.add(model);
  const ui = workshopOverlay(vehicle, layout.mid);
  const camera = new T.PerspectiveCamera(
    32,
    innerWidth / innerHeight,
    0.025,
    90,
  );
  const find = (key) => ui.querySelector(key);
  const controls = new AbortController();
  const listen = (target, type, fn, opts = {}) =>
    target.addEventListener(type, fn, { ...opts, signal: controls.signal });
  let focus = false,
    closed = false,
    frame = 0,
    last = 0;
  const parts = ["left", "right", "lid"];
  const state = { left: 0, right: 0, lid: 0 };
  const target = { ...state };
  const size = () => Math.max(6.93, 9.85 / camera.aspect);
  function cameraPreset(inspect) {
    focus = inspect;
    target.z = focus ? (layout.hinge + layout.lip) * 0.5 * layout.sign : 0;
    target.y = focus ? layout.waist - 0.075 : target.lid ? 0.805 : 0.595;
    target.elevation = focus ? 0.98 : 0.254;
    const azimuth = focus
      ? layout.mid
        ? 0.28
        : Math.PI + 0.27
      : Math.PI + 0.87;
    target.orbit =
      state.orbit === undefined
        ? azimuth
        : state.orbit +
          Math.atan2(
            Math.sin(azimuth - state.orbit),
            Math.cos(azimuth - state.orbit),
          );
    target.radius = focus
      ? Math.max(3.35, 4.03 / camera.aspect)
      : size() + (target.lid ? 0.6 : 0);
    if (focus) target.lid = 1;
    find(".wsEngine").hidden = !focus;
  }
  cameraPreset(false);
  Object.assign(state, target);
  function draw(now) {
    const dt = last ? clamp((now - last) / 1000, 0.001, 0.09) : 0.016;
    last = now;
    frame = 0;
    let more = false;
    for (const field of Object.keys(state)) {
      const diff = target[field] - state[field];
      if (Math.abs(diff) < 0.0006) state[field] = target[field];
      else {
        state[field] +=
          diff * -Math.expm1(-(parts.includes(field) ? 7.4 : 10) * dt);
        more = true;
      }
    }
    const { left, right, lid, orbit, elevation, radius, y, z } = state;
    animate(left, right, lid);
    const horizontal = radius * Math.cos(elevation);
    camera.position.set(
      Math.sin(orbit) * horizontal,
      y + Math.sin(elevation) * radius,
      z + Math.cos(orbit) * horizontal,
    );
    camera.lookAt(0, y, z);
    // A narrow viewport puts the camera outside the light gantry. Cull
    // foreground lamps while keeping the studio behind the car visible.
    for (const lamp of stage.userData.gantry) {
      lamp.visible =
        horizontal < 7.2 ||
        lamp.position.x * camera.position.x +
          lamp.position.z * camera.position.z <
          0;
    }
    renderer.render(stage, camera);
    if (more) invalidate();
  }
  function invalidate() {
    if (!frame && !closed) frame = requestAnimationFrame(draw);
  }
  function update() {
    for (const key of [...parts, "engine"]) {
      const pressed = key === "engine" ? focus : !!target[key];
      find(`[data-part="${key}"]`).setAttribute(
        "aria-pressed",
        String(pressed),
      );
    }
    invalidate();
  }
  function toggle(key) {
    if (key === "engine") cameraPreset(!focus);
    else if (key === "reset") {
      target.left = target.right = target.lid = 0;
      cameraPreset(false);
    } else {
      if (focus) cameraPreset(false);
      target[key] = Number(!target[key]);
      if (key === "lid") {
        target.radius += target.lid ? 0.6 : -0.6;
        target.radius = Math.max(1.68, target.radius);
        target.y = target.lid ? 0.805 : 0.595;
      }
    }
    update();
  }
  function zoom(factor) {
    target.radius = clamp(
      target.radius * factor,
      1.68,
      Math.max(9.8, size() * 1.34),
    );
    invalidate();
  }
  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(frame);
    controls.abort();
    ui.remove();
    stage.remove(model);
    dispose();
    const materials = new Set();
    stage.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        materials.add(o.material);
      }
    });
    for (const mat of materials) {
      mat.map?.dispose();
      mat.dispose();
    }
    onClose();
  }
  for (const button of ui.querySelectorAll("[data-part]"))
    button.onclick = () => toggle(button.dataset.part);
  for (const button of ui.querySelectorAll("[data-zoom]"))
    button.onclick = () => zoom(button.dataset.zoom === "in" ? 0.84 : 1.19);
  find(".wsClose").onclick = close;
  listen(window, "resize", () => {
    const before = size();
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    target.radius *= size() / before;
    invalidate();
  });
  listen(
    window,
    "keydown",
    (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      switch (event.code) {
        case "Escape":
          close();
          break;
        case "ArrowLeft":
          target.orbit += 0.22;
          break;
        case "ArrowRight":
          target.orbit -= 0.22;
          break;
        case "ArrowUp":
          target.elevation = Math.min(1.46, target.elevation + 0.12);
          break;
        case "ArrowDown":
          target.elevation = Math.max(0.045, target.elevation - 0.12);
          break;
        case "Home":
          toggle("reset");
          break;
        case "Equal":
          zoom(0.9);
          break;
        case "Minus":
          zoom(1.11);
          break;
        default:
          return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      invalidate();
    },
    { capture: true },
  );
  const fingers = new Map();
  function distance() {
    const [a, b] = fingers.values();
    return a.distanceTo(b);
  }
  listen(ui, "pointerdown", (e) => {
    if (e.target.closest("button")) return;
    ui.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
    ui.classList.add("orbiting");
  });
  listen(ui, "pointermove", (e) => {
    const p = fingers.get(e.pointerId);
    if (!p) return;
    if (fingers.size === 1) {
      target.orbit -= (e.clientX - p.x) * 0.008;
      target.elevation = clamp(
        target.elevation + (e.clientY - p.y) * 0.005,
        0.045,
        1.46,
      );
      p.set(e.clientX, e.clientY);
    } else {
      const before = distance();
      p.set(e.clientX, e.clientY);
      if (before > 2) zoom(before / Math.max(2, distance()));
    }
    invalidate();
  });
  listen(ui, "lostpointercapture", (e) => {
    fingers.delete(e.pointerId);
    if (!fingers.size) ui.classList.remove("orbiting");
  });
  listen(
    ui,
    "wheel",
    (e) => {
      e.preventDefault();
      zoom(Math.exp(clamp(e.deltaY * 0.0011, -0.28, 0.28)));
    },
    { passive: false },
  );
  find(".wsClose").focus({ preventScroll: true });
  draw(performance.now());
  return close;
}
