import * as T from "three";
import { createObstacles } from "./impacts.js";
import { stageFeatures } from "./landmarks.js";
import { makeTerrain } from "./terrain.js";
import { createRoadTexture } from "./road-textures.js";
import { drawScenery, createCrowd } from "./scenery.js";
import { batch } from "./stage-mesh.js";
import { raceSigns } from "./race-signs.js";
import { createSky } from "./sky.js";
import { previewRoute } from "./locations.js";
export { stages } from "./locations.js";

function randomStream(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

const stride = 80;
const zero = () => 0;

// A single fixed terrain and object layout is shared by both directions.
// Only the progress coordinate and side change at the game boundary.
export function makeStage(index, variant = 0, reverse = false) {
  const info = previewRoute(index, variant, reverse);
  const {
    len,
    route,
    biome: n,
    seed,
    character,
    road,
    grass,
    leaf,
    haze,
    sky,
  } = info;
  const scene = new T.Scene();
  const toRace = (d) => (reverse ? len - d : d);
  const side = reverse ? -1 : 1;
  const toWorld = (d, lane = 0) => route.point(toRace(d), side * lane);
  const limit = (d, s) => route.limit(toRace(d), s * side);
  const y = (d) => route.y(toRace(d));
  const features = stageFeatures(n, len, character);
  const terrain = makeTerrain(
    n,
    {
      x: zero,
      y,
      yaw: zero,
      heading: (d) => route.yaw(toRace(d)),
      len,
      features,
    },
    randomStream(seed),
  );
  const ground = (d, offset) => terrain.ground(toRace(d), side * offset);
  const skyBox = createSky(scene, haze, sky, randomStream(seed + 1), info);
  const roadMaterial = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    map: createRoadTexture(n),
  });
  const propsMaterial = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    vertexColors: true,
  });
  const chunks = new Map(),
    surfaces = [],
    props = [];
  const crowd = createCrowd(scene, props, toWorld);
  const mapPoint = ([lane, h, z]) => [lane * side, h, -toRace(-z)];
  const first = -320,
    last = Math.ceil((len + 260) / stride) * stride;
  function build(from) {
    if (chunks.has(from)) return chunks.get(from);
    if (from < first || from >= last) return;
    const b = batch(scene, toWorld, limit);
    const surface = batch(scene, toWorld, limit, {
      ground: terrain.ground,
      halfWidth: features.halfWidth,
    });
    const collisions = createObstacles();
    const obstacles = {
      add(a, b, r, kind) {
        collisions.add(mapPoint(a), mapPoint(b), r, kind);
      },
    };
    const start = props.length;
    drawScenery({
      b,
      surface,
      from,
      n,
      len,
      rand: randomStream(seed ^ Math.imul(from + 493, 0x45d9f3b)),
      ground: terrain.ground,
      y,
      features,
      obstacles,
      terrain,
      leaf,
      grass,
      road,
      character,
      limit,
      props,
    });
    // Fill the small gap where terrain strips meet between the opposing
    // legs of a hairpin. The overlap slopes away below the playable surface.
    for (const side of [-1, 1]) {
      let previous;
      for (let d = from; d <= from + stride; d++) {
        const extent = limit(d, side);
        const edge = extent * side;
        const h = terrain.ground(d, edge);
        const outer = edge + side * Math.min(30, extent * 0.23);
        const inner = [edge, h, -d];
        const foot = [outer, h - Math.max(4, extent * 0.14), -d];
        if (previous)
          b.quad(
            previous.inner,
            previous.foot,
            foot,
            inner,
            n === 1 ? 0x857a70 : grass,
            0.71,
          );
        previous = { inner, foot };
      }
    }
    const mesh = surface.finish(roadMaterial);
    mesh.receiveShadow = true;
    const scenery = b.finish(propsMaterial);
    scenery.castShadow = true;
    const chunk = { mesh, scenery, collisions, crowd: props.slice(start) };
    surfaces.push(mesh);
    chunks.set(from, chunk);
    return chunk;
  }
  function release(from, chunk) {
    for (const obj of [chunk.mesh, chunk.scenery]) {
      obj.removeFromParent();
      obj.geometry.dispose();
    }
    surfaces.splice(surfaces.indexOf(chunk.mesh), 1);
    for (const person of chunk.crowd) props.splice(props.indexOf(person), 1);
    chunks.delete(from);
  }
  // The driving loop and replay can jump independently of the visible window.
  // Generate collisions synchronously on entry, even without a render frame.
  const obstacles = {
    near(d) {
      const s = toRace(d);
      const start = Math.floor((s - 4) / stride) * stride;
      const end = Math.floor((s + 4) / stride) * stride;
      const here = build(start)?.collisions.near(d);
      if (start === end) return here;
      const next = build(end)?.collisions.near(d);
      return here && next ? here.concat(next) : (here ?? next);
    },
  };
  const centers = [];
  for (let from = first; from < last; from += stride)
    centers.push({ from, ...toWorld(from + stride / 2) });
  let lastCheck = -Infinity,
    lastRange = 0;
  function update(d, time) {
    const range = Math.max(175, Math.min(400, 2.4 / scene.fog.density));
    if (Math.abs(d - lastCheck) > 6 || Math.abs(range - lastRange) > 10) {
      lastRange = range;
      lastCheck = d;
      const car = route.point(d);
      for (const { from, x, z } of centers) {
        const dist = Math.hypot(car.x - x, car.z - z);
        if (dist < range + 85) build(from);
        const chunk = chunks.get(from);
        if (!chunk) continue;
        if (dist > range + 185) release(from, chunk);
        else chunk.mesh.visible = chunk.scenery.visible = dist < range + 60;
      }
    }
    crowd.update(time, toRace(d));
  }
  const course = {
    ...info,
    ...skyBox,
    scene,
    roadMaterial,
    propsMaterial,
    surfaces,
    x: zero,
    y: route.y,
    yaw: route.yaw,
    ground,
    toWorld,
    obstacles,
    update,
    features:
      features.sites
        ?.map((site) => ({
          ...site,
          start: toRace(reverse ? site.end : site.start),
          end: toRace(reverse ? site.start : site.end),
          center: toRace(site.center),
        }))
        .sort((a, b) => a.center - b.center) ?? [],
  };
  for (const name of [
    "inWater",
    "inTunnel",
    "onIce",
    "onBridge",
    "onCrossing",
    "inVillage",
    "halfWidth",
  ])
    if (features[name]) course[name] = (d) => features[name](toRace(d));
  course.startLights = raceSigns(course);
  update(0, 0);
  return course;
}
