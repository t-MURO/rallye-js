import * as T from "three";
import { drivetrains } from "./drivetrain.js";
import { createPanel, readInstruments } from "./instruments.js";
import { createMirrors } from "./mirrors.js";

// Centre, radius, baked angle and scale of each original VDO pointer.
// The speedometer and tachometer are already separate pivoting objects.
const gauges = [
  [-0.539, 0.722, 0.04, -144, (s) => (3.2 + 1.6 * s.boost) / 10],
  [-0.463, 0.814, 0.041, -148, (s) => (s.oilTemp - 60) / 90],
  [-0.451, 0.733, 0.037, -139, (s) => (s.water - 40) / 80],
  [
    -0.257,
    0.809,
    0.037,
    -157,
    (s) => (1 + 2 * s.boost - 0.48 * (1 - s.boost) * (1 - s.throttle)) / 3,
  ],
  [-0.275, 0.725, 0.035, -138, (s) => s.oil / 8],
  [-0.191, 0.725, 0.034, -67, (s) => (s.volts - 8) / 8],
];

function auxiliaryGauges(scene) {
  const dials = [];
  scene.traverse((part) => {
    if (!["Dial printing", "Needle paint"].includes(part.material?.name))
      return;
    const geometry = part.geometry;
    const original = geometry.getAttribute("position");
    let position;
    for (const [x, y, radius, baked, value] of gauges) {
      const points = [];
      for (let i = 0; i < original.count; i++) {
        // The 1.2 mm enamel sheets sit between the dial printing and cap.
        if (Math.abs(Math.abs(original.getZ(i) + 0.448) - 0.0006) > 0.00001)
          continue;
        const u = original.getX(i) - x,
          v = original.getY(i) - y;
        if (Math.hypot(u, v) < 0.82 * radius) points.push({ i, u, v });
      }
      if (!points.length) continue;
      if (!position) {
        position = original.clone().setUsage(T.DynamicDrawUsage);
        geometry.setAttribute("position", position);
      }
      dials.push({ position, x, y, points, baked, value });
    }
  });
  return (state) => {
    for (const { position } of dials) position.clearUpdateRanges();
    for (const { position, x, y, points, baked, value } of dials) {
      const angle = T.MathUtils.degToRad(
        baked + 224 - 268 * T.MathUtils.clamp(value(state), 0, 1),
      );
      const s = Math.sin(angle),
        c = Math.cos(angle);
      for (const { i, u, v } of points)
        position.setXY(i, x + c * u - s * v, y + s * u + c * v);
      position.addUpdateRange(
        points[0].i * 3,
        (points.at(-1).i - points[0].i + 1) * 3,
      );
      position.needsUpdate = true;
    }
  };
}

export function quattroDriver(car, scene) {
  const wheel = scene.getObjectByName("Steering"),
    rev = scene.getObjectByName("RevNeedle"),
    speedo = scene.getObjectByName("SpeedNeedle");
  const column = new T.Vector3(0, 0.338, 1).normalize();
  const rear = createMirrors(car, scene, 1);
  const panel = createPanel(scene, 1);
  const dials = auxiliaryGauges(scene);
  const spec = drivetrains[1];
  return {
    eye: new T.Vector3(-0.355, 1.147, 0.198),
    mirror: rear.render,
    update(inside, steer, v, rpm = spec.idle, gear = 1, boost = 0, body = {}) {
      rear.show(inside);
      wheel.quaternion.setFromAxisAngle(column, steer * 1.95);
      speedo.rotation.z = -4.6775 * Math.min(1, (Math.abs(v) * 3.6) / 200);
      rev.rotation.z = -4.6775 * Math.min(1, rpm / 10000);
      const state = readInstruments(spec, rpm, gear, boost, body);
      panel(state, inside);
      if (!inside) return;
      dials({ ...state, boost, throttle: body.throttle ?? 0 });
    },
  };
}
