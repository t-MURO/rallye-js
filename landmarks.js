// Compact circular switchbacks with tangent run-outs; preserve a moving
// distance coordinate even when the road points nearly across the valley.
export function switchbackRoute(base) {
  const radius = 13,
    angle = (70 * Math.PI) / 180,
    run = 19;
  const tip = radius * Math.sin(angle),
    slope = Math.tan(angle);
  const height = radius * (1 - Math.cos(angle)) + run * slope * 0.5;
  return (d) => {
    const i = Math.round((d - 144) / 520);
    if (i < 0 || i >= 7) return base(d);
    const center = 144 + i * 520;
    const u = Math.abs(d - center);
    if (u >= 76) return base(d);
    const t = Math.max(0, (u - tip - run) / (76 - tip - run));
    const blend = t * t * (3 - 2 * t);
    const turn =
      u < tip
        ? height - radius + Math.sqrt(radius * radius - u * u)
        : u < tip + run
          ? (slope * (run + tip - u) ** 2) / (2 * run)
          : 0;
    return (
      base(d) * blend + base(center) * (1 - blend) + (i % 2 ? -1 : 1) * turn
    );
  };
}

export function stageFeatures(stage, len) {
  const windowAt = (d, first, spacing, half) => {
    const center = first + spacing * Math.round((d - first) / spacing);
    return center >= first && center < len - 50 && Math.abs(center - d) < half;
  };
  return {
    inTunnel: (d) => stage === 1 && windowAt(d, 272, 1040, 32),
    inWater: (d) => stage === 3 && windowAt(d, 160, 720, 6),
    onIce: (d) => stage === 2 && windowAt(d, 95, 246, 11),
  };
}

// Small solid shapes go into the existing 80 m scenery batch, keeping the
// number of draw calls independent of the number of people and signs.
function box(b, [x, y, z], w, h, depth, color) {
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
    b.quad(base[i], base[j], top[j], top[i], color, [0.72, 0.88, 1, 0.8][i]);
  }
  b.quad(...top, color, 1.08);
}
function spectator(b, p, side, id, stage) {
  const at = (u, h, z) => [p[0] + u * side, p[1] + h, p[2] + z];
  const photo = id === 1,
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
  }
}

export function crowdSite(d, len) {
  return d >= 28 && d < len - 20 && (d - 28) % 320 < 12;
}

export function spectators(b, d, side, point, stage, obstacles) {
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
  const id = ((d - 28) % 320) / 2;
  for (let i = 0; i < 2; i++) {
    const pos = d + 0.35 + i * 0.88;
    spectator(
      b,
      point(pos, side * (8.9 + (i % 2) * 0.34), 0),
      side,
      id * 2 + i,
      stage,
    );
  }
}

export function mountainRoad(b, d, point, obstacles, tunnel) {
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
      );
      if (d % 8 === 0) box(b, at(0, 3.8, -0.25), 0.36, 0.16, 1.45, 0xfff3cf);
    } else if (d % 8 === 0)
      box(b, at(0.2, top, -0.02), 0.16, 0.16, 0.28, 0xffede0);
  }
  if (tunnel) {
    for (const z of [0, 2]) {
      if ((d + z - 240) % 1040 !== 0 && (d + z - 304) % 1040 !== 0) continue;
      const at = (u, h) => point(d + z, u, h);
      for (const s of [-1, 1]) {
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
