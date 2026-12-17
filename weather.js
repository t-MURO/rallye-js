import * as T from "three";
import { makeWindshield } from "./windshield.js";
import { sampleClimate, roadWetness } from "./climate.js";
import { carFinish, createAtmosphere } from "./atmosphere.js";
import { createTracks } from "./tracks.js";

const wrap = (v, n) => v - n * Math.floor(v / n);

// Repeating world-space volumes move across the camera as the car drives.
// One draw call for streaks or snow, with depth testing behind trees and glass.
function makeFall(count, rain) {
  const stride = rain ? 6 : 3;
  const seeds = Float32Array.from({ length: count * 3 }, () => Math.random());
  const geometry = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(count * stride), 3);
  positions.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position", positions);
  const args = {
    transparent: true,
    opacity: rain ? 0.28 : 0.86,
    depthWrite: false,
    color: rain ? 0xb7d8f6 : 0xffffff,
  };
  const field = rain
    ? new T.LineSegments(geometry, new T.LineBasicMaterial(args))
    : new T.Points(geometry, new T.PointsMaterial({ ...args, size: 0.081 }));
  if (!rain) {
    const flake = document.createElement("canvas");
    flake.width = flake.height = 16;
    const c = flake.getContext("2d");
    const gradient = c.createRadialGradient(8, 8, 2, 8, 8, 8);
    gradient.addColorStop(0, "white");
    gradient.addColorStop(1, "#ffffff00");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 16, 16);
    field.material.map = new T.CanvasTexture(flake);
  }
  field.frustumCulled = false;
  function update(t, camera, intensity) {
    const visible = Math.ceil(count * Math.sqrt(intensity));
    field.material.opacity = args.opacity * Math.sqrt(intensity);
    geometry.setDrawRange(0, visible * (rain ? 2 : 1));
    const { x, y, z } = camera.position;
    for (let i = 0; i < visible; i++) {
      const p = i * stride,
        s = i * 3;
      const wind = rain ? t * 1.6 : t * 0.85 + Math.sin(t * 2 + i);
      const dx = wrap(seeds[s] * 38 + wind - x + 19, 38) - 19;
      const dy =
        wrap(seeds[s + 1] * 14 - t * (rain ? 18 : 2.5) - y + 7, 14) - 7;
      const dz = wrap(seeds[s + 2] * 38 - z + 19, 38) - 19;
      const hide = dx * dx + dy * dy + dz * dz < 1.6 ? 30 : 0;
      positions.array[p] = x + dx;
      positions.array[p + 1] = y + dy + hide;
      positions.array[p + 2] = z + dz;
      if (rain) {
        positions.array[p + 3] = x + dx - 0.034;
        positions.array[p + 4] = y + dy + 0.39 + hide;
        positions.array[p + 5] = z + dz;
      }
    }
    positions.needsUpdate = true;
  }
  return { field, update };
}

