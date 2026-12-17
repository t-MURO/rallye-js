import { house } from "./settlements.js";
import { oliveTree } from "./vegetation.js";
import { box } from "./landmarks.js";
import { isConcrete } from "./regions.js";

const { sin, cos, PI, abs } = Math;

// Each building uses a rigid frame in the verge. The foundation extends
// below the road, so a change of gradient cannot expose its underside.
function landmark(batch, at, d, lane) {
  const b = batch.rigid?.(d) ?? batch;
  const base = at(d, lane)[1];
  const p = (x, y, z) => [lane + x, base + y, -d - z];
  const block = (x, y, z, w, h, l, color) => box(b, p(x, y, z), w, h, l, color);
  function frustum(y, r, h, top, color, sides = 10) {
    for (let i = 0; i < sides; i++) {
      const a = (i * 2 * PI) / sides,
        c = ((i + 1) * 2 * PI) / sides;
      const edge = (t, radius, height) =>
        p(radius * cos(t), height, radius * sin(t));
      const first = edge(a, r, y),
        second = edge(c, r, y);
      const shade = 0.78 + 0.21 * cos(a + 0.4);
      if (!top) b.tri(first, second, p(0, y + h, 0), color, shade);
      else
        b.quad(
          first,
          second,
          edge(c, top, y + h),
          edge(a, top, y + h),
          color,
          shade,
        );
    }
  }
  return { b, p, block, frustum };
}

function bellTower(frame, greek) {
  const { b, p, block, frustum } = frame;
  const wall = greek ? 0xfff9df : 0xf0bd76;
  const trim = greek ? 0xe2e1cd : 0xffe6af;
  const h = greek ? 4.3 : 9.6;
  block(0, -2, 0, 3.8, h + 2, 3.8, wall);
  for (const z of [-1, 1]) {
    block(0, h - 2.5, z * 1.91, 1.04, 1.55, 0.09, 0x443935);
    block(z * 1.91, h - 2.5, 0, 0.09, 1.55, 1.04, 0x403836);
    for (const x of [-1, 1])
      block(x * 1.8, -1, z * 1.8, 0.29, h + 1, 0.29, trim);
  }
  block(0, h - 0.3, 0, 4.22, 0.32, 4.22, trim);
  block(0, h - 2.78, 0, 4.05, 0.17, 4.05, trim);
  // A low nave extends back into the hillside behind the campanile.
  const eaves = greek ? 3.07 : 4.65;
  block(4, -2, 0, 5.5, eaves + 2, 4.35, wall);
  const tile = greek ? 0x986346 : 0xb75639;
  for (const z of [-1, 1]) {
    b.quad(
      p(1.48, eaves, 2.38 * z),
      p(6.96, eaves, 2.38 * z),
      p(6.96, eaves + 1.12, 0),
      p(1.48, eaves + 1.12, 0),
      tile,
      z > 0 ? 0.79 : 1,
    );
    block(4.32, eaves - 0.14, z * 2.175, 5.34, 0.14, 0.12, trim);
    for (const x of [2.77, 4.28, 5.78]) {
      const glass = greek ? 0x31639c : 0x624b3c;
      block(x, eaves - 1.96, z * 2.17, 0.69, 1.14, 0.095, glass);
      for (let j = 0; j < 6; j++) {
        const arc = (t) =>
          p(
            x + 0.343 * cos((t * PI) / 6),
            eaves - 0.82 + 0.36 * sin((t * PI) / 6),
            z * 2.213,
          );
        b.tri(arc(j), arc(j + 1), p(x, eaves - 0.82, z * 2.213), glass);
      }
    }
  }
  b.tri(
    p(6.75, eaves, -2.16),
    p(6.75, eaves, 2.16),
    p(6.75, eaves + 1.12, 0),
    wall,
  );
  if (greek) {
    const blue = 0x32669c;
    frustum(h, 1.85, 0.88, 1.61, blue);
    frustum(h + 0.88, 1.61, 0.64, 1.02, blue);
    frustum(h + 1.52, 1.02, 0.37, 0, blue);
    block(0, h + 1.71, 0, 0.13, 1.24, 0.13, 0xe5d6b7);
    block(0, h + 2.5, 0, 0.89, 0.13, 0.13, 0xe5d6b7);
    block(0, -0.55, -1.91, 1.12, 2.1, 0.1, blue);
  } else {
    // Clock and hands are visible from either approach.
    for (const s of [-1, 1]) {
      const face = (angle) =>
        p(0.76 * cos(angle), 5.24 + 0.76 * sin(angle), s * 1.93);
      for (let i = 0; i < 16; i++)
        b.tri(
          face((i * PI) / 8),
          face(((i + 1) * PI) / 8),
          p(0, 5.24, s * 1.93),
          0xffedc4,
        );
      block(0, 5.21, s * 1.96, 0.07, 0.53, 0.055, 0x443935);
      block(0.17, 5.21, s * 1.96, 0.4, 0.065, 0.055, 0x443935);
    }
    for (let i = 0; i < 4; i++) {
      const x = i < 2 ? 1 : -1,
        z = i === 1 || i === 2 ? 1 : -1;
      bRoof(
        frame,
        p(x * 2.15, h, z * 2.15),
        p((i % 2 === 0 ? x : -x) * 2.15, h, (i % 2 === 0 ? -z : z) * 2.15),
        p(0, h + 4.42, 0),
        i,
      );
    }
    block(0, h + 4.1, 0, 0.09, 1.03, 0.09, 0x49392d);
    block(0, h + 4.82, 0, 0.72, 0.08, 0.08, 0x49392d);
  }
}
function bRoof({ b }, a, c, top, i) {
  b.tri(a, c, top, 0xb14d32, [0.68, 0.78, 1, 0.87][i]);
}

