import { measuredProfile } from "./world-profile.js";
import { rangeWeight } from "./regions.js";
// All distances are metres along the road centreline in the horizontal plane.
// Three.js looks down -Z. Positive yaw turns left and positive offsets go right.
const { PI, sin, cos, abs, min, max } = Math;
const clamp = (x, lo, hi) => min(hi, max(lo, x));
function ease(t) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}

// Ramp the curvature up and back down at each end of the circular section.
function elbow(t, length) {
  const transition = 8;
  const u = clamp(t, 0, length);
  const arc = length - transition;
  if (u < transition) return (u * u) / (2 * transition * arc);
  if (u > arc) return 1 - (length - u) ** 2 / (2 * transition * arc);
  return (u - transition / 2) / arc;
}

// Vary the cadence as well as the speed: military roads run in straighter
// blocks, vineyards have squared turns, and Japanese lanes rarely straighten.
function regionalHeading(character, d, phase) {
  const u = d / character.rhythm[character.variant];
  switch (character.country) {
    case "Greece":
      return (
        0.51 * sin(u / 67 + phase) +
        0.28 * sin(u / 29 + 1.5 * phase) +
        0.21 * sin(u / 16 + 1.2) +
        0.087 * sin(u / 8)
      );
    case "Portugal":
      return (
        0.42 * sin(u / 52 + phase) +
        0.34 * sin(u / 30) +
        0.18 * sin(u / 15 + phase) +
        0.105 * sin(u / 9.3)
      );
    case "Japan":
      return (
        0.5 * sin(u / 45 + phase) +
        0.29 * sin(u / 26 + 1.55 * phase) +
        0.19 * sin(u / 15) +
        0.115 * sin(u / 11 + phase)
      );
    case "Wales":
      return (
        0.42 * sin(u / 87 + phase) +
        0.44 * sin(u / 31 + 0.9 * phase) +
        0.11 * sin(u / 11) +
        0.15 * sin(u / 17 + phase)
      );
    case "Italy":
      return (
        0.52 * sin(u / 54 + phase) +
        0.3 * sin(u / 25) +
        0.19 * sin(u / 16 + 0.6 * phase) +
        0.096 * sin(u / 9.5 + phase)
      );
    case "Germany": {
      const field =
        0.53 * Math.tanh(2.5 * sin(u / 47 + phase)) +
        0.29 * Math.tanh(1.7 * sin(u / 19)) +
        0.19 * sin(u / 88);
      const range =
        0.56 * Math.tanh(3.2 * sin(u / 73)) +
        0.33 * Math.tanh(2.3 * sin(u / 42 + phase)) +
        0.14 * sin(u / 13);
      const blend = rangeWeight(character, d);
      return (1 - blend) * field + blend * range;
    }
  }
}

