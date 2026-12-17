import { box } from "./landmarks.js";

const facades = [
  [0xad4333, 0xc98e46, 0xf0d3a6, 0x844337],
  [0xe8c39e, 0xc39065, 0xc47c62, 0xf2daac],
  [0x9a3731, 0x955445, 0x637b84, 0xd8ae6f],
  [0xb9603e, 0xe9aa5a, 0xd2c493, 0x559899],
];
const roofing = [0x413b3a, 0x914531, 0xeaf0ff, 0x687a80];

// Bake the whole building in one tangent frame. Otherwise a single long
// wall can bow over its windows on a bend. Foundations extend into slopes.
export function house(
  b,
  at,
  d,
  side,
  front,
  width,
  n,
  rand,
  character,
  depth = 5,
) {
  b = b.rigid?.(d) ?? b;
  const base = at(d, side * front)[1] + 0.13;
  const p = (u, h, z) => [side * (front + u), base + h, -d - z];
  const palette = character.facades ?? facades[n];
  const wall = palette[Math.floor(rand() * palette.length)];
  const roof =
    character.roof ?? (n === 3 && rand() < 0.45 ? 0x9e4735 : roofing[n]);
  const trim = n === 1 ? 0xf1dfbc : n === 3 ? 0xf3d29c : 0xf6eadb;
  const paint =
    character.country === "Greece"
      ? 0x1963a1
      : character.country === "Portugal"
        ? 0x355486
        : character.country === "Japan"
          ? 0x46382a
          : character.country === "Germany"
            ? 0x644333
            : n === 1
              ? [0x47604d, 0x557886, 0x794a40][Math.floor(rand() * 3)]
              : n === 3
                ? 0x275852
                : 0x4b5148;
  const garage = !character.farm && width > 6.2 && rand() < 0.18;
  const shop =
    !character.farm && !garage && (n === 3 || rand() < (n === 1 ? 0.43 : 0.16));
  const floors = character.farm
    ? n === 0
      ? 2
      : 1
    : n === 1
      ? 2 + Math.floor(rand() * 2)
      : n === 3
        ? 1
        : 1 + Math.floor(rand() * 1.7);
  const height = 0.55 + floors * 2.7;
  const half = width / 2;
  const pitch =
    character.country === "Japan"
      ? 1.04
      : character.country === "Germany"
        ? 2.42
        : n === 3
          ? 0.65
          : n === 1
            ? 1.45
            : 2.05;
  const panel = (u, z, h, w, t, col, k = 1, light) =>
    b.quad(
      p(u, h, z - w / 2),
      p(u, h, z + w / 2),
      p(u, h + t, z + w / 2),
      p(u, h + t, z - w / 2),
      col,
      k,
      light,
    );
  panel(0, 0, -3.5, width, height + 3.5, wall);
  panel(depth, 0, -3.5, width, height + 3.5, wall, 0.68);
  panel(-0.02, 0, -3.5, width, 3.98, 0x776a5d);
  panel(-0.04, 0, height - 0.18, width, 0.15, trim, 0.82);
  if (character.farm && n !== 1) {
    // Swedish red timber and Finnish yellow boards with contrasting battens.
    for (let z = -half + 0.11; z < half; z += 0.36)
      panel(-0.01, z, 0.44, 0.03, height - 0.47, wall, 0.72);
    panel(-0.048, 0, 0.4, width, 0.095, trim);
    if (n === 2) {
      panel(-0.27, 0, height - 0.15, width + 0.56, 0.19, 0xf5faff);
      for (let j = 0; j < 20; j++) {
        const z = half * Math.sin(j * 21);
        b.tri(
          p(-0.27, height - 0.05, z),
          p(-0.27, height - 0.05, z + 0.046),
          p(-0.27, height - 0.25 - 0.28 * Math.sin(j * 7) ** 2, z),
          0xc7e9f9,
        );
      }
    }
  }
  if (n !== 3)
    for (const side of [-1, 1])
      panel(
        -0.025,
        side * (half - 0.105),
        -0.2,
        0.2,
        height + 0.12,
        trim,
        0.94,
      );
  if (floors > 1) panel(-0.033, 0, 2.95, width, 0.11, trim, 0.75);
  if (character.country === "Germany" || character.country === "Japan") {
    for (let i = 0; i < floors; i++) {
      const y = 2.7 * i + 0.47;
      panel(-0.051, 0, y, width, 0.15, paint);
      for (const s of [-1, 1]) {
        panel(-0.054, s * (half - 0.13), y, 0.22, 2.7, paint);
        if (character.country === "Germany") {
          const x = s * (half - 0.19),
            end = s * (half - 1.42);
          b.quad(
            p(-0.061, y, x),
            p(-0.061, y + 0.14, x),
            p(-0.061, y + 0.71, end),
            p(-0.061, y + 0.57, end),
            paint,
          );
        }
      }
    }
  }
  for (const s of [-1, 1]) {
    const z = s * half;
    b.quad(
      p(0, -3.5, z),
      p(depth, -3.5, z),
      p(depth, height, z),
      p(0, height, z),
      wall,
      s > 0 ? 0.74 : 0.87,
    );
    b.tri(
      p(0, height, z),
      p(depth, height, z),
      p(depth * 0.5, height + pitch, z),
      wall,
      0.8,
    );
    const overhang = 0.26;
    const edge = s < 0 ? -overhang : depth + overhang;
    b.quad(
      p(edge, height - 0.1, -half - 0.25),
      p(edge, height - 0.1, half + 0.25),
      p(depth * 0.5, height + pitch, half + 0.25),
      p(depth * 0.5, height + pitch, -half - 0.25),
      roof,
      s > 0 ? 0.81 : 1,
    );
    const gable = (x, y, w, h, col, out = 0.06) => {
      const plane = z + s * out;
      b.quad(
        p(x, y, plane),
        p(x + w, y, plane),
        p(x + w, y + h, plane),
        p(x, y + h, plane),
        col,
      );
    };
    gable(0, -1.5, depth, 1.98, 0x71665b, 0.024);
    if (character.country === "Germany") {
      for (const h of [0.46, 3.03, height - 0.15])
        gable(0, h, depth, 0.16, paint, 0.089);
      for (const side of [-1, 1]) {
        const end = (v, t) =>
          p(
            depth * 0.5 + side * (depth * 0.46 * v),
            height + pitch * (1 - v) + t,
            z + s * 0.092,
          );
        b.quad(end(0, -0.17), end(1, -0.17), end(1, 0), end(0, 0), paint);
        gable(
          depth / 2 + side * depth * 0.21 - 0.063,
          height,
          0.126,
          pitch * 0.45,
          paint,
          0.095,
        );
      }
    }
    if (n !== 3) {
      gable(0, 0, 0.18, height, trim);
      gable(depth - 0.18, 0, 0.18, height, trim);
      gable(depth * 0.5 - 0.25, height + 0.18, 0.5, 0.41, paint);
    }
    for (let i = 0; i < floors; i++) {
      const x = depth * 0.5 - 0.51,
        low = 1.28 + 2.7 * i;
      gable(x, low, 1.02, 1.2, trim, 0.04);
      gable(x + 0.1, low + 0.1, 0.82, 1, 0x2b4051);
      gable(x + 0.48, low, 0.06, 1.2, trim, 0.08);
      gable(x, low + 0.66, 1.02, 0.06, trim, 0.08);
      if (n === 1) {
        gable(x - 0.41, low, 0.36, 1.2, paint);
        gable(x + 1.07, low, 0.36, 1.2, paint);
      }
    }
  }
  const door = rand() < 0.5 ? 1 : -1;
  if (garage) {
    const z = -door * width * 0.153,
      w = width * 0.52;
    panel(-0.065, z, -0.36, w + 0.18, 2.9, trim);
    panel(-0.08, z, -0.36, w, 2.8, paint);
    for (let i = 1; i <= 5; i++)
      panel(-0.1, z, i * 0.421, w, 0.038, paint, 0.55);
    for (let i = -1; i < 2; i++)
      panel(-0.11, z + i * w * 0.27, 1.8, w * 0.22, 0.21, 0x293d48);
  }
  for (let floor = 0; floor < floors; floor++) {
    for (let j = -1; j <= 1; j++) {
      const z = j * width * 0.31,
        h = floor * 2.7 + 1.14;
      if (floor === 0 && j === door) {
        panel(-0.05, z, -0.48, 1.34, 2.96, trim);
        panel(-0.07, z, -0.47, 1.08, 2.82, paint);
        panel(-0.09, z, 1.45, 0.76, 0.73, 0x36505e);
        panel(-0.091, z, 0.46, 0.76, 0.74, paint, 0.74);
        panel(-0.105, z + 0.36, 1.25, 0.12, 0.07, 0xf4c86e);
        continue;
      }
      if (floor === 0 && garage) continue;
      panel(-0.04, z, h, 1.2, 1.34, trim);
      const lit = rand() < 0.22;
      panel(
        -0.06,
        z,
        h + 0.1,
        1,
        1.14,
        lit ? 0xf6bf65 : 0x344c5c,
        1,
        lit ? "lamp" : null,
      );
      panel(-0.08, z, h + 0.1, 0.06, 1.14, trim);
      panel(-0.08, z, h + 0.73, 1, 0.06, trim);
      if (n === 1 || n === 3) {
        for (const s of [-1, 1]) {
          panel(-0.06, z + s * 0.79, h, 0.34, 1.36, paint);
          if (n === 1)
            for (const t of [0.2, 1.04])
              panel(-0.08, z + s * 0.79, h + t, 0.34, 0.07, paint, 0.57);
        }
      }
      if (n === 1 && floor === 1) {
        box(b, p(-0.23, h - 0.13, z), 0.46, 0.14, 1.45, 0x665246);
        panel(-0.45, z, h + 0.36, 1.44, 0.06, 0x2d3539);
        for (let i = -2; i <= 2; i++)
          panel(-0.45, z + i * 0.34, h, 0.038, 0.4, 0x2d3539);
      }
    }
  }
  if (n !== 3) {
    box(
      b,
      p(depth * 0.61, height + 0.35, -half * 0.41),
      0.5,
      pitch + 0.35,
      0.57,
      0x925141,
    );
    box(
      b,
      p(depth * 0.61, height + pitch + 0.7, -half * 0.41),
      0.6,
      0.14,
      0.67,
      0x4b4440,
    );
  }
  if (shop) {
    const cloth = n === 3 ? paint : rand() < 0.5 ? 0x9a4037 : 0x29544b;
    const step = (width - 0.42) / 12;
    for (let i = 0; i < 12; i++) {
      const z = -half + 0.21 + step * i;
      const col = i % 2 ? 0xf6e1ba : cloth;
      b.quad(
        p(-0.03, 2.81, z),
        p(-0.03, 2.81, z + step),
        p(-0.81, 2.52, z + step),
        p(-0.81, 2.52, z),
        col,
      );
      panel(-0.81, z + step / 2, 2.38, step, 0.15, col, 0.74);
    }
  }
}