function windmill({ b, p, frustum, block }) {
  frustum(-2, 3.2, 8.4, 2.08, 0xfff4db, 12);
  frustum(6.4, 2.45, 2.1, 0, 0x94442e, 12);
  block(0, -0.2, -2.96, 1.15, 2.28, 0.13, 0x4c6a93);
  block(0, 5.6, -2.6, 0.5, 0.5, 1.58, 0x503e2d);
  for (let i = 0; i < 4; i++) {
    const a = PI * 0.21 + (i * PI) / 2;
    const fan = (r, w) =>
      p(r * cos(a) - w * sin(a), 5.85 + r * sin(a) + w * cos(a), -3.45);
    b.quad(
      fan(0, -0.07),
      fan(4.85, -0.07),
      fan(4.85, 0.07),
      fan(0, 0.07),
      0x554331,
    );
    b.quad(
      fan(1.37, 0.07),
      fan(4.72, 0.07),
      fan(4.72, 1.16),
      fan(1.72, 0.26),
      0xf5ebca,
    );
    for (let j = 2; j <= 4; j++)
      b.quad(
        fan(j, -0.16),
        fan(j + 0.05, -0.16),
        fan(j + 0.05, 0.35),
        fan(j, 0.35),
        0x5c4232,
      );
  }
}

function shrineGate({ b, p }) {
  // The approach climbs away from the driving line into a cedar grove.
  const turn = ([x, y, z]) => p(x * 0.74 - z * 0.673, y, z * 0.74 + x * 0.673);
  const shifted = {
    quad(a, b1, c, d, ...rest) {
      b.quad(turn(a), turn(b1), turn(c), turn(d), ...rest);
    },
  };
  const block = (x, y, z, w, h, l, color, lit) =>
    box(shifted, [x, y, z], w, h, l, color, lit);
  for (let i = 0; i < 12; i++) {
    block(
      i - 2.25,
      -1,
      0,
      1.04,
      1.11 + i * 0.2,
      3.8,
      i % 2 ? 0xa9a397 : 0x8c8a83,
    );
  }
  for (let i = 0; i < 3; i++) {
    const x = i * 3.4,
      y = 0.34 + i * 0.68;
    const beam = (h, width, depth, thickness, color) =>
      block(x, y + h, 0, depth, thickness, width, color);
    for (const z of [-2.15, 2.15]) {
      block(x, y - 1.8, z, 0.422, 6.81, 0.422, 0xd54724);
      block(x, y - 1.8, z, 0.53, 2.44, 0.53, 0x353639);
      block(x, y + 4.71, z, 0.63, 0.18, 0.63, 0x412f25);
    }
    beam(3.75, 5.43, 0.31, 0.3, 0xb5351e);
    beam(4.92, 6.31, 0.53, 0.31, 0xd34721);
    beam(5.23, 6.86, 0.68, 0.26, 0x242829);
    block(x, y + 4.03, 0, 0.33, 0.92, 0.62, 0x473225);
    if (i !== 0) continue;
    for (const z of [-2.48, 2.48]) {
      block(-1.77, -1, z, 0.31, 2.32, 0.31, 0x79796e);
      block(-1.77, 1.22, z, 0.79, 0.18, 0.79, 0x545754);
      block(-1.77, 1.4, z, 0.47, 0.54, 0.47, 0xffd073, "lamp");
      block(-1.77, 1.94, z, 0.84, 0.16, 0.84, 0x474843);
      block(-1.77, 2.1, z, 0.42, 0.18, 0.42, 0x626055);
    }
  }
}

