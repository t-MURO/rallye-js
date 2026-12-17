import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { sampleClimate, roadWetness } from "./climate.js";
import { carFinish } from "./atmosphere.js";
import { createTracks } from "./tracks.js";
import { createRoute } from "./routes.js";
import { createWeather } from "./weather.js";
import { createSky } from "./sky.js";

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
    len: 100,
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
  car.userData.lightPod = new T.Group();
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
  assert.equal(car.userData.lightPod.visible, false);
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
  assert.equal(car.userData.lightPod.visible, true);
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
  api.configure("Dynamic", "Day");
  assert.equal(api.current, "Clear");
  body.d = 32;
  tick();
  assert.equal(api.current, "Rain");
  assert.ok(api.wipers && rain.visible);
  assert.equal(car.userData.lightPod.visible, true);
  api.toggleWipers();
  tick();
  assert.equal(api.wipers, false);
  body.d = 66;
  tick();
  assert.ok(api.lights && !rain.visible);
  api.toggleLights();
  tick();
  assert.equal(api.lights, false);
  api.reset();
  assert.equal(api.current, "Clear");
  assert.equal(api.grip, 1);
  api.dispose();
  assert.equal(removed, 1);
  assert.equal(scene.children.length, 1);
});

test("dynamic weather varies continuously and reproduces the same fronts across route lengths", () => {
  const { current, rain, snow, grip, cloud } = sampleClimate(
    "Dynamic",
    0,
    0.38,
  );
  assert.equal(current, "Rain");
  assert.deepEqual([rain, snow, grip, cloud], [1, 0, 0.78, 0.84]);
  for (const biome of [0, 1, 2, 3]) {
    const sample = (progress) => sampleClimate("Dynamic", biome, progress);
    const start = sample(0);
    assert.deepEqual(start, sample(1));
    assert.deepEqual(start, sample(-0.05));
    assert.equal(sample(0.67).current, "Fog");
    assert.equal(sample(0.33).current, biome === 2 ? "Snow" : "Rain");
    let previous = start;
    for (let step = 1; step <= 1000; step++) {
      const climate = sample(step / 1000);
      for (const field of ["rain", "snow", "cloud", "grip", "fog"]) {
        assert.ok(climate[field] >= 0 && climate[field] <= 1);
        assert.ok(Math.abs(climate[field] - previous[field]) < 0.01);
      }
      previous = climate;
    }
  }
});

test("wet paint and local mud reset when a cached car moves to a snowy stage", () => {
  const car = new T.Group();
  car.userData.detailed = true;
  const paint = new T.MeshStandardMaterial({ name: "WR Blue Pearl" });
  const glass = new T.MeshStandardMaterial({ name: "Glazing" });
  car.add(
    new T.Mesh(new T.BoxGeometry(), paint),
    new T.Mesh(new T.BoxGeometry(), glass),
  );
  const untouched = glass.onBeforeCompile;
  const atmosphere = {
    uniforms: {
      rallyHorizon: { value: new T.Color() },
      rallyNoise: { value: new T.DataTexture() },
    },
  };
  const finish = carFinish(car, atmosphere, 3);
  assert.equal(glass.onBeforeCompile, untouched);
  const shader = { uniforms: {}, vertexShader: "", fragmentShader: "" };
  paint.onBeforeCompile(shader);
  const values = shader.uniforms;
  const body = { v: 22, slip: 0.1 };
  finish.update(0.1, body, 1, true);
  assert.ok(values.dirtLoad.value > 0);
  assert.equal(values.rallyWet.value, 1);
  const dirt = values.dirtColor.value.getHex();
  finish.dispose();
  const snow = carFinish(car, atmosphere, 2);
  snow.update(0.1, { ...body, airborne: true }, 0, false);
  assert.equal(values.dirtLoad.value, 0);
  assert.equal(values.rallyWet.value, 0);
  assert.notEqual(values.dirtColor.value.getHex(), dirt);
  snow.dispose();
});