export function village(b, at, d, site, obstacles, n, rand, limit, character) {
  for (const side of [-1, 1]) {
    const edge = Math.min(3.48, (character.width ?? 4.35) + 0.07);
    const p = (x, z, h) => at(d + z, side * x, h);
    const stone = n === 2 ? 0xd4e6f4 : 0x9c9587;
    const high = 0.39;
    obstacles.add(p(edge, 0, 0), p(edge, 2, 0), 0.08, "wall");
    b.quad(
      p(edge, 0, -0.15),
      p(edge, 2, -0.15),
      p(edge, 2, high),
      p(edge, 0, high),
      stone,
      0.74,
    );
    b.quad(
      p(edge, 0, high),
      p(edge, 2, high),
      p(5.5, 2, high),
      p(5.5, 0, high),
      stone,
      d % 4 ? 1 : 0.92,
    );
    b.quad(
      p(edge, 0, high + 0.01),
      p(edge, 2, high + 0.01),
      p(edge + 0.15, 2, high + 0.01),
      p(edge + 0.15, 0, high + 0.01),
      0xe2dbcd,
    );
    // Make the lip of the pavement readable well before the first house.
    // These end markers are set back from the collidable kerb.
    if (d === site.start || d === site.end - 2) {
      const first = d === site.start;
      const end = first ? 0 : 2;
      b.quad(
        p(edge, end, -0.05),
        p(5.5, end, -0.05),
        p(5.5, end, high),
        p(edge, end, high),
        stone,
      );
      for (let j = 0; j < 4; j++)
        box(
          b,
          p(edge + 0.14, first ? 0.24 : 1.76, high + j * 0.23),
          0.21,
          0.23,
          0.21,
          j % 2 ? 0xf3522d : 0xf9f6e8,
          "reflector",
        );
    }
    if ((d - site.start) % 10 === 4) {
      const center = d + 1;
      const extent = Math.min(
        limit(center - 4, side),
        limit(center, side),
        limit(center + 4, side),
      );
      const front = 4.95 + 0.54 * rand();
      const depth = Math.min(5.2, extent * 0.66 - front);
      // Adjacent tangents converge on the inside of a corner. Leave an
      // occasional empty plot there and narrow the back of the block.
      const close = extent < 36;
      const spacing = close ? 20 : 10;
      const width = Math.min(
        6.6 + rand() * 1.7,
        spacing * (1 - (front + depth) / extent) - 0.58,
      );
      if (
        depth > 2.7 &&
        width > 5.1 &&
        (!close || (d - site.start) % 20 === 4)
      ) {
        house(b, at, center, side, front, width, n, rand, character, depth);
      }
    }
    if ((d - site.start) % 20 === 0) {
      box(b, p(3.92, 0, 0.17), 0.13, 3.25, 0.13, 0x353b39);
      box(b, p(3.92, 0, 3.3), 0.33, 0.45, 0.33, 0xffdc85, "lamp");
      box(b, p(3.92, 0, 3.75), 0.44, 0.09, 0.44, 0x373a38);
    }
  }
}