function convexMirror(b, at, d, side) {
  const [x, y, z] = at(d, side * 4.18, -0.12);
  box(b, [x, y, z], 0.085, 2.28, 0.085, 0xe67523);
  const p = (angle, r, a) => [
    x + r * cos(angle),
    y + 2.68 + r * sin(angle),
    z + a,
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6,
      c = ((i + 1) * PI) / 6;
    b.quad(p(a, 0.47, 0), p(c, 0.47, 0), p(c, 0.4, 0), p(a, 0.4, 0), 0xfc7122);
    b.tri(
      p(a, 0.4, 0),
      p(c, 0.4, 0),
      p(0, 0, 0.025),
      i < 6 ? 0xaac2cb : 0x56675a,
    );
  }
}

// Stacks sit parallel to the forestry track. Both cut ends are visible
// because either end can be the approach on a reverse stage.
function timber({ b, p }) {
  for (let row = 0; row < 3; row++)
    for (let j = 0; j < 4 - row; j++) {
      const x = (j - (3 - row) / 2) * 0.49;
      const y = 0.18 + 0.43 * row;
      const end = 2.5 + 0.24 * sin(j * 5 + row);
      const edge = (t, s) => p(x + 0.243 * cos(t), y + 0.243 * sin(t), end * s);
      for (let i = 0; i < 6; i++) {
        const a = (i * PI) / 3,
          c = ((i + 1) * PI) / 3;
        b.quad(
          edge(a, -1),
          edge(c, -1),
          edge(c, 1),
          edge(a, 1),
          0x604733,
          0.83 + 0.17 * cos(a),
        );
        for (const side of [-1, 1])
          b.tri(
            edge(a, side),
            edge(c, side),
            p(x, y, end * side),
            0xd6ac72,
            0.84 + 0.1 * cos(j + row),
          );
      }
    }
}

function oliveTerrace(b, at, d) {
  for (const u of [9.6, 17.4]) {
    const p = (z, lane, h) => at(d + z, u + lane, h);
    const color = d % 4 ? 0x93806a : 0x9c8973;
    b.quad(p(0, 0, -0.08), p(2, 0, -0.08), p(2, 0, 0.86), p(0, 0, 0.86), color);
    b.quad(
      p(0, 0, 0.86),
      p(2, 0, 0.86),
      p(2, 5.8, 0.01),
      p(0, 5.8, 0.01),
      0x9d9c56,
    );
    if ((d + (u > 12 ? 4 : 0)) % 8 === 0 && abs((d % 728) - 72) > 10)
      oliveTree(b, at, d + 1, u + 1.75);
  }
}

function vineyard(b, at, d, side, extent, character) {
  const winery = character.variant === 0 && side === 1 && abs(d - 446) < 10;
  if (winery && d === 446 && extent > 24) {
    house(
      b,
      at,
      d,
      side,
      15,
      7.8,
      1,
      () => 0.46,
      { ...character, facades: [0xfdf0c6], farm: true },
      6,
    );
  }
  // Trellis posts and continuous leaf rows follow the contour of the hill.
  for (let u = 7.5; u < Math.min(31, extent - 1); u += 3.1) {
    if (winery && u >= 12 && u < 24) continue;
    const vine = (z, x, h) => at(z, side * (u + x), h);
    const top = (z) => 1.21 + 0.14 * sin(z * 0.94 + u);
    const col = (d / 2 + Math.floor(u)) % 4 ? 0x62802f : 0x73893c;
    const a = vine(d, -0.36, top(d)),
      c = vine(d + 2, -0.36, top(d + 2));
    b.quad(vine(d, -0.32, 0.42), vine(d + 2, -0.32, 0.42), c, a, col, 0.74);
    b.quad(
      a,
      c,
      vine(d + 2, 0.36, top(d + 2)),
      vine(d, 0.36, top(d)),
      col,
      1.14,
    );
    if (d % 6 === 0) box(b, vine(d, 0, -0.16), 0.09, 1.86, 0.09, 0x66573c);
    if (u < 17) {
      if (d % 4 === 0) {
        const x = -0.54,
          z = d + 1 + 0.3 * sin(u + d * 0.57);
        b.tri(
          vine(z - 0.12, x, 0.84),
          vine(z + 0.11, x, 0.85),
          vine(z, x - 0.048, 0.54),
          0x52532e,
        );
        b.tri(
          vine(z + 0.032, x - 0.05, 0.82),
          vine(z + 0.17, x, 0.84),
          vine(z + 0.09, x - 0.032, 0.63),
          0x7d8447,
        );
      }
      for (const z of [0.3, 1.1]) {
        const mid = vine(d + z, -0.53, 0.81);
        b.tri(
          vine(d + z - 0.3, -0.38, 0.74),
          mid,
          vine(d + z + 0.3, -0.37, 1.23),
          0x6a8b31,
        );
        b.tri(
          vine(d + z - 0.3, -0.38, 0.74),
          mid,
          vine(d + z + 0.11, -0.39, 0.31),
          0x486925,
        );
      }
      b.quad(
        vine(d, 0, 1.46),
        vine(d + 2, 0, 1.46),
        vine(d + 2, 0, 1.49),
        vine(d, 0, 1.49),
        0x6b6344,
      );
    }
  }
}