test("tyre marks follow the world contact patches, break on jumps and survive driving out of view", () => {
  const route = createRoute({ len: 800, biome: 1 });
  const course = { route, ground: () => 2 };
  const tracks = createTracks(course, 0);
  const [lines, gravel] = tracks.objects;
  const { geometry } = lines;
  const positions = geometry.attributes.position;
  const body = { v: 22, slip: 0.3, angle: 0 };
  function drive(d) {
    body.angle = route.yaw(d);
    body.corners = [-0.8, 0.8].map((x) => ({
      x,
      z: 1.2,
      d,
      X: x,
      contact: 1,
      floor: 2,
    }));
    tracks.update(0.03, body, false);
  }
  drive(114);
  drive(115);
  assert.equal(geometry.drawRange.count, 12);
  assert.equal(gravel.count, 2);
  const left = route.point(114, -0.8);
  assert.ok(
    Math.abs((positions.getX(0) + positions.getX(1)) / 2 - left.x) < 0.001,
  );
  assert.ok(
    Math.abs((positions.getZ(0) + positions.getZ(1)) / 2 - left.z) < 0.001,
  );
  const initial = positions.array.slice(0, 24);
  body.airborne = true;
  drive(116);
  body.airborne = false;
  drive(120);
  drive(700);
  assert.equal(geometry.drawRange.count, 12);
  for (let d = 701; d < 770; d++) drive(d);
  assert.deepEqual(positions.array.slice(0, 24), initial);
  tracks.reset();
  assert.equal(geometry.drawRange.count, 0);
  assert.equal(gravel.count, 0);
});

test("every horizon closes the outer crest on both sides of the panorama seam", () => {
  const heights = new Set();
  for (const country of [
    "Finland",
    "Monaco",
    "Sweden",
    "Kenya",
    "Wales",
    "Portugal",
    "Greece",
    "Germany",
    "Japan",
    "Italy",
  ]) {
    const scene = new T.Scene();
    const { mountains } = createSky(scene, 0xffffff, 0x939393, () => 0.31, {
      character: { country },
    });
    const { position: p } = mountains.geometry.toNonIndexed().attributes;
    let left = false,
      right = false,
      high = 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      assert.ok(Number.isFinite(x + y + z));
      high = Math.max(y, high);
      if (x !== 0 || z < 550 || y < 0) continue;
      const start = i - (i % 3);
      for (let j = start; j < start + 3; j++) {
        if (p.getZ(j) < 550) continue;
        if (p.getX(j) < 0) left = true;
        if (p.getX(j) > 0) right = true;
      }
    }
    assert.ok(left && right, country);
    heights.add(high);
    if (country === "Monaco") assert.ok(high < 210);
  }
  assert.equal(heights.size, 10);
});

test("tarmac marks require a skid and their storage remains bounded on long stages", () => {
  const course = { route: { point: (d, offset) => ({ x: offset, z: -d }) } };
  const tracks = createTracks(course, 1);
  const [lines, gravel] = tracks.objects;
  const body = {
    v: 19,
    angle: 0,
    slip: 0,
    corners: [{ contact: 1, x: 0.8, z: 1.2, d: 0, X: 0.8, floor: 0 }],
  };
  const geometry = lines.geometry;
  function drive(d) {
    body.corners[0].d = d;
    tracks.update(0.03, body, false);
  }
  drive(1);
  drive(2);
  assert.equal(geometry.drawRange.count, 0);
  body.rearLock = 0.94;
  for (let d = 3; d < 10000; d++) drive(d);
  assert.equal(geometry.drawRange.count, geometry.index.count);
  assert.equal(gravel.count, 0);
  assert.ok(geometry.attributes.position.getZ(0) < -5000);
});

test("wet Welsh surfaces still spray after rain, while a dry location clears", () => {
  assert.equal(roadWetness("Wales", 0, 0), 0.32);
  assert.equal(roadWetness("Wales", 0, 1), 0);
  assert.equal(roadWetness("Wales", 1, 0), 1);
  assert.equal(roadWetness("Greece", 0, 0), 0);
  assert.ok(roadWetness("Wales", 0.5, 0) > 0.5);
});