export function bridge(b, at, d, site, obstacles, n, water, halfWidth = 3.37) {
  const color = [0xa64032, 0x326866, 0x557483, 0xaf5930][n];
  for (const side of [-1, 1]) {
    const lane = side * (halfWidth + 0.22);
    const p = (z, h) => at(d + z, lane, h);
    obstacles.add(p(0, 0), p(2, 0), 0.1, "wall");
    box(b, p(0, -0.04), 0.17, 1.34, 0.2, color);
    for (const [h, size, col] of [
      [0, 0.27, 0x6a6157],
      [0.59, 0.09, color],
      [1.13, 0.16, color],
    ]) {
      b.quad(p(0, h), p(2, h), p(2, h + size), p(0, h + size), col);
    }
    const a = d % 4 ? 1.15 : 0.26,
      c = 1.41 - a;
    b.quad(p(0, a), p(2, c), p(2, c + 0.085), p(0, a + 0.085), color, 0.9);
    if (d === site.start || d === site.end - 2) {
      const t = d === site.start ? 0.1 : 1.9;
      box(b, p(t, -0.15), 0.36, 1.6, 0.36, 0xe9dec7);
      box(b, p(t, 1.45), 0.39, 0.2, 0.39, 0xf5582e, "reflector");
    }
    if (d > site.start && d < site.end - 2) {
      const x = side * (6 + Math.abs(Math.sin(d)) * 5);
      const h = water + 0.045;
      b.tri(
        [x, h, -d],
        [x + side * 2.2, h, -d - 0.17],
        [x + side * 0.6, h, -d - 0.23],
        0xafd9da,
      );
    }
  }
}