function tankBlock(b, at, d, side, obstacles) {
  const lane = side * 4.82;
  const p = (x, y, z) => at(d + z, lane + x, y);
  const stone = [0x99978c, 0x939184, 0x847f75][Math.floor(d / 14) % 3];
  for (const s of [-1, 1]) {
    b.quad(
      p(-0.61, -0.15, 0.77 * s),
      p(0.61, -0.15, 0.77 * s),
      p(0.39, 0.92, 0.49 * s),
      p(-0.39, 0.92, 0.49 * s),
      stone,
      0.8,
    );
    b.quad(
      p(0.61 * s, -0.15, -0.77),
      p(0.61 * s, -0.15, 0.77),
      p(0.39 * s, 0.92, 0.49),
      p(0.39 * s, 0.92, -0.49),
      stone,
      0.94,
    );
    for (let i = 0; i < 6; i++) {
      const stain = (x, h) => p(x, h, s * (0.743 - 0.262 * h));
      const x = 0.36 * sin(d + 4 * i),
        h = 0.36 + 0.23 * cos(i * 7 + d);
      b.tri(
        stain(x, h),
        stain(x + 0.08, h - 0.02),
        stain(x + 0.058, h - 0.09 - 0.1 * sin(i) ** 2),
        i % 2 ? 0x706f5d : 0x676758,
      );
    }
    b.quad(
      p(-0.45, 0.64, 0.59 * s),
      p(0.45, 0.64, 0.59 * s),
      p(0.4, 0.83, 0.532 * s),
      p(-0.4, 0.83, 0.532 * s),
      0xece7da,
      1,
      "reflector",
    );
    b.quad(
      p(-0.17, 0.64, 0.596 * s),
      p(0.17, 0.64, 0.596 * s),
      p(0.16, 0.83, 0.538 * s),
      p(-0.16, 0.83, 0.538 * s),
      0xe94424,
      1,
      "reflector",
    );
  }
  b.quad(
    p(-0.39, 0.92, -0.49),
    p(0.39, 0.92, -0.49),
    p(0.39, 0.92, 0.49),
    p(-0.39, 0.92, 0.49),
    stone,
    1.12,
  );
  obstacles.add(p(0, 0, -0.3), p(0, 0, 0.3), 0.58, "block");
}

function masonry(b, at, d, side, obstacles, character) {
  const welsh = character.country === "Wales";
  const u = side * (character.width + 0.89);
  const height = welsh ? 0.74 : 1.55;
  const p = (z, h, inset = 0) => at(d + z, u + side * inset, h);
  const stone = welsh
    ? [0x5d604c, 0x79745f, 0x747155]
    : [0x706c5c, 0x79705c, 0x766c61];
  const rows = welsh ? 3 : 5;
  for (let i = 0; i < rows; i++) {
    const lo = (i * height) / rows - 0.04,
      hi = ((i + 1) * height) / rows;
    const seam = 0.95 + 0.26 * sin(d + i * 17);
    for (const [a, c] of [
      [0, seam],
      [seam, 2],
    ]) {
      const offset = (0.08 * i) / rows + 0.035 * sin(i * 8 + a + d);
      b.quad(
        p(a, lo, offset),
        p(c, lo, offset),
        p(c, hi, offset),
        p(a, hi, offset),
        stone[(i + d) % 3],
        0.86 + 0.17 * cos(d * 4 + i + a),
      );
    }
  }
  b.quad(
    p(0, height, -0.04),
    p(2, height, -0.04),
    p(2, height, 0.49),
    p(0, height, 0.49),
    welsh ? 0x758045 : 0x9c9884,
  );
  obstacles.add(p(0, 0), p(2, 0), 0.09, "wall");
}

