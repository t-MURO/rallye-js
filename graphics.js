import * as T from "three";
import skyPhoto from "./models/day-sky.jpg?url&inline";
import { createRoadTexture } from "./road-textures.js";

const presets = {
  Performance: { ratio: 1, shadow: 1024, detail: 0.75 },
  Balanced: { ratio: 1.7, shadow: 2048, detail: 1 },
  High: { ratio: 2, shadow: 3072, detail: 2 },
};
const key = "rallye-quality-1";
let quality = "Balanced";
try {
  const saved = localStorage.getItem(key);
  if (Object.hasOwn(presets, saved)) quality = saved;
} catch {}
export const graphicsPicker = `<label>Graphics quality<select id="quality">${Object.keys(
  presets,
)
  .map((name) => `<option>${name}</option>`)
  .join("")}</select></label>`;
export const pixelRatio = () =>
  Math.min(devicePixelRatio, presets[quality].ratio);

const photo = new T.TextureLoader().load(skyPhoto);
photo.colorSpace = T.SRGBColorSpace;
photo.wrapS = T.RepeatWrapping;
let probe, lastCapture;
export function applyGraphics(course) {
  const { shadow, detail } = presets[quality];
  const sun = course.sun;
  if (sun.shadow.mapSize.x !== shadow) {
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.mapSize.set(shadow, shadow);
  }
  sun.shadow.radius = quality === "High" ? 2 : 1;
  const u = course.dome.material.uniforms;
  u.panorama.value = photo;
  u.detailLevel.value = detail;
  u.liveReflection.value = null;
  u.probeOn.value = 0;
  lastCapture = -Infinity;
  if (detail !== 1 || course.roadMaterial.map.image.width !== 1024) {
    course.roadMaterial.map.dispose();
    course.roadMaterial.map = createRoadTexture(
      course.biome,
      course.character,
      detail,
    );
  }
}

export function bindGraphics(course, resize) {
  const picker = document.getElementById("quality");
  picker.value = quality;
  picker.onchange = () => {
    quality = picker.value;
    try {
      localStorage.setItem(key, quality);
    } catch {}
    applyGraphics(course);
    resize();
  };
}

export function reflectStage(renderer, course, car, now) {
  if (quality !== "High" || !car.visible || now - lastCapture < 480) return;
  lastCapture = now;
  probe ??= new T.CubeCamera(0.35, 900, new T.WebGLCubeRenderTarget(96));
  probe.position.copy(car.position);
  probe.position.y += 1.2;
  const shadows = renderer.shadowMap.autoUpdate;
  car.visible = false;
  renderer.shadowMap.autoUpdate = false;
  try {
    probe.update(renderer, course.scene);
    const u = course.dome.material.uniforms;
    u.liveReflection.value = probe.renderTarget.texture;
    u.probeOn.value = 1;
  } finally {
    car.visible = true;
    renderer.shadowMap.autoUpdate = shadows;
  }
}

// All extra parts are mounted on the rigid car. Disc rotation follows its
// hub while the damper spans the gap between hub and upper attachment.
const fitted = new WeakMap();
function fit(car) {
  const rig = new T.Group();
  rig.name = "Running gear";
  car.add(rig);
  const glass = new Set();
  car.traverse((o) => {
    if (o.material?.name === "Glazing") glass.add(o.material);
  });
  const hubs = car.userData.wheels.map((w) => {
    const disc = new T.Mesh(
      new T.RingGeometry(0.078, 0.158, 28),
      new T.MeshStandardMaterial({
        color: 0x544e49,
        emissive: 0xff3608,
        emissiveIntensity: 0,
        side: T.DoubleSide,
      }),
    );
    const strut = new T.Mesh(
      new T.CylinderGeometry(0.036, 0.036, 1, 8),
      new T.MeshStandardMaterial({ color: 0xe9a33c, metalness: 0.5 }),
    );
    rig.add(disc, strut);
    return { disc, strut, w };
  });
  const flame = new T.Group();
  for (const [color, r, length] of [
    [0xff6114, 0.052, 0.44],
    [0xffec9c, 0.038, 0.29],
    [0x9abaff, 0.03, 0.13],
  ]) {
    const jet = new T.Mesh(
      new T.ConeGeometry(r, length, 9),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    jet.rotation.x = Math.PI / 2;
    jet.position.z = length * 0.5;
    flame.add(jet);
  }
  flame.position.set(-0.42, 0.25, (car.userData.footprint?.rear ?? 2) - 0.015);
  rig.add(flame);
  return { hubs, flame, rig, glass, flash: 0, throttle: 0 };
}

export function runningGearEffects(car, body, dt, racing, flash = 0) {
  if (!car.userData.detailed) return;
  if (!fitted.has(car)) fitted.set(car, fit(car));
  const parts = fitted.get(car);
  for (const mat of parts.glass) {
    const target =
      quality === "High" && probe ? probe.renderTarget.texture : photo;
    if (mat.envMap !== target) {
      if (target === photo) photo.mapping = T.EquirectangularReflectionMapping;
      mat.envMap = target;
      mat.envMapIntensity = 0.42;
      mat.needsUpdate = true;
    }
  }
  for (const [i, { disc, strut, w }] of parts.hubs.entries()) {
    const side = Math.sign(w.position.x);
    disc.position.copy(w.position);
    disc.position.x += side * 0.055;
    disc.rotation.y = Math.PI / 2 + w.rotation.y;
    disc.material.emissiveIntensity = racing
      ? T.MathUtils.smoothstep(body.corners[i].brakeTemp, 340, 670) * 3
      : 0;
    strut.position.copy(w.position);
    strut.position.x -= side * 0.18;
    strut.scale.y = Math.max(0.1, 0.77 - w.position.y);
    strut.position.y += strut.scale.y * 0.5;
  }
  if (!racing) parts.flash = 0;
  else if (
    ((parts.throttle > 0.74 && body.throttle < 0.12) ||
      (body.shiftTimer > 0 && !parts.shifting)) &&
    body.rpm > 4500 &&
    body.boost > 0.26
  )
    parts.flash = 0.13;
  if (racing && flash > 0) parts.flash = Math.max(parts.flash, flash * 0.13);
  parts.shifting = body.shiftTimer > 0;
  parts.throttle = body.throttle;
  parts.flame.visible = parts.flash > 0;
  parts.flame.scale.z = 0.4 + parts.flash * 5.5;
  parts.flash = Math.max(0, parts.flash - dt);
}