export function crossing(b, at, d, obstacles, limit) {
  const edge = (side) => Math.min(32, Math.floor(limit(d, side) - 1));
  const left = -edge(-1),
    right = edge(1);
  for (let x = left; x < right; x += 0.68)
    b.quad(
      at(d - 1.11, x, 0.018),
      at(d - 1.11, x + 0.28, 0.018),
      at(d + 1.11, x + 0.28, 0.018),
      at(d + 1.11, x, 0.018),
      0x6b574a,
    );
  for (const side of [-1, 1]) {
    const z = d + side * 0.72;
    for (const [width, h, col] of [
      [0.21, 0.032, 0x383532],
      [0.09, 0.049, 0xb5b7b2],
    ]) {
      for (let x = left; x < right; x += 1)
        b.quad(
          at(z - width / 2, x, h),
          at(z - width / 2, x + 1, h),
          at(z + width / 2, x + 1, h),
          at(z + width / 2, x, h),
          col,
        );
    }
    for (let x = 10; x < edge(side); x += 11) {
      const pole = at(d + 1.94, side * x);
      box(b, pole, 0.2, 4.36, 0.2, 0x634733);
      box(b, [pole[0], pole[1] + 3.95, pole[2]], 0.13, 0.13, 1.52, 0x4d392c);
    }
    // Both gates are fully raised. Only the signal post is solid.
    const lane = side * 5.16;
    const pos = at(d - side * 2.75, lane);
    obstacles.add(pos, pos, 0.19, "barrier");
    box(b, pos, 0.18, 2.85, 0.18, 0xddd8c9);
    const p = (x, h, v = 0) => [lane + x, pos[1] + h, pos[2] + v];
    for (const s of [-1, 1]) {
      for (const [r, w, col] of [
        [0.72, 0.15, 0xd73123],
        [0.53, 0.105, 0xfff9e8],
      ]) {
        const v = side * (col === 0xd73123 ? 0.13 : 0.15);
        b.quad(
          p(-r, 2.65 - s * r * 0.6 - w, v),
          p(r, 2.65 + s * r * 0.6 - w, v),
          p(r, 2.65 + s * r * 0.6 + w, v),
          p(-r, 2.65 - s * r * 0.6 + w, v),
          col,
        );
      }
      box(b, p(s * 0.22, 1.78), 0.39, 0.4, 0.36, 0x1e2529);
      box(b, p(s * 0.22, 1.87, side * 0.19), 0.2, 0.2, 0.035, 0x932625);
    }
    for (let i = 0; i < 9; i++)
      box(
        b,
        p(side * 0.48, i * 0.52),
        0.14,
        0.52,
        0.14,
        i % 2 ? 0xef4325 : 0xfffadc,
        "reflector",
      );
  }
}