// Soft-edged dust and spray share a single instanced quad draw call.
function sprayTexture() {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x / 32 - 1,
        dy = y / 32 - 1;
      const radius = Math.hypot(dx, dy);
      const cloud = Math.max(0, 1 - radius * radius);
      const texture =
        0.78 +
        0.12 * Math.sin(dx * 18 + dy * 14) * Math.cos(dy * 21) +
        0.1 * Math.cos(dy * 13 - dx * 8);
      const i = (y * size + x) * 4;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = 255;
      pixels[i + 3] = 255 * cloud * cloud * texture;
    }
  }
  const map = new T.DataTexture(pixels, size, size);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function makeSpray(stage, country) {
  const count = 320;
  const particles = Array.from({ length: count }, () => ({
    p: new T.Vector3(),
    v: new T.Vector3(),
    color: new T.Color(),
    age: 5,
    life: 0,
  }));
  const cloud = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.66,
      map: sprayTexture(),
      depthWrite: false,
    }),
    count,
  );
  cloud.frustumCulled = false;
  cloud.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const matrix = new T.Matrix4();
  const scale = new T.Vector3();
  const dirt = { Greece: 0xd9c4a4, Portugal: 0xd69b69, Wales: 0x9a7959 };
  const dry = new T.Color(
    dirt[country] ?? [0xe9c69e, 0xabadb1, 0xe3f5ff, 0xd58450][stage],
  );
  const mud = new T.Color(
    stage === 1 ? 0x9aafbf : country === "Wales" ? 0x583a26 : 0x845431,
  );
  const ice = new T.Color(0xe1ecf5);
  const waterTint = new T.Color(0xbde4ef);
  const litDust = new T.Color(),
    local = new T.Vector3(),
    inverse = new T.Matrix4();
  let next = 0,
    emit = 0;
  function reset() {
    for (const part of particles) part.life = 0;
    emit = cloud.count = 0;
  }
  function update(dt, car, body, rain, snow, water, camera) {
    const speed = Math.abs(body.v);
    const wet = water ? 1 : rain;
    const sand = stage === 3 && wet < 0.1 && snow < 0.1;
    if (
      speed > 3 &&
      !body.airborne &&
      (stage !== 1 || wet || snow || Math.abs(body.slip) > 0.15)
    ) {
      emit +=
        dt *
        (water
          ? Math.min(510, speed * 23)
          : Math.min(64 + wet * 97, speed * (2.9 + wet * 2.8)));
      while (emit >= 1) {
        emit--;
        const particle = particles[next++ % count];
        const side = next % 2 ? 1 : -1;
        const front = water && next % 4 < 2;
        const impulse = water ? Math.min(1, speed / 21) : 0;
        const wheel =
          car.userData.wheels?.[(front ? 0 : 2) + (side > 0 ? 1 : 0)];
        if (wheel)
          particle.p.set(
            wheel.position.x + side * 0.065,
            wheel.position.y - (wheel.userData.radius ?? 0.33) + 0.11,
            wheel.position.z + (front ? 0 : 0.15),
          );
        else particle.p.set(side * 0.87, 0.13, front ? -1.32 : 1.48);
        particle.p.applyMatrix4(car.matrixWorld);
        particle.v
          .set(
            side *
              (0.4 +
                impulse * 2 +
                Math.random() * (1.3 + wet * 1.7 + impulse * 3.2)),
            0.5 + wet * 0.5 + Math.random() * (0.7 + 3.3 * wet + impulse * 3),
            Math.random() * 2 - impulse * speed * 0.27,
          )
          .applyQuaternion(car.quaternion);
        particle.age = 0;
        particle.droplet = water && Math.random() < 0.47;
        particle.life = water
          ? 0.55 + Math.random() * 0.38
          : wet > 0.3
            ? 0.48 + Math.random() * 0.34
            : sand
              ? 1.45
              : 0.88;
        particle.size =
          (0.5 + Math.random() * 0.6) *
          (particle.droplet
            ? 0.055
            : water
              ? 0.37 + impulse * 0.29
              : sand
                ? 1.4
                : 0.8 - 0.47 * wet);
        particle.gravity = wet * 9.81;
        particle.color.copy(dry).lerp(mud, rain).lerp(ice, snow);
        if (water)
          particle.color
            .copy(waterTint)
            .multiplyScalar(
              particle.droplet ? 1.8 : 0.86 + Math.random() * 0.32,
            );
      }
    }
    cloud.count = 0;
    if (body.night) inverse.copy(car.matrixWorld).invert();
    for (const particle of particles) {
      if (particle.age >= particle.life) continue;
      particle.age += dt;
      const fraction = particle.age / particle.life;
      if (fraction >= 1) continue;
      particle.v.y -= dt * particle.gravity;
      particle.p.addScaledVector(particle.v, dt);
      const radius =
        particle.size *
        (particle.gravity > 3
          ? 1 - fraction
          : Math.sin(fraction * Math.PI) ** 0.65);
      scale.set(radius, radius * (particle.droplet ? 2.2 : 0.82), 1);
      matrix.compose(particle.p, camera.quaternion, scale);
      litDust.copy(particle.color);
      if (body.night) {
        local.copy(particle.p).applyMatrix4(inverse);
        const beam =
          body.lights && local.z < -1 && Math.abs(local.x) < -local.z * 0.54;
        litDust.multiplyScalar(beam ? 1.32 : 1 - body.night * 0.77);
        if (local.z > 1 && local.z < 5) litDust.r += 0.14 * (1 - fraction);
      }
      cloud.setColorAt(cloud.count, litDust);
      cloud.setMatrixAt(cloud.count++, matrix);
    }
    if (cloud.count) {
      cloud.instanceMatrix.needsUpdate = true;
      cloud.instanceColor.needsUpdate = true;
    }
  }
  reset();
  return { cloud, update, reset };
}