function profile({ len, biome, variant, seed, character = {} }) {
  const phase = ((seed % 257) / 257) * 2 * PI;
  function base(d) {
    const u = d / (1 - biome * 0.029);
    return (
      (biome === 1 ? 1.32 : 1) *
      (23 * sin(u / 53 + biome) +
        11 * sin(u / 28) +
        35 * sin(u / 94 - biome) +
        5 * sin(u / 15 + biome)) *
      (1 - Math.exp(-((d / 63) ** 2)))
    );
  }
  const pairs = [];
  const regional = !!character.rhythm;
  const hasPasses = regional
    ? !(
        (character.country === "Germany" && variant === 1) ||
        (character.country === "Wales" && variant === 0)
      )
    : biome === 1 || variant === 2;
  if (hasPasses) {
    const first = regional
      ? character.passes[0] + variant * 51
      : biome === 1
        ? [144, 246, 185][variant]
        : 590;
    const spacing = regional
      ? character.passes[1] * [1, 0.9, 1.15][variant]
      : biome === 1
        ? [520, 495, 655][variant]
        : [1340, 0, 1620, 1900][biome];
    for (let d = first, i = 0; d + 260 < len; i++) {
      const radius =
        (biome === 1 ? 16 : character.country === "Greece" ? 17 : 21) +
        2 * ((i + variant) % 3);
      const length = PI * radius + 8;
      const gap = 45 + 8 * ((i + 1) % 3);
      const start = d - length / 2;
      const direction = (i + variant) % 2 ? -1 : 1;
      pairs.push({
        start,
        length,
        gap,
        direction,
        end: start + 2 * length + gap,
      });
      // Preserve the original Turini landmarks. Elsewhere, vary the length
      // of the approach and the rhythm of the following section by stage.
      d +=
        spacing *
        (!regional && variant === 0 ? 1 : 1 + 0.17 * sin(i * 2.7 + phase));
    }
  }
  function heading(d) {
    let a;
    if (regional) a = regionalHeading(character, d, phase);
    else if (variant === 0) a = -Math.atan(base(d + 0.5) - base(d - 0.5));
    else {
      const u = d / [1, 0.9, 0.82, 1.15][biome];
      a =
        0.46 * sin(u / 71 + phase) +
        0.36 * sin(u / 37 - biome) +
        0.23 * sin(u / 17 + phase) +
        0.11 * sin(u / 10.5 + biome);
      if (variant === 2) a = 0.83 * a + 0.32 * sin(u / 172);
    }
    a *=
      ease((d - 12) / (regional ? 46 : 32)) *
      ease((len - d - 18) / (regional ? 48 : 42));
    for (const { start, length, gap, end, direction } of pairs) {
      if (d < start - 108 || d > end + 108) continue;
      if (d < start) return a * ease((start - d - 60) / 48);
      if (d > end) return a * ease((d - end - 60) / 48);
      return (
        direction *
        PI *
        (elbow(d - start, length) - elbow(d - start - length - gap, length))
      );
    }
    return a;
  }
  // Put blind crests before braking zones. Away from the passes the crests
  // are broader and less frequent on snow than on the Finnish gravel roads.
  const crests = pairs.map(({ start }) => start - 23);
  const spacing = character.crestGap ?? [305, 515, 450, 390][biome];
  for (
    let d = 104 + (variant ? seed % 105 : biome * 32);
    d < len - 65;
    d += spacing
  ) {
    if (!pairs.some(({ start, end }) => d > start - 85 && d < end + 65))
      crests.push(d);
  }
  crests.sort((a, b) => a - b);
  function slope(d) {
    const u = variant ? d * (1 + 0.07 * variant) + phase * 21 : d;
    const rolling =
      (4 / 59) * cos(u / 59) +
      (2 / 31) * cos(u / 31 + biome) +
      (9 / 147) * cos(u / 147);
    const terrain = rolling * [1, 0.93, 0.67, 0.85][biome];
    let grade = terrain;
    if (regional) {
      const scale = character.country === "Germany" ? 0.46 : 0.76;
      const trend = character.rises[variant];
      grade =
        terrain * scale +
        (variant === 2 ? trend * sin(d / 670 + phase) : trend) +
        0.027 * sin(d / 218 + phase);
    } else if (variant === 1) {
      // The short technical stages descend through successive braking zones.
      grade =
        0.65 * terrain +
        0.035 * sin(d / 285 + phase) -
        [0.023, 0.055, 0.014, 0.028][biome];
    } else if (variant === 2) {
      // Long stages alternate sustained climbs and descents with flat valleys.
      grade =
        0.6 * terrain +
        0.054 * sin(d / 780 + phase) +
        0.031 * sin(d / 320 + biome);
    }
    for (const crest of crests) {
      if (crest > d + 48) break;
      if (d - crest > 48) continue;
      const t = (d - crest) / (biome === 0 ? 10 : 14);
      grade *= 1 - Math.exp(-0.25 * t * t);
      grade -= [0.144, 0.121, 0.089, 0.117][biome] * t * Math.exp(-0.5 * t * t);
    }
    const apron = ease((d - 12) / 32) * ease((len - d - 18) / 42);
    return 0.17 * Math.tanh(grade / 0.17) * apron;
  }
  return { heading, slope, pairs, crests };
}

