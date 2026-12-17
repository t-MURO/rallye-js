import { rangeWeight } from "./regions.js";
export function stageFeatures(stage, len, character = {}) {
  const windowAt = (d, first, spacing, half) => {
    const center = first + spacing * Math.round((d - first) / spacing);
    return center >= first && center < len - 50 && Math.abs(center - d) < half;
  };
  const tunnel = character.tunnel ?? [272, 1040, 32];
  const inTunnel = (d) =>
    stage === 1 && tunnel !== false && windowAt(d, ...tunnel);
  const inWater = (d) =>
    (character.fords ?? stage === 3) && windowAt(d, 160, 720, 6);
  const onIce = (d) => stage === 2 && windowAt(d, 95, 246, 11);
  const sites = [];
  let seed = (character.seed ?? 1979) + stage;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // Always leave a transition to open terrain before the next hazard.
  function place(type, center, span) {
    for (let offset = 0; offset < 270; offset += 20) {
      const start = center + offset - span / 2,
        end = start + span;
      if (end > len - 48) return;
      if (sites.some((s) => start < s.end + 30 && end > s.start - 30)) continue;
      let clear = true;
      for (let d = start - 12; d < end + 12; d++) {
        if (inWater(d) || inTunnel(d) || onIce(d)) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      sites.push({ type, start, end, center: start + span / 2 });
      break;
    }
  }
  // Each region has its own sequence of railways, bridges and villages.
  const layout =
    character.landmarks ??
    [
      [78, 188, 398],
      [528, 798, 376],
      [164, 258, 484],
      [274, 498, 92],
    ][stage];
  random();
  if (character.sites) {
    for (const [type, center, span] of character.sites)
      place(type, center, span);
  } else
    for (let at = 0; at < len; at += 1080) {
      const shift = at + 2 * Math.floor(random() * (at ? 95 : 14));
      const [rail, bridge, village] = layout;
      place("crossing", shift + rail, 16);
      place("bridge", shift + bridge, 32);
      place("village", shift + village, stage === 3 ? 60 : 80);
      if (at + 840 < len && stage !== 1) place("bridge", shift + 746, 28);
    }
  sites.sort((a, b) => a.start - b.start);
  const siteAt = (d) => sites.find((s) => d >= s.start && d < s.end);
  const width = character.width ?? 4.35;
  // Let the shoulders recede through forest cuts and vineyard lanes, then
  // open out again. The same canonical distance is used in both directions.
  function openWidth(d) {
    if (!character.narrowing) return width;
    const fade = Math.min(1, Math.max(0, Math.min(d - 15, len - d - 15) / 48));
    const narrowing =
      0.5 +
      0.3 * Math.sin(d / 69 + (character.seed ?? 0) * 0.023) +
      0.2 * Math.cos(d / 27);
    const range = 0.32 * rangeWeight(character, d);
    return width + fade * (range - character.narrowing * narrowing);
  }
  const halfWidth = (d) => {
    const open = openWidth(d);
    for (const s of sites) {
      if (d < s.start - 14) break;
      if (s.type === "crossing" || d > s.end + 14) continue;
      const t = Math.max(0, s.start - d, d - s.end) / 14;
      const span =
        s.type === "bridge"
          ? Math.min(3.37, width - 0.1)
          : Math.min(3.18, width - 0.23);
      return open - (open - span) * (1 - t * t * (3 - 2 * t));
    }
    return open;
  };
  return {
    inTunnel,
    inWater,
    onIce,
    sites,
    siteAt,
    openWidth,
    halfWidth,
    inVillage: (d) => siteAt(d)?.type === "village",
    onBridge: (d) => siteAt(d)?.type === "bridge",
    onCrossing: (d) => siteAt(d)?.type === "crossing",
  };
}

// Small solid shapes go into the existing 80 m scenery batch, keeping the
// number of draw calls independent of the number of people and signs.
export function box(b, [x, y, z], w, h, depth, color, light) {
  const edges = [
    [x - w / 2, z - depth / 2],
    [x + w / 2, z - depth / 2],
    [x + w / 2, z + depth / 2],
    [x - w / 2, z + depth / 2],
  ];
  const base = edges.map(([X, Z]) => [X, y, Z]),
    top = edges.map(([X, Z]) => [X, y + h, Z]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.quad(
      base[i],
      base[j],
      top[j],
      top[i],
      color,
      [0.72, 0.88, 1, 0.8][i],
      light,
    );
  }
  b.quad(...top, color, 1.08, light);
}
function spectator(b, p, side, id, stage, props) {
  const at = (u, h, z) => [p[0] + u * side, p[1] + h, p[2] + z];
  const photo = id % 7 === 1,
    marshal = id === 0;
  const coat = marshal
    ? 0xff6327
    : [0x1d4372, 0x293446, 0xcd2834, 0x2d836e, 0xeeb23c, 0x4c698b][id % 6];
  const skin = stage === 3 ? 0x824832 : id % 3 ? 0xf3bd93 : 0xba7c55;
  const hip = id % 2 ? 0.79 : 0.85;
  for (const s of [-1, 1]) {
    box(b, at(0, -0.08, s * 0.115), 0.17, hip + 0.08, 0.16, 0x223043);
    box(b, at(-0.04, -0.04, s * 0.115), 0.25, 0.12, 0.17, 0x151d27);
    if (photo || (s === 1 && id % 3 === 0)) {
      box(b, at(-0.18, hip + 0.38, s * 0.24), 0.4, 0.15, 0.13, coat);
      if (!photo && props) {
        const [lane, y, z] = at(-0.35, hip + 0.44, s * 0.24);
        props.push({ type: "wave", d: -z, lane, y, side, coat, skin });
        continue;
      }
      box(
        b,
        at(-0.35, hip + 0.44, s * 0.24),
        0.12,
        photo ? 0.2 : 0.43,
        0.13,
        coat,
      );
      box(
        b,
        at(-0.35, hip + (photo ? 0.64 : 0.87), s * 0.24),
        0.12,
        0.13,
        0.13,
        skin,
      );
    } else {
      box(b, at(-0.01, hip + 0.06, s * 0.25), 0.15, 0.52, 0.13, coat);
      box(b, at(-0.01, hip - 0.05, s * 0.25), 0.12, 0.13, 0.13, skin);
    }
  }
  box(b, at(0, hip, 0), 0.32, 0.62, 0.44, coat);
  if (marshal)
    for (const h of [0.16, 0.34])
      box(b, at(-0.16, hip + h, 0), 0.025, 0.075, 0.44, 0xf6fcce);
  box(b, at(-0.03, hip + 0.6, 0), 0.245, 0.3, 0.245, skin);
  box(
    b,
    at(-0.015, hip + 0.83, 0),
    0.29,
    0.115,
    0.28,
    id % 2 ? coat : 0x442f2b,
  );
  if (photo) {
    box(b, at(-0.29, hip + 0.63, 0), 0.18, 0.19, 0.38, 0x13181e);
    box(b, at(-0.46, hip + 0.66, 0), 0.26, 0.14, 0.15, 0x3e454f);
    box(b, at(-0.6, hip + 0.67, 0), 0.02, 0.12, 0.12, 0x111823);
    const [lane, y, z] = at(-0.69, hip + 0.76, 0);
    props?.push({ type: "flash", d: -z, lane, y, side });
  }
}

export function crowdSite(d, len) {
  return d >= 28 && d < len - 20 && (d - 28) % 320 < 12;
}

export function spectators(
  b,
  d,
  side,
  point,
  stage,
  obstacles,
  props,
  character = {},
  id = ((d - 28) % 320) / 2,
) {
  const lane = side * 5.45;
  const near = point(d, lane, 0),
    far = point(d + 2, lane, 0);
  obstacles.add(near, far, 0.12, "barrier");
  const sign = (t, h) => point(d + 2 * t, lane, h);
  b.quad(sign(0, 0.1), sign(1, 0.1), sign(1, 0.92), sign(0, 0.92), 0x111e31);
  // Fictional racing brand, three lightning slashes and matching livery.
  for (let i = 0; i < 3; i++) {
    const u = 0.13 + 0.22 * i;
    const mark = (t, h) => point(d + t * 2, lane - side * 0.06, h);
    b.quad(
      mark(u, 0.23),
      mark(u + 0.14, 0.23),
      mark(u + 0.26, 0.8),
      mark(u + 0.12, 0.8),
      i === 2 ? 0xffffff : 0xff482a,
    );
  }
  if (props && (id === 0 || id === 4)) {
    const pole = point(d + 0.18, side * 7.12, 0);
    box(b, pole, 0.055, 3.8, 0.055, 0xe3e0cf);
    props.push({
      type: "flag",
      d: d + 0.18,
      lane: pole[0],
      y: pole[1] + 2.78,
      side,
      stage: character.flag ?? stage,
    });
  }
  for (let i = 0; i < 2; i++) {
    const pos = d + 0.42 + i * 0.93;
    const u = 6.46 + 0.29 * Math.sin(pos * 9);
    const variant = id === 0 ? i : id * 2 + i + Math.floor(d / 320) * 3;
    if (i === 1 && id > 0 && Math.sin(pos) > 0.77) continue;
    spectator(b, point(pos, side * u, 0), side, variant, stage, props);
  }
}

export function mountainRoad(b, d, point, obstacles, inTunnel) {
  const tunnel = inTunnel(d + 1);
  for (const side of [-1, 1]) {
    const at = (z, h, inset = 0) => point(d + z, side * (5.2 + inset), h);
    const top = tunnel ? 4.6 : side < 0 ? 1.58 : 0.87;
    obstacles.add(at(0, 0), at(2, 0), 0.06, "wall");
    b.quad(
      at(0, -0.22),
      at(2, -0.22),
      at(2, top),
      at(0, top),
      tunnel ? 0x4a4b50 : 0x988b78,
      d % 4 ? 0.87 : 1,
    );
    b.quad(
      at(0, top),
      at(2, top),
      at(2, top, 0.45),
      at(0, top, 0.45),
      0xd6c9b2,
    );
    for (const h of [0.32, 0.66, 1.01, 1.35]) {
      if (h >= top) break;
      b.quad(
        at(0, h, -0.025),
        at(2, h, -0.025),
        at(2, h + 0.03, -0.025),
        at(0, h + 0.03, -0.025),
        tunnel ? 0x85858a : 0x736d63,
      );
    }
    if (tunnel) {
      // Stone and turf around the bore hide the outside of its roof where
      // the approach runs alongside a switchback.
      const crest = (z) =>
        point(d + z, 0, 9.7 + 0.9 * Math.sin((d + z) * 0.46));
      const shoulder = (z) => at(z, 7.5 + 0.35 * Math.cos((d + z) * 0.6), 2.68);
      b.quad(
        at(0, -0.5, 2.68),
        at(2, -0.5, 2.68),
        shoulder(2),
        shoulder(0),
        0x897d6d,
        d % 4 ? 0.83 : 1,
      );
      b.quad(
        shoulder(0),
        shoulder(2),
        crest(2),
        crest(0),
        0x657345,
        d % 4 ? 0.86 : 1,
      );
      b.quad(
        at(0, 4.6),
        at(2, 4.6),
        point(d + 2, 0, 5.6),
        point(d, 0, 5.6),
        0x46454a,
      );
      b.quad(
        at(0, 0.6, -0.05),
        at(2, 0.6, -0.05),
        at(2, 0.76, -0.05),
        at(0, 0.76, -0.05),
        0xffad27,
        1,
        "reflector",
      );
      if (d % 8 === 0)
        box(b, at(0, 3.8, -0.25), 0.36, 0.16, 1.45, 0xfff3cf, "lamp");
    } else if (d % 8 === 0)
      box(b, at(0.2, top, -0.02), 0.16, 0.16, 0.28, 0xffede0, "reflector");
  }
  if (tunnel) {
    for (const z of [0, 2]) {
      const sign = z === 0 ? -1 : 1;
      if (inTunnel(d + z + sign)) continue;
      const at = (u, h, out = 0) => point(d + z + out * sign, u, h);
      for (const s of [-1, 1]) {
        const panel = (a, c, low, high, col, out = 0.07) =>
          b.quad(
            at(s * a, low, out),
            at(s * c, low, out),
            at(s * c, high, out),
            at(s * a, high, out),
            col,
          );
        b.tri(
          at(0, 7.46),
          at(s * 8, 7.46),
          at(0, 9.7 + 0.9 * Math.sin((d + z) * 0.46)),
          0x857867,
        );
        for (let i = 0; i < 8; i++) {
          const low = i * 0.58;
          panel(5.2, 5.86, low, low + 0.55, i % 2 ? 0xd4c4a4 : 0xb8a686);
          const a = i / 8,
            c = (i + 0.96) / 8;
          const stone = (f, h) => at(s * f * 5.25, 5.6 - f + h, 0.085);
          b.quad(
            stone(a, 0),
            stone(c, 0),
            stone(c, 0.61),
            stone(a, 0.61),
            i % 2 ? 0xc7b99f : 0xe1d6bd,
          );
        }
        panel(0, 8, 7.15, 7.53, 0xb7ab97);
        panel(0, 0.45, 5.57, 6.42, 0xd7c9ae, 0.14);
        panel(5.22, 5.67, 0.22, 2.55, 0x242931, 0.13);
        for (let j = 0; j < 4; j++) {
          const low = 0.25 + 0.54 * j;
          b.quad(
            at(s * 5.22, low, 0.16),
            at(s * 5.67, low + 0.31, 0.16),
            at(s * 5.67, low + 0.54, 0.16),
            at(s * 5.22, low + 0.23, 0.16),
            0xf5c539,
            1,
            "reflector",
          );
        }
        b.quad(
          at(s * 5.2, 0),
          at(s * 5.2, 7.5),
          at(s * 8, 7.5),
          at(s * 8, 0),
          0x787575,
        );
        b.quad(
          at(0, 5.6),
          at(s * 5.2, 4.6),
          at(s * 5.2, 7.5),
          at(0, 7.5),
          0x938f86,
        );
      }
    }
  }
}
