import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { createWeather } from "./weather.js";

test("weather changes visibility and grip, lights follow the car, shelter stops precipitation, and wipers clear the glass", (t) => {
  let marks = 0,
    blades = 0,
    removed = 0;
  const context = {
    clearRect() {
      marks = blades = 0;
    },
    fillRect() {
      blades++;
    },
    ellipse() {
      marks++;
    },
    createRadialGradient() {
      return { addColorStop() {} };
    },
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    beginPath() {},
    fill() {},
    stroke() {},
    arc() {},
  };
  globalThis.document = {
    createElement: () => ({
      style: {},
      setAttribute() {},
      getContext: () => context,
      remove() {
        removed++;
      },
    }),
    getElementById: () => ({ append() {} }),
  };
  t.after(() => delete globalThis.document);
  t.mock.method(Math, "random", () => 0.25);
  const scene = new T.Scene();
  scene.fog = new T.FogExp2();
  scene.add(new T.HemisphereLight());
  const course = {
    scene,
    sun: new T.DirectionalLight(),
    mountains: {},
    inTunnel: (d) => d > 40,
    dome: {
      material: {
        uniforms: {
          low: { value: new T.Color() },
          high: { value: new T.Color() },
          solar: { value: 1 },
        },
      },
    },
  };
  const car = new T.Group();
  car.position.set(1, 2, -15);
  car.updateMatrixWorld(true);
  const body = { v: 18, d: 15, slip: 0 };
  const camera = new T.PerspectiveCamera();
  const api = createWeather(course, 0);
  const tick = () => api.update(0.1, body, car, camera, 1, "race");
  const lamp = scene.children.find((o) => o.isSpotLight);
  const rain = scene.children.find((o) => o.isLineSegments);
  const snow = scene.children.find((o) => o.isPoints);
  tick();
  const clear = scene.fog.density;
  assert.equal(api.grip, 1);
  assert.equal(lamp.intensity, 0);
  api.configure("Rain", "Night");
  tick();
  assert.ok(api.grip < 1 && api.lights && api.wipers);
  assert.ok(lamp.intensity > 0 && lamp.position.z < car.position.z);
  assert.equal(course.dome.material.uniforms.solar.value, 0);
  assert.ok(rain.visible && !snow.visible);
  api.toggleWipers();
  api.toggleLights();
  for (let i = 0; i < 20; i++) tick();
  assert.equal(lamp.intensity, 0);
  assert.equal(blades, 0);
  const dirty = marks;
  assert.ok(dirty > 50);
  body.d = 45;
  body.v = 0;
  api.toggleWipers();
  for (let i = 0; i < 6; i++) tick();
  assert.ok(!rain.visible && blades > 0 && marks < dirty);
  body.d = 17;
  api.configure("Snow", "Dusk");
  tick();
  assert.ok(snow.visible && !rain.visible);
  api.configure("Fog", "Day");
  tick();
  assert.ok(scene.fog.density > clear && !snow.visible && !rain.visible);
  api.dispose();
  assert.equal(removed, 1);
  assert.equal(scene.children.length, 1);
});