export function createRoute({
  len,
  survey,
  biome = 0,
  character,
  variant = character?.variant ?? 0,
  reverse = false,
  seed = character?.seed ?? 987 + biome,
}) {
  const {
    heading,
    slope,
    pairs,
    crests,
    hairpins: measuredHairpins,
  } = survey
    ? measuredProfile(survey)
    : profile({
        len,
        biome,
        variant,
        seed,
        character,
      });
  const count = Math.ceil(len);
  const step = len / count;
  const xs = new Float64Array(count + 1),
    zs = new Float64Array(count + 1);
  const angles = new Float64Array(count + 1),
    heights = new Float64Array(count + 1);
  const bounds = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
  const source = (d) => (reverse ? len - d : d);
  const startHeading = heading(source(0));
  for (let i = 1; i <= count; i++) {
    const d = source(i * step);
    angles[i] = heading(d) - startHeading;
    heights[i] =
      heights[i - 1] +
      (reverse ? -1 : 1) * step * slope(source((i - 0.5) * step));
    const p = center(i - 1, step);
    xs[i] = p.x;
    zs[i] = p.z;
    bounds.minX = min(bounds.minX, p.x);
    bounds.maxX = max(bounds.maxX, p.x);
    bounds.minZ = min(bounds.minZ, p.z);
    bounds.maxZ = max(bounds.maxZ, p.z);
  }
  function segment(d) {
    return clamp(Math.floor(d / step), 0, count - 1);
  }
  function interpolate(samples, d) {
    const i = segment(d);
    return (
      samples[i] + (samples[i + 1] - samples[i]) * clamp(d / step - i, 0, 1)
    );
  }
  const yaw = (d) => interpolate(angles, d);
  const y = (d) => interpolate(heights, d);
  function grade(d) {
    const i = segment(d);
    return (heights[i + 1] - heights[i]) / step;
  }
  function curvature(d) {
    const i = segment(d);
    return (angles[i + 1] - angles[i]) / step;
  }
  // Integrate a constant-curvature arc exactly, including partial metres.
  function center(i, t) {
    const h = ((angles[i + 1] - angles[i]) * t) / (2 * step);
    const length = h ? (t * sin(h)) / h : t;
    return {
      x: xs[i] - length * sin(angles[i] + h),
      z: zs[i] - length * cos(angles[i] + h),
    };
  }
  function point(d, offset = 0) {
    const i = segment(d);
    const p = center(i, d - i * step);
    if (offset) {
      const a = yaw(d);
      p.x += offset * cos(a);
      p.z -= offset * sin(a);
    }
    return p;
  }
  function project(x, z, nearD) {
    let d = nearD;
    const hint = segment(d);
    // The local solve follows the same stretch from frame to frame. After a
    // teleport or a stale hint, seed it at the closest metre of the whole road.
    if (
      !Number.isFinite(d) ||
      (x - xs[hint]) ** 2 + (z - zs[hint]) ** 2 > 144
    ) {
      let best = Infinity;
      for (let i = 0; i <= count; i++) {
        const dist = (x - xs[i]) ** 2 + (z - zs[i]) ** 2;
        if (dist < best) {
          best = dist;
          d = i * step;
        }
      }
    }
    // Newton projection onto the centreline. The derivative includes the
    // offset radius, crucial on the short inside line of a hairpin.
    for (let i = 0; i < 6; i++) {
      const p = point(d),
        a = yaw(d);
      const dx = x - p.x,
        dz = z - p.z;
      const offset = dx * cos(a) - dz * sin(a);
      const along = -dx * sin(a) - dz * cos(a);
      if (abs(along) < 1e-8 || i === 5) return { d, offset };
      d += along / max(0.025, 1 + offset * curvature(d));
    }
  }
  const hairpins = measuredHairpins
    ? measuredHairpins.map(source).sort((a, b) => a - b)
    : pairs
        .flatMap(({ start, length, gap }) => [
          source(start + length / 2),
          source(start + 1.5 * length + gap),
        ])
        .sort((a, b) => a - b);
  // At distance r along a normal, another centreline sample Q starts
  // owning the terrain when |r N - Q|² = r², or r = |Q|² / (2 N·Q).
  // This includes both local curvature and the opposing leg of a hairpin.
  let limits;
  function buildLimits() {
    const left = new Float32Array(count + 1),
      right = new Float32Array(count + 1);
    const stride = 4;
    // A sample farther than twice the maximum terrain radius cannot
    // constrain a row. Bin by world Z so endurance stages stay linear.
    const bins = new Map();
    for (let j = reverse ? count % stride : 0; j <= count; j += stride) {
      const key = Math.floor(zs[j] / 380);
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key).push(j);
    }
    for (let i = 0; i <= count; i++) {
      const nx = cos(angles[i]),
        nz = -sin(angles[i]);
      let lo = 190,
        hi = 190;
      const key = Math.floor(zs[i] / 380);
      for (let bin = key - 1; bin <= key + 1; bin++) {
        const samples = bins.get(bin);
        if (!samples) continue;
        for (const j of samples) {
          const dx = xs[j] - xs[i],
            dz = zs[j] - zs[i];
          if (abs(dx) > 380 || abs(dz) > 380) continue;
          const dot = dx * nx + dz * nz;
          const distance2 = dx * dx + dz * dz;
          if (dot > 0 && distance2 < 2 * hi * dot) hi = distance2 / (2 * dot);
          if (dot < 0 && distance2 < -2 * lo * dot) lo = -distance2 / (2 * dot);
        }
      }
      for (let j = max(i - 1, 0); j <= min(i, count - 1); j++) {
        const k = (angles[j + 1] - angles[j]) / step;
        if (k > 0) lo = min(lo, 1 / k);
        if (k < 0) hi = min(hi, -1 / k);
      }
      left[i] = clamp(0.95 * lo, 8, 180);
      right[i] = clamp(0.95 * hi, 8, 180);
    }
    // Soften the transition to distant scenery without crossing a boundary.
    for (const side of [left, right]) {
      for (let i = 1; i <= count; i++)
        side[i] = min(side[i], side[i - 1] + 1.6 * step);
      for (let i = count - 1; i >= 0; i--)
        side[i] = min(side[i], side[i + 1] + 1.6 * step);
    }
    return [left, right];
  }
  function limit(d, side) {
    limits ??= buildLimits();
    return interpolate(limits[side < 0 ? 0 : 1], d);
  }
  return {
    len,
    reverse,
    point,
    project,
    yaw,
    y,
    curvature,
    grade,
    bounds,
    limit,
    hairpins,
    crests: crests.map(source).sort((a, b) => a - b),
  };
}