export function createWeather(course, stage) {
  const { scene, sun, dome, mountains } = course;
  const sky = dome.material.uniforms;
  const horizon = sky.low.value.clone(),
    zenith = sky.high.value.clone();
  const hemi = scene.children.find((o) => o.isHemisphereLight);
  const lamp = new T.SpotLight(0xffedc4, 0, 76, Math.PI * 0.176, 0.84, 0.52);
  const props = new Set(),
    roads = new Set();
  if (course.roadMaterial) roads.add(course.roadMaterial);
  if (course.propsMaterial) props.add(course.propsMaterial);
  for (const mat of roads) mat.flatShading = true;
  const atmosphere = createAtmosphere(course, roads, props, lamp);
  const tracks = createTracks(course, stage);
  const glass = makeWindshield();
  const rain = makeFall(1450, true),
    snow = makeFall(1300, false);
  const country = course.character?.country;
  const spray = makeSpray(stage, country);
  const objects = [
    lamp,
    lamp.target,
    rain.field,
    snow.field,
    spray.cloud,
    ...tracks.objects,
  ];
  scene.add(...objects);
  const climate = {};
  const horizonCloud = new T.Color(),
    zenithCloud = new T.Color();
  const wetRoad = new T.Color(0xb7c5cf),
    snowRoad = new T.Color(0xe2edff);
  let mode = "Clear",
    night = false,
    dusk = false;
  let lightOverride,
    wiperOverride,
    elapsed = 0,
    reflectors = [],
    vehicle,
    finish;
  const headlights = () =>
    lightOverride ?? (night || dusk || climate.current === "Fog");
  const wipers = () => wiperOverride ?? climate.rain + climate.snow > 0.06;
  function sample(d) {
    sampleClimate(mode, stage, d / (course.len || 1), climate);
    climate.wetness = roadWetness(country, climate.rain, climate.snow);
    return api;
  }
  function lighting() {
    const { fog, cloud } = climate;
    sun.intensity = (night ? 0.22 : dusk ? 1.7 : 2.25) * (1 - cloud * 0.83);
    hemi.intensity = (night ? 0.31 : dusk ? 0.84 : 1.64) * (1 - cloud * 0.19);
    sky.low.value.copy(horizon);
    sky.high.value.copy(zenith);
    if (night) {
      sky.low.value.set(0x1e3049);
      sky.high.value.set(0x060c20);
    } else if (dusk) {
      sky.low.value.set(0xff9f58);
      sky.high.value.set(0x4f4e89);
    }
    sky.low.value.lerp(horizonCloud, cloud);
    sky.high.value.lerp(zenithCloud, cloud);
    if (sky.solar)
      sky.solar.value = (night ? 0 : dusk ? 0.81 : 1) * (1 - cloud);
    scene.fog.color.copy(sky.low.value);
    scene.fog.density = fog + (night ? 0.004 : 0);
    mountains.visible = cloud < 0.75;
    if (mountains.material) {
      mountains.material.opacity = Math.max(0, 1 - cloud / 0.75);
      mountains.material.color.set(
        night ? 0x304160 : dusk ? 0xbe9386 : 0xffffff,
      );
    }
    for (const mat of props)
      mat.color
        .set(night ? 0x304160 : dusk ? 0xbe9386 : 0xffffff)
        .multiplyScalar(1 - 0.32 * cloud);
    for (const mat of roads)
      mat.color
        .set(0xffffff)
        .lerp(wetRoad, climate.wetness)
        .lerp(snowRoad, climate.snow);
  }
  function configure(weather, time) {
    mode = weather;
    night = time === "Night";
    dusk = time === "Dusk";
    lightOverride = wiperOverride = undefined;
    sun.color.set(night ? 0xa1bfff : dusk ? 0xffb17b : 0xffefd2);
    hemi.color.set(night ? 0x729de0 : dusk ? 0xc2cbff : 0xfffaff);
    hemi.groundColor.set(night ? 0x756c88 : dusk ? 0xd18875 : 0xd2c6c2);
    horizonCloud.set(night ? 0x2c3548 : dusk ? 0x947b77 : 0xb6c1cb);
    zenithCloud.set(night ? 0x111921 : dusk ? 0x475161 : 0x667789);
    reset();
  }
  function reset(replay = false) {
    glass.reset();
    spray.reset();
    if (!replay) {
      finish?.reset();
      tracks.reset();
      sample(0);
      lighting();
    }
    elapsed = 0;
  }
  function update(dt, body, car, camera, view, state) {
    dt = Math.max(0, Math.min(dt, 0.1));
    elapsed += dt;
    const racing = state === "race";
    const active = racing || state === "replay";
    if (mode === "Dynamic") {
      sample(active ? body.d : 0);
      lighting();
    }
    const tunnel = !!course.inTunnel?.(body.d);
    const water = !!course.inWater?.(body.d);
    const wet = tunnel ? 0 : climate.rain;
    const surfaceWater = tunnel ? 0 : climate.wetness;
    const flakes = tunnel ? 0 : climate.snow;
    rain.field.visible = wet > 0.001;
    snow.field.visible = flakes > 0.001;
    if (rain.field.visible) rain.update(elapsed, camera, wet);
    if (snow.field.visible) snow.update(elapsed, camera, flakes);
    if (vehicle !== car) {
      finish?.dispose();
      vehicle = car;
      finish = carFinish(car, atmosphere, stage, country);
      reflectors = [];
      car.traverse((o) => {
        if (o.material?.name === "Lamp reflector") reflectors.push(o.material);
      });
    }
    finish.update(racing ? dt : 0, body, surfaceWater, water);
    // The crew fits the lamp pod before a low-visibility stage. Switching
    // the lights off or driving out of fog leaves the hardware in place.
    if (car.userData.lightPod)
      car.userData.lightPod.visible =
        night || dusk || mode === "Fog" || mode === "Dynamic";
    for (const mat of reflectors) {
      mat.emissive.set(0xffefbf);
      mat.emissiveIntensity = headlights() ? 2 : 0;
    }
    lamp.position.set(0, 0.84, -1.32).applyMatrix4(car.matrixWorld);
    lamp.target.position.set(0, -0.55, -23).applyMatrix4(car.matrixWorld);
    lamp.intensity = headlights() ? 66 : 0;
    atmosphere.update(elapsed, climate, car, tunnel);
    spray.cloud.visible = active;
    if (active)
      spray.update(dt, car, body, surfaceWater, flakes, water, camera);
    if (racing && dt > 0) tracks.update(dt, body, water);
    const grit = water
      ? 4.5
      : stage === 1 || body.airborne
        ? 0
        : (stage === 3 ? 0.22 : 0.09) + surfaceWater * 0.56;
    glass.update(
      racing ? dt : 0,
      racing && view === 1,
      wipers(),
      Math.abs(body.v),
      wet,
      flakes,
      grit,
      body.damage ?? 0,
      car,
      body.longitudinalLoad,
      body.lateralLoad,
    );
  }
  function dispose() {
    finish?.dispose();
    atmosphere.dispose();
    glass.dispose();
    scene.remove(...objects);
    for (const obj of objects) {
      obj.geometry?.dispose();
      obj.material?.map?.dispose();
      obj.material?.dispose();
      obj.dispose?.();
    }
  }
  const api = {
    configure,
    update,
    reset,
    sample,
    dispose,
    toggleLights() {
      lightOverride = !headlights();
    },
    toggleWipers() {
      wiperOverride = !wipers();
    },
    get lights() {
      return headlights();
    },
    get wipers() {
      return wipers();
    },
    get current() {
      return climate.current;
    },
    get grip() {
      return climate.grip;
    },
    get rain() {
      return climate.rain;
    },
    get wetness() {
      return climate.wetness;
    },
    get snow() {
      return climate.snow;
    },
  };
  configure("Clear", "Day");
  return api;
}
