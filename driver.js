import { createMirrors } from "./mirrors.js";
import { createPanel, readInstruments } from "./instruments.js";
import { drivetrains, gearLabel } from "./drivetrain.js";
import * as T from "three";
const cabins = [
  { x: -0.37, width: 0.139, height: 0.104, tilt: 0, draw: wrc97 },
  null,
  { x: -0.384, width: 0.043, height: 0.065, tilt: 0, draw: ralliart },
  {
    x: -0.405,
    width: 0.156,
    height: 0.117,
    tilt: -0.22,
    draw: wrc04,
  },
];

function label(c, ink, str, x, y, size, align = "center", face = "Arial") {
  c.fillStyle = ink;
  c.textAlign = align;
  c.font = "bold " + size + "px " + face;
  c.fillText(str, x, y);
}

// The two generations of Prodrive display use different scales and segment shapes.
function arc(c, ink, level, x, y, w, h, depth, n) {
  c.strokeStyle = ink;
  c.lineWidth = 1.5;
  const top = (t) => y - h * (1 - (1 - t) ** 2);
  for (let i = 0; i < n; i++) {
    const t = i / n,
      u = (i + 0.92) / n;
    c.beginPath();
    c.moveTo(x + w * t, top(t));
    c.lineTo(x + w * u, top(u));
    c.lineTo(x + w * u, top(u) + depth);
    c.lineTo(x + w * t, top(t) + depth);
    c.closePath();
    if (t < level) {
      c.fillStyle = ink;
      c.fill();
    } else c.stroke();
  }
}
function ramp(c, ink, x, y, w, h, value) {
  for (let i = 0; i < 16; i++) {
    const height = (h * (i + 1)) / 16;
    c.strokeStyle = ink;
    c.fillStyle = ink;
    c[i / 16 < value ? "fillRect" : "strokeRect"](
      x + (i * w) / 16,
      y - height,
      w / 16 - 1,
      height,
    );
  }
}
function wrc97(c, kmh, gear, rpm, boost, state) {
  const ink = "#0b4889",
    green = "#62a74a";
  c.fillStyle = "#efe9d4";
  c.fillRect(0, 0, 600, 450);
  arc(c, ink, (rpm - 3000) / 5000, 18, 240, 340, 178, 92, 28);
  for (let i = 0; i <= 5; i++)
    label(c, ink, i + 3, 18 + i * 68, 370 - 178 * (1 - (1 - i / 5) ** 2), 31);
  label(c, ink, "RPM", 218, 280, 23);
  label(c, ink, "prodrive", 478, 49, 32);
  label(c, ink, kmh, 583, 144, 90, "right", "monospace");
  for (let i = 0; i < 5; i++) {
    c.fillStyle = state.shift > i ? (i === 4 ? "#b82113" : ink) : "#b4bdb9";
    c.fillRect(213 + 30 * i, 22, 28, 27);
  }
  c.fillStyle = state.warning ? "#c12719" : "#b4bdb9";
  c.fillRect(378, 165, 208, 27);
  if (state.warning) label(c, "#fff4d0", state.warning, 482, 187, 23);
  ramp(c, ink, 167, 331, 164, 50, boost);
  label(c, ink, "BOOST", 250, 355, 16);
  label(c, ink, "LOCK STATUS", 88, 430, 16);
  for (const [i, name] of ["WATER", "OIL P", "FNT P", "CNT P"].entries()) {
    const x = 378 + i * 54;
    const warning = (i === 0 && state.hot) || (i === 1 && state.oilWarning);
    c.fillStyle = warning ? "#b82113" : green;
    c.fillRect(x, 220, 50, 18);
    const value = [state.water / 130, state.oil / 8, 0.66, 0.72][i];
    for (let j = 0; j < 20; j++) {
      c.fillStyle =
        (20 - j) / 20 > value ? "#cbc9b6" : warning ? "#b82113" : ink;
      c.fillRect(x, 246 + j * 8, 50 - 2.4 * j, 7.6);
    }
    label(c, ink, name, x + 22, 430, 13);
  }
}