export function regionalProps(b, at, d, side, extent, character, obstacles) {
  const frame = (u) => landmark(b, at, d, side * u);
  switch (character.country) {
    case "Greece":
      if (side === 1 && d % 652 === 58 && extent > 20)
        bellTower(frame(11), true);
      break;
    case "Portugal":
      if (side === -1 && d % 650 === 58 && extent > 20) windmill(frame(14));
      break;
    case "Japan":
      if (d % 90 === (side > 0 ? 14 : 64)) convexMirror(b, at, d, side);
      if (side === -1 && d % 256 >= 70 && d % 256 < 154)
        masonry(b, at, d, side, obstacles, character);
      if (side === 1 && d % 618 === 54 && extent > 23) shrineGate(frame(10.5));
      break;
    case "Wales":
      if (d % 192 === (side > 0 ? 52 : 148) && extent > 13) {
        timber(frame(7.7));
        obstacles.add(
          at(d - 1.88, side * 7.7),
          at(d + 1.88, side * 7.7),
          0.89,
          "timber",
        );
      }
      if (side === -1 && d % 288 >= 50 && d % 288 < 132)
        masonry(b, at, d, side, obstacles, character);
      break;
    case "Italy":
      if (side === 1 && d % 728 >= 38 && d % 728 < 134 && extent > 24)
        oliveTerrace(b, at, d);
      if (side === 1 && d % 728 === 72 && extent > 22)
        bellTower(frame(13), false);
      break;
    case "Germany":
      if (isConcrete(character, d)) {
        if (d % 14 === (side > 0 ? 2 : 8)) tankBlock(b, at, d, side, obstacles);
      } else vineyard(b, at, d, side, extent, character);
      break;
  }
}

// Detail that follows the road surface is generated per two-metre row.
export function regionalRoad(b, at, d, character, width) {
  if (isConcrete(character, d)) {
    const seam = 0x5c5b53;
    b.quad(
      at(d, -0.025, 0.018),
      at(d, 0.025, 0.018),
      at(d + 2, 0.025, 0.018),
      at(d + 2, -0.025, 0.018),
      seam,
    );
    if (d % 6 === 0) {
      for (const s of [-1, 1]) {
        const a = s * width;
        b.quad(
          at(d, 0, 0.022),
          at(d, a, 0.022),
          at(d + 0.05, a, 0.022),
          at(d + 0.05, 0, 0.022),
          seam,
        );
      }
    }
  } else if (
    character.country === "Wales" &&
    sin(d * 0.23) + cos(d * 0.11) > 0.97
  ) {
    const u = (sin(d * 0.07) > 0 ? 1 : -1) * 0.92;
    const edge = (angle, k) =>
      at(
        d + 1 + (0.72 + 0.35 * cos(d * 1.91)) * cos(angle) * k,
        u + (0.17 + 0.08 * sin(d * 1.11)) * sin(angle) * k,
        0.016,
      );
    for (let i = 0; i < 7; i++) {
      const a = (i * 2 * PI) / 7,
        c = ((i + 1) * 2 * PI) / 7;
      b.tri(edge(a, 1), edge(c, 1), edge(0, 0), 0x6a6955, 0.9 + 0.14 * sin(a));
    }
  } else if (character.country === "Japan") {
    for (let i = 0; i < 2; i++) {
      const line = (z, x) => at(d + i + z, x, 0.012);
      b.quad(
        line(0, -0.054),
        line(0, 0.054),
        line(1, 0.054),
        line(1, -0.054),
        0xdb9334,
        0.92 + 0.08 * cos(d * 0.56),
      );
    }
    for (const s of [-1, 1]) {
      const channel = (z, offset) => at(d + z, s * (width + offset), 0.021);
      b.quad(
        channel(0, 0.14),
        channel(2, 0.14),
        channel(2, 0.43),
        channel(0, 0.43),
        0x686b63,
      );
      if (d % 10 === 0)
        for (let k = 0; k < 6; k++) {
          const z = k * 0.115;
          b.quad(
            channel(z, 0.14),
            channel(z + 0.05, 0.14),
            channel(z + 0.05, 0.43),
            channel(z, 0.43),
            0x262b2c,
          );
        }
    }
  }
}
