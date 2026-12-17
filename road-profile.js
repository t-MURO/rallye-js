import { stageFeatures } from "./landmarks.js";
import { makeTerrain } from "./terrain.js";

export function randomStream(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

const zero = () => 0;

// A single fixed terrain and object layout is shared by both directions.
// Only the progress coordinate and side change at the game boundary.
export function roadProfile({
  len,
  route,
  reverse,
  seed,
  biome: n,
  character,
}) {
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
      character:
        character?.coastal && reverse
          ? { ...character, seaLevel: character.seaLevel - y(0) }
          : character,
    },
    randomStream(seed),
  );
  const ground = (d, offset) => terrain.ground(toRace(d), side * offset);
  return {
    x: zero,
    terrain,
    features,
    ground,
    toRace,
    side,
    toWorld,
    limit,
    y,
  };
}
