// Color regions are cut directly into the waving cloth to keep both sides
// visible without an extra texture or coplanar decals. Rows run bottom-up.
const red = 0xcc2335,
  white = 0xfffefa,
  green = 0x187646,
  gold = 0xffcc29;
const dragon = [
  "....................",
  ".....#......#.......",
  "...###...#.###..#...",
  ".####...#####...##..",
  "...##..######....##.",
  "....######..##...##.",
  "..###########...#...",
  ".##...######.###....",
  "....###..####.......",
  "...##......##.......",
  "..###....####.......",
  "....................",
];
function colorAt(flag, x, y) {
  switch (flag) {
    case 0:
      return (x > 5 / 18 && x < 8 / 18) || (y > 4 / 11 && y < 7 / 11)
        ? 0x16568a
        : white;
    case 1:
      return y > 0.5 ? 0xcd2c38 : white;
    case 2:
      return (x > 5 / 16 && x < 7 / 16) || (y > 0.4 && y < 0.6)
        ? gold
        : 0x1363ab;
    case 3: {
      const dx = Math.abs(x - 0.5),
        dy = Math.abs(y - 0.5);
      if (dx + 0.26 * dy < 0.084)
        return dx < 0.02 ? white : dx < 0.065 ? 0xa82e2d : 0x17171a;
      if (dy < 0.14) return 0xbe2933;
      if (dy < 0.19) return white;
      return y > 0.5 ? 0x26272b : 0x278447;
    }
    case 4: {
      if (x < 5 / 15 && y > 4 / 9) {
        return Math.abs(x - 2.5 / 15) < 0.5 / 15 ||
          Math.abs(y - 6.5 / 9) < 0.5 / 9
          ? white
          : 0x155aa3;
      }
      return Math.floor(y * 9) % 2 ? white : 0x155aa3;
    }
    case 5: {
      const r = Math.hypot((x - 0.4) * 1.65, y - 0.5);
      if (r < 0.1) return white;
      if (r < 0.145) return red;
      if (r < 0.205) return gold;
      return x < 0.4 ? 0x136435 : 0xd92d2e;
    }
    case 6:
      return Math.hypot((x - 0.5) * 1.65, y - 0.5) < 0.29 ? 0xbb1538 : white;
    case 7:
      return dragon[11 - Math.floor(y * 12)][Math.floor(x * 20)] === "#"
        ? red
        : y < 0.5
          ? green
          : white;
    case 8:
      return x < 1 / 3 ? green : x < 2 / 3 ? white : red;
    case 10:
    case 11: {
      if (x < 0.5 && y > 0.5) {
        const u = Math.abs(x - 0.25),
          v = Math.abs(y - 0.75);
        if (u < 0.036 || v < 0.04) return red;
        if (u < 0.057 || v < 0.07 || Math.abs(u - v) < 0.036) return white;
      }
      if (flag === 11 && Math.hypot((x - 0.25) * 1.45, y - 0.24) < 0.115)
        return white;
      const r = Math.min(
        Math.hypot(x - 0.73, y - 0.2),
        Math.hypot(x - 0.73, y - 0.79),
        Math.hypot(x - 0.59, y - 0.54),
        Math.hypot(x - 0.86, y - 0.61),
      );
      if (flag === 10 && r < 0.052) return red;
      if (r < 0.074 || (flag === 11 && Math.hypot(x - 0.804, y - 0.43) < 0.041))
        return white;
      return 0x082b6f;
    }
    case 9:
      return y < 1 / 3 ? gold : y < 2 / 3 ? red : 0x1b1716;
  }
}

// Merge vertically adjacent pixels into strips once, outside the render loop.
function pattern(flag, columns, rows) {
  const regions = [];
  for (let i = 0; i < columns; i++) {
    const x = (i + 0.5) / columns;
    let lo = 0;
    for (let j = 1; j <= rows; j++) {
      const color = colorAt(flag, x, (lo + 0.5) / rows);
      if (j < rows && colorAt(flag, x, (j + 0.5) / rows) === color) continue;
      regions.push([
        i / columns,
        (i + 1) / columns,
        1 - j / rows,
        1 - lo / rows,
        color,
      ]);
      lo = j;
    }
  }
  return regions;
}

const patterns = {
  0: pattern(0, 18, 11),
  1: pattern(1, 6, 2),
  2: pattern(2, 16, 10),
  3: pattern(3, 28, 16),
  4: pattern(4, 15, 9),
  5: pattern(5, 20, 16),
  6: pattern(6, 24, 16),
  7: pattern(7, 20, 12),
  8: pattern(8, 6, 1),
  9: pattern(9, 6, 3),
  10: pattern(10, 26, 18),
  11: pattern(11, 26, 18),
};

// Shared by the menu and the crowd. Rectangles use a top-left origin and
// normalized [left, right, top, bottom, RGB] coordinates.
export function flagStrips(index) {
  return patterns[index] ?? [];
}

export function drawFlag(flag, fly, quad, time) {
  for (const [a, b, lo, hi, color] of flagStrips(flag))
    quad(
      fly(a, (1 - hi) * 0.97),
      fly(b, (1 - hi) * 0.97),
      fly(b, (1 - lo) * 0.97),
      fly(a, (1 - lo) * 0.97),
      color,
      0.92 + 0.08 * Math.sin(a * 6 + time * 5),
    );
}