function wrc04(c, kmh, gear, rpm, boost, state) {
  const ink = "#ffbb47";
  c.fillStyle = "#100f13";
  c.fillRect(0, 0, 600, 450);
  label(c, ink, gear, 437, 97, 96);
  ramp(c, ink, 14, 86, 134, 25, boost);
  label(c, ink, "BOOST", 14, 106, 17, "left");
  arc(c, ink, (rpm - 3000) / 5000, 13, 229, 367, 142, 79, 26);
  arc(c, ink, kmh / 220, 13, 374, 367, 91, 45, 43);
  for (let i = 0; i <= 5; i++) {
    label(c, ink, i + 3, 15 + i * 73, 340 - 142 * (1 - (1 - i / 5) ** 2), 28);
    if (i > 0 && i < 5)
      label(
        c,
        ink,
        i * 50,
        15 + i * 83,
        436 - 91 * (1 - (1 - i / 4.4) ** 2),
        26,
      );
    if (i < 5) {
      c.strokeStyle = ink;
      c.strokeRect(212 + i * 33, 30, 30, 28);
      if (state.shift > i) {
        c.fillStyle = i === 4 ? "#ff3811" : ink;
        c.fillRect(212 + i * 33, 30, 30, 28);
      }
    }
  }
  label(c, ink, "ENGINE RPM", 380, 252, 18, "right");
  label(c, ink, "ROAD SPEED KPH", 380, 441, 18, "right");
  label(c, "#ff5532", kmh, 380, 412, 30, "right");
  c.strokeRect(396, 117, 185, 26);
  if (state.warning || state.lights)
    label(
      c,
      state.warning ? "#ff5532" : ink,
      state.warning || "M BEAM",
      488,
      139,
      23,
    );
  const values = [state.water, state.oil, state.oilTemp, state.volts];
  for (const [i, name] of [
    "WATER TEMP",
    "OIL PRESSURE",
    "OIL TEMP",
    "BATTERY VOLT",
  ].entries()) {
    const y = 179 + i * 58;
    const color =
      (i === 1 && state.oilWarning) || (i === 0 && state.hot) ? "#ff5532" : ink;
    ramp(c, color, 406, y, 123, 20, values[i] / [130, 8, 150, 16][i]);
    label(c, ink, name, 406, y + 21, 16, "left");
    label(c, color, values[i].toFixed(i % 2), 587, y, 17, "right");
  }
}

function ralliart(c, kmh, gear, rpm, boost, state) {
  c.fillStyle = "#280708";
  c.fillRect(0, 0, 600, 450);
  c.save();
  c.scale(2, 1);
  c.fillStyle = state.shift === 5 || state.limiter ? "#ffd288" : "#ff4524";
  c.shadowColor = "#ff1800";
  c.shadowBlur = 14;
  const segments = {
    N: "ceg",
    R: "eg",
    1: "bc",
    2: "abdeg",
    3: "abcdg",
    4: "bcfg",
    5: "acdfg",
    6: "acdefg",
  };
  const bars = [
    [55, 40, 190, 30],
    [239, 63, 30, 151],
    [239, 236, 30, 151],
    [55, 380, 190, 30],
    [31, 236, 30, 151],
    [31, 63, 30, 151],
    [55, 210, 190, 30],
  ];
  for (const key of segments[gear]) c.fillRect(...bars[key.charCodeAt(0) - 97]);
  c.restore();
}

function liveDisplay(cockpit, config) {
  const still = cockpit.getObjectByName("Display");
  still.visible = false;
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 450;
  const ctx = canvas.getContext("2d"),
    texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const screen = new T.Mesh(
    new T.PlaneGeometry(config.width, config.height),
    new T.MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  screen.position.copy(still.position);
  screen.rotation.x = config.tilt;
  screen.translateZ(0.003);
  cockpit.add(screen);
  const lit = new T.Color(config.draw === wrc97 ? 0xb5d4ad : 0xe7d9c8);
  let prev;
  return (kmh, gear, rpm, boost, state) => {
    screen.material.color.setHex(0xffffff).lerp(lit, state.illuminate);
    const key =
      config.draw === ralliart
        ? `${gear}:${state.shift === 5 || state.limiter}`
        : `${gear}:${kmh}:${Math.round(rpm / 100)}:${Math.round(boost * 16)}:${state.shift}:${state.warning}:${state.lights}:${Math.round(state.damage * 100)}`;
    if (prev === key) return;
    prev = key;
    config.draw(ctx, kmh, gear, rpm, boost, state);
    texture.needsUpdate = true;
  };
}

export function makeDriver(cockpit, index) {
  const config = cabins[index];
  const wheel = cockpit.getObjectByName("Steering");
  const column = new T.Vector3(0, 0.28, 1).normalize();
  const spec = drivetrains[index];
  const display = liveDisplay(cockpit, config);
  const panel = createPanel(cockpit, index);
  const rear = createMirrors(cockpit.parent ?? cockpit, cockpit, index);
  const needle = cockpit.getObjectByName("Needle");
  function update(
    on,
    steer,
    speed,
    rpm = spec.idle,
    gear = 1,
    boost = 0,
    body = {},
  ) {
    rear.show(on);
    wheel.quaternion.setFromAxisAngle(column, steer * 1.72);
    const state = readInstruments(spec, rpm, gear, boost, body);
    panel(state, on);
    if (!on) return;
    const kmh = Math.round(3.6 * Math.abs(speed));
    if (needle)
      needle.rotation.z = T.MathUtils.degToRad(130 - (260 * rpm) / 10000);
    display(kmh, gearLabel(gear), rpm, boost, state);
  }
  return {
    update,
    mirror: rear.render,
    eye: new T.Vector3(config.x, index === 3 ? 1.175 : 1.2, 0.195),
  };
}
