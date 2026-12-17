import { format } from "./timing.js";
import "./broadcast.css";

const id = (name) => document.getElementById(name);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function createBroadcast(replay, course, car, camera, renderer) {
  const panel = id("cinema");
  const controls = document.createElement("section");
  controls.className = "broadcast";
  controls.innerHTML = `<div class="tvHeader"><b>${course.name}</b><span id="tvData"></span></div>
  <div class="tvTools">
  <button type="button" id="tvHold">Pause</button>
  <select id="tvCamera" aria-label="Replay camera">
  <option>Highlights</option><option>Roadside</option><option>Helicopter</option><option>Free camera</option></select>
  <select id="tvSpeed" aria-label="Playback speed"><option value="1">1×</option><option value=".5">½×</option><option value=".25">¼×</option></select>
  <button type="button" id="photoMode">Photo mode</button>
  <button type="button" id="photoSave" hidden>Save PNG</button></div>
  <div class="tvTimeline"><output id="tvTime"></output><input type="range" min="0" max="${replay.duration}" value="0" step=".01" id="tvSeek" aria-label="Stage timeline"><output>${format(replay.duration)}</output></div>
  <p id="cameraHelp" hidden>Drag to orbit · Shift-drag to pan <label>Zoom <input type="range" min="1.5" max="30" step=".1" value="8" id="photoZoom"></label></p>`;
  panel.append(controls);
  const seek = id("tvSeek"),
    select = id("tvCamera"),
    hold = id("tvHold");
  let paused = false,
    elapsed = 0,
    time = 0,
    mode = "Highlights",
    yaw = -0.85,
    pitch = 0.24,
    radius = 8,
    pan = 0,
    up = 0.7,
    drag,
    photo = false;
  const setPause = (value) => {
    paused = value;
    hold.textContent = paused ? "Play" : "Pause";
  };
  function choose(value) {
    mode = select.value = value;
    id("cameraHelp").hidden = value !== "Free camera";
    if (value !== "Free camera" && photo) {
      photo = false;
      id("photoMode").textContent = "Photo mode";
      id("photoSave").hidden = true;
    }
  }
  select.onchange = () => choose(select.value);
  hold.onclick = () => {
    if (paused && time >= replay.duration) time = 0;
    setPause(!paused);
  };
  seek.oninput = () => {
    if (mode === "Highlights") choose("Roadside");
    time = seek.valueAsNumber;
    setPause(true);
  };
  id("photoMode").onclick = () => {
    if (photo) {
      choose("Roadside");
      setPause(false);
      return;
    }
    choose("Free camera");
    setPause(true);
    photo = true;
    id("photoSave").hidden = false;
    id("photoMode").textContent = "Exit photo";
  };
  id("photoSave").onclick = () => {
    renderer.render(course.scene, camera);
    renderer.domElement.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement("a");
      link.download =
        "Rallye-JS-" + course.id + "-" + Math.round(time * 1000) + ".png";
      link.href = URL.createObjectURL(blob);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    });
  };
  panel.onpointerdown = (e) => {
    if (mode !== "Free camera" || e.target.closest("button,input,select"))
      return;
    panel.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, yaw, pitch, pan, up };
  };
  panel.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (e.shiftKey) {
      pan = clamp(drag.pan - dx * 0.012, -8, 8);
      up = clamp(drag.up + dy * 0.01, -2, 7);
    } else {
      yaw = drag.yaw - dx * 0.009;
      pitch = clamp(drag.pitch + dy * 0.008, -0.25, 1.52);
    }
  };
  panel.onlostpointercapture = () => (drag = null);
  id("photoZoom").oninput = (e) => (radius = e.target.valueAsNumber);
  panel.onwheel = (e) => {
    if (mode !== "Free camera") return;
    e.preventDefault();
    radius = clamp(radius * Math.exp(e.deltaY * 0.001), 1.5, 30);
    id("photoZoom").value = radius;
  };
  const dispose = () => {
    controls.remove();
    panel.onpointerdown =
      panel.onpointermove =
      panel.onwheel =
      panel.onlostpointercapture =
        null;
  };

  let delta = 0;
  function update(dt) {
    delta = paused ? 0 : dt * Number(id("tvSpeed").value);
    const auto = mode === "Highlights";
    if (auto) elapsed += delta;
    else time = Math.min(replay.duration, time + delta);
    if (!replay.play(auto ? elapsed : 0, camera, auto ? undefined : time))
      return false;
    const b = replay.playback;
    time = b.time;
    if (!auto && time >= replay.duration) setPause(true);
    const { x, y, z } = car.position;
    if (mode === "Roadside") {
      const station = Math.floor(b.d / 56) * 56 + 42;
      const side = Math.floor(b.d / 56) % 2 ? 1 : -1;
      const lane = side * ((course.halfWidth?.(station) ?? 4.35) - 0.46);
      const p = course.route.point(station, lane);
      camera.position.set(p.x, course.ground(station, lane) + 1.4, p.z);
      camera.fov = clamp(
        340 / Math.max(1, camera.position.distanceTo(car.position)),
        18,
        74,
      );
    } else if (mode === "Helicopter") {
      const p = course.route.point(b.d - 18, 12);
      camera.position.set(p.x, Math.max(y, course.y(b.d - 18)) + 25, p.z);
      camera.fov = 44;
    } else if (mode === "Free camera") {
      const angle = yaw + car.rotation.y;
      camera.position.set(
        x + Math.sin(angle) * radius * Math.cos(pitch) + pan,
        Math.max(y + 0.12, y + up + radius * Math.sin(pitch)),
        z + Math.cos(angle) * radius * Math.cos(pitch),
      );
      camera.fov = 42;
    }
    if (!auto) {
      camera.lookAt(
        x + (mode === "Free camera" ? pan : 0),
        y + (mode === "Free camera" ? up : 0.72),
        z,
      );
      camera.updateProjectionMatrix();
      course.dome.position.copy(camera.position);
      course.mountains.position.copy(camera.position);
    }
    id("film").value = auto ? elapsed : (time / replay.duration) * 10;
    seek.value = time;
    id("tvTime").value = format(time);
    id("tvData").textContent =
      `${(b.d / 1000).toFixed(2)} km · ${Math.round(Math.abs(b.v) * 3.6)} km/h`;
    return true;
  }
  return {
    update,
    dispose,
    get delta() {
      return delta;
    },
  };
}

export function introCamera(camera, course, car, seconds) {
  const t = clamp(seconds / 3, 0, 1);
  const s = t * t * (3 - 2 * t);
  const p = course.route.point(
    12 - 19 * s,
    3.2 * Math.sin(Math.PI * (0.28 + 0.72 * s)),
  );
  const y = course.y(12 - 19 * s);
  const { x, z } = car.position;
  camera.position.set(p.x, y + 2.8 + 6 * (1 - s), p.z);
  const ahead = course.route.point(4 * s);
  camera.lookAt(
    x * (1 - s) + ahead.x * s,
    car.position.y + 0.9,
    z * (1 - s) + ahead.z * s,
  );
  camera.fov = 43 + 17 * s;
}
