import * as T from "three";
import { makeWindshield } from "./windshield.js";

const climates = {
  Clear: { grip: 1, fog: 0.007, cloud: 0 },
  Rain: { grip: 0.78, fog: 0.016, cloud: 0.84 },
  Snow: { grip: 0.67, fog: 0.021, cloud: 0.8 },
  Fog: { grip: 0.94, fog: 0.035, cloud: 0.96 },
};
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
  function update(t, camera) {
    const { x, y, z } = camera.position;
    for (let i = 0; i < count; i++) {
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

function makeSpray(stage) {
  const count = 80;
  const particles = Array.from({ length: count }, () => ({
    p: new T.Vector3(),
    v: new T.Vector3(),
    age: 5,
  }));
  const cloud = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    count,
  );
  cloud.frustumCulled = false;
  cloud.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const matrix = new T.Matrix4();
  let next = 0,
    emit = 0;
  function reset() {
    for (const part of particles) part.age = 5;
    emit = 0;
    cloud.count = 0;
  }
  function update(dt, car, body, rain, snow, water) {
    const speed = Math.abs(body.v);
    const wet = rain || water,
      sand = stage === 3 && !wet && !snow;
    const material = cloud.material;
    material.color.set(
      water
        ? 0x9fcee0
        : snow || stage === 2
          ? 0xe1ecf5
          : wet
            ? stage === 1
              ? 0x9aafbf
              : 0x845431
            : [0xe9c69e, 0xabadb1, 0xe3f5ff, 0xd58450][stage],
    );
    material.opacity = wet ? 0.48 : sand ? 0.28 : 0.2;
    if (
      speed > 3 &&
      !body.airborne &&
      (stage !== 1 || wet || snow || Math.abs(body.slip) > 0.15)
    ) {
      emit += dt * Math.min(wet ? 100 : 54, speed * (wet ? 4 : 2.3));
      while (emit >= 1) {
        emit--;
        const particle = particles[next++ % count];
        const side = next % 2 ? 1 : -1;
        particle.p.set(side * 0.87, 0.13, 1.6).applyMatrix4(car.matrixWorld);
        particle.v
          .set(
            side * (0.4 + Math.random() * (wet ? 3 : 1.3)),
            wet ? 1 + Math.random() * 4 : 0.5 + Math.random() * 0.7,
            Math.random() * 2,
          )
          .applyQuaternion(car.quaternion);
        particle.age = 0;
        particle.life = wet ? 0.48 + Math.random() * 0.34 : sand ? 1.45 : 0.88;
        particle.size =
          (0.5 + Math.random() * 0.6) * (wet ? 0.21 : sand ? 1.58 : 0.75);
      }
    }
    cloud.count = 0;
    for (const particle of particles) {
      if (particle.age >= particle.life || !particle.life) continue;
      particle.age += dt;
      const fraction = particle.age / particle.life;
      if (fraction >= 1) continue;
      if (wet) particle.v.y -= dt * 9.81;
      particle.p.addScaledVector(particle.v, dt);
      const radius =
        particle.size *
        (wet ? 1 - fraction : Math.sin(fraction * Math.PI) ** 0.65);
      matrix
        .makeScale(radius, radius * 0.86, radius * 1.3)
        .setPosition(particle.p);
      cloud.setMatrixAt(cloud.count++, matrix);
    }
    cloud.instanceMatrix.needsUpdate = true;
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
  const roadside = [],
    roads = [];
  scene.traverse((o) => {
    if (o.material?.isMeshBasicMaterial && o.material.vertexColors)
      roadside.push(o.material);
    if (o.material?.isMeshLambertMaterial && o.receiveShadow) {
      o.material.flatShading = true;
      roads.push(o.material);
    }
  });
  const glass = makeWindshield();
  const rain = makeFall(1450, true),
    snow = makeFall(1300, false);
  const spray = makeSpray(stage);
  const objects = [lamp, lamp.target, rain.field, snow.field, spray.cloud];
  scene.add(...objects);
  let weather = "Clear",
    lights = false,
    wipers = false,
    elapsed = 0,
    reflectors = [],
    vehicle;
  function configure(mode, time) {
    weather = mode;
    const { fog, cloud } = climates[mode];
    const night = time === "Night",
      dusk = time === "Dusk";
    lights = night || dusk || mode === "Fog";
    wipers = weather === "Rain" || weather === "Snow";
    sun.color.set(night ? 0xa1bfff : dusk ? 0xffb17b : 0xffefd2);
    sun.intensity = (night ? 0.22 : dusk ? 1.7 : 2.25) * (1 - cloud * 0.83);
    hemi.color.set(night ? 0x729de0 : dusk ? 0xc2cbff : 0xfffaff);
    hemi.groundColor.set(night ? 0x756c88 : dusk ? 0xd18875 : 0xd2c6c2);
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
    sky.low.value.lerp(
      new T.Color(night ? 0x2c3548 : dusk ? 0x947b77 : 0xb6c1cb),
      cloud,
    );
    sky.high.value.lerp(
      new T.Color(night ? 0x111921 : dusk ? 0x475161 : 0x667789),
      cloud,
    );
    if (sky.solar)
      sky.solar.value = (night ? 0 : dusk ? 0.81 : 1) * (1 - cloud);
    scene.fog.color.copy(sky.low.value);
    scene.fog.density = fog + (night ? 0.004 : 0);
    mountains.visible = mode === "Clear";
    for (const mat of roadside)
      mat.color
        .set(night ? 0x304160 : dusk ? 0xbe9386 : 0xffffff)
        .multiplyScalar(1 - 0.32 * cloud);
    for (const mat of roads)
      mat.color.set(
        mode === "Rain" ? 0xb0bec9 : mode === "Snow" ? 0xe2edff : 0xffffff,
      );
    reset();
  }
  function reset() {
    glass.reset();
    spray.reset();
    elapsed = 0;
  }
  function update(dt, body, car, camera, view, state) {
    dt = Math.max(0, Math.min(dt, 0.1));
    elapsed += dt;
    const racing = state === "race",
      tunnel = !!course.inTunnel?.(body.d);
    const water = !!course.inWater?.(body.d);
    const wet = weather === "Rain" && !tunnel,
      flakes = weather === "Snow" && !tunnel;
    rain.field.visible = wet;
    snow.field.visible = flakes;
    if (wet) rain.update(elapsed, camera);
    if (flakes) snow.update(elapsed, camera);
    if (vehicle !== car) {
      vehicle = car;
      reflectors = [];
      car.traverse((o) => {
        if (o.material?.name === "Lamp reflector") reflectors.push(o.material);
      });
    }
    for (const mat of reflectors) {
      mat.emissive.set(0xffefbf);
      mat.emissiveIntensity = lights ? 2 : 0;
    }
    lamp.position.set(0, 0.84, -1.32).applyMatrix4(car.matrixWorld);
    lamp.target.position.set(0, -0.55, -23).applyMatrix4(car.matrixWorld);
    lamp.intensity = lights ? 66 : 0;
    const active = racing || state === "replay";
    spray.cloud.visible = active;
    if (active) spray.update(dt, car, body, wet, flakes, water);
    const grit = water
      ? 3
      : stage === 1 || body.airborne
        ? 0
        : wet
          ? 0.65
          : stage === 3
            ? 0.22
            : 0.09;
    glass.update(
      racing ? dt : 0,
      racing && view === 1,
      wipers,
      Math.abs(body.v),
      wet,
      flakes,
      grit,
    );
  }
  function dispose() {
    glass.dispose();
    scene.remove(...objects);
    for (const obj of objects) {
      obj.geometry?.dispose();
      obj.material?.map?.dispose();
      obj.material?.dispose();
      obj.dispose?.();
    }
  }
  configure("Clear", "Day");
  return {
    configure,
    update,
    reset,
    dispose,
    toggleLights() {
      lights = !lights;
    },
    toggleWipers() {
      wipers = !wipers;
    },
    get grip() {
      return climates[weather].grip;
    },
    get lights() {
      return lights;
    },
    get wipers() {
      return wipers;
    },
  };
}
