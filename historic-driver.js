import * as T from "three";
import { drivetrains, gearLabel } from "./drivetrain.js";
import { createMirrors } from "./mirrors.js";
import { createPanel, readInstruments } from "./instruments.js";
import { instrumentFaces, digitalDisplay } from "./historic-gauges.js";

function lamps(layout) {
  return layout.lamps.map(([key, x, y, z, r]) => {
    const shift = key.startsWith("shift") && Number(key.slice(5));
    const color =
      key === "lights"
        ? 0x54a9ff
        : shift && shift < 3
          ? 0x46ed84
          : (shift && shift < 5) || key === "hot"
            ? 0xffb52b
            : 0xff2914;
    return [
      x,
      y,
      z,
      r,
      color,
      shift ? (s) => s.limiter || s.shift >= shift : (s) => s[key],
    ];
  });
}

// The Blender generator uses the same dimensions for the physical bezels,
// steering wheel, mirror mount, levers and their exported registration data.
export function historicDriver(car, scene, index, layout) {
  const spec = drivetrains[index];
  const wheel = scene.getObjectByName("Steering");
  const column = new T.Vector3(0, layout.handConfig.rake, 1).normalize();
  const rear = createMirrors(car, scene, layout.mirrors);
  const panel = createPanel(scene, index, lamps(layout));
  const live = new T.Group();
  live.name = "Live instruments";
  scene.add(live);
  // Browsing through the garage should not allocate a canvas for every car.
  live.visible = false;
  let print, display;

  function update(
    inside,
    steer,
    speed,
    rpm = spec.idle,
    gear = 1,
    boost = 0,
    body = {},
  ) {
    live.visible = inside;
    rear.show(inside);
    wheel.quaternion.setFromAxisAngle(column, steer * 1.72);
    const state = readInstruments(spec, rpm, gear, boost, body);
    panel(state, inside);
    if (!inside) return;
    state.rpm = rpm;
    state.gear = gearLabel(gear);
    state.speed = Math.abs(speed) * 3.6;
    state.boost = boost;
    state.distance = Math.max(0, body.d ?? 0);
    state.time = body.raceTime ?? 0;
    print ??= instrumentFaces(live, layout, index, spec);
    display ??= digitalDisplay(live, layout, index, spec);
    print(state);
    display(state);
  }
  return {
    eye: new T.Vector3(...layout.eye),
    glass: layout.glass,
    handConfig: layout.handConfig,
    update,
    mirror: rear.render,
  };
}
