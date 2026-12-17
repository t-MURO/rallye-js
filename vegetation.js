const { cos, sin, PI } = Math;

// The branch tips of a nearby tree break up its silhouette. Distant trees
// keep the same proportions and colors with a much smaller number of faces.
function crown(b, x, y, z, radius, height, color, tone, phase, sides) {
  const high = [x + radius * 0.18, y + height, z - radius * 0.22];
  const low = [x - radius * 0.17, y - height * 0.64, z];
  let prev;
  for (let i = 0; i <= sides; i++) {
    const t = (2 * PI * i) / sides + phase;
    const r = radius * (1 + 0.19 * sin(t * 3 + phase));
    const point = [
      x + r * cos(t),
      y + height * 0.29 * cos(t * 2),
      z + r * sin(t),
    ];
    if (i) {
      b.tri(prev, point, high, color, tone * (1.1 + 0.22 * cos(t)));
      b.tri(prev, point, low, color, tone * (0.66 + 0.14 * cos(t)));
    }
    prev = point;
  }
}

function limb(b, [x, y, z], end, radius, color) {
  b.tri([x - radius, y, z], [x + radius, y, z], end, color);
  b.tri([x, y, z - radius], [x, y, z + radius], end, color, 0.77);
}

export function tree(b, at, d, lane, h, color, n, rand, country) {
  b = b.rigid?.(d) ?? b;
  const [x, y, z] = at(d, lane, -0.25);
  const close = Math.abs(lane) < 17;
  const phase = 2 * PI * rand();
  const tone = 0.65 + 0.63 * rand();
  const radius = h * (0.012 + rand() * 0.01);
  const lean = (rand() - 0.5) * h * 0.084;
  const savanna = n === 3 && country !== "Greece" && country !== "Portugal";
  const birch =
    country === "Portugal" || ((n === 0 || n === 2) && rand() < 0.18);
  const oak =
    country === "Greece" ||
    country === "Germany" ||
    (n === 1 &&
      rand() <
        (country === "Japan" ? 0.08 : country === "Italy" ? 0.45 : 0.21));
  const wood =
    country === "Portugal"
      ? 0xb99a75
      : birch
        ? 0xdcd3bd
        : savanna
          ? 0x5d4029
          : 0x563d2d;
  const top = birch || savanna || oak ? 0.75 : 0.89;
  limb(b, [x, y, z], [x + lean * top, y + h * top, z], radius * 1.35, wood);
  if (savanna || birch || oak) {
    const size = h * (savanna ? 0.355 : oak ? 0.24 : 0.16);
    const sideCount = close || savanna ? 3 : 2;
    const leaf =
      country === "Japan"
        ? 0xb36335
        : country === "Greece"
          ? rand() < 0.5
            ? 0x72804b
            : 0x858759
          : country === "Portugal"
            ? 0x597459
            : savanna
              ? color
              : n === 2
                ? 0xa4b4ba
                : oak
                  ? 0x62804b
                  : rand() < 0.56
                    ? 0x72954f
                    : 0x9ca74d;
    for (let i = 0; i < sideCount; i++) {
      const t = phase + (i * 2 * PI) / sideCount;
      const start = [x + lean * 0.37, y + h * (0.28 + i * 0.059), z];
      const dx = size * cos(t) * (savanna ? 0.92 : 0.65);
      const dz = size * sin(t) * (savanna ? 0.92 : 0.65);
      const level =
        y +
        h *
          ((savanna ? 0.64 : 0.54) +
            i * (savanna ? 0.04 : 0.092) +
            0.085 * rand());
      const center = [x + lean + dx, level, z + dz];
      limb(b, start, center, radius * 0.91, wood);
      if (close)
        limb(
          b,
          [x + dx * 0.55 + lean * 0.7, (start[1] + level) * 0.5, z + dz * 0.5],
          [x + dx * 1.4 + lean, level + h * 0.05, z + dz * 0.48],
          radius * 0.48,
          wood,
        );
      crown(
        b,
        ...center,
        size * (0.65 + 0.34 * rand()),
        h * (savanna ? 0.13 : 0.21),
        leaf,
        tone * (0.75 + i * 0.12),
        t,
        close ? 6 : 5,
      );
    }
    return;
  }
  const snow = n === 2;
  const width =
    h *
    (country === "Italy"
      ? 0.055 + rand() * 0.035
      : country === "Japan"
        ? 0.085 + rand() * 0.06
        : 0.103 + rand() * 0.102);
  const start = 0.1 + rand() * 0.25;
  const tiers = close ? 6 : Math.abs(lane) > 29 ? 3 : 4;
  const tips = close ? 10 : 6;
  for (let j = 0; j < tiers; j++) {
    const f = j / tiers;
    const level = start + f * (1 - start);
    const r = width * (1 - f * 0.78);
    const turn = phase + j * 1.93;
    const apex = [
      x + lean * (level + 0.19),
      y + h * Math.min(1, level + ((1 - start) * 1.84) / tiers),
      z,
    ];
    let last;
    for (let i = 0; i <= tips; i++) {
      const t = (2 * PI * i) / tips + turn;
      const stretch = 0.94 + 0.27 * sin(4 * t + turn) + 0.17 * cos(3 * t);
      const u = Math.cos(t) * r * stretch,
        v = Math.sin(t) * r * stretch;
      const tip = [
        x + lean * level + u,
        y + level * h + r * (0.89 - stretch) * 0.54,
        z + v,
      ];
      if (i) {
        const dusted = snow && (j === tiers - 1 || sin(t * 3 + phase) > -0.42);
        const shade = (0.79 + 0.25 * cos(t) + f * 0.23) * tone;
        b.tri(last, tip, apex, dusted ? 0xe1ecf5 : color, shade);
      }
      if (close && i % 2 === 1 && j < tiers - 1) {
        // Thin drooping side shoots catch the light beneath the crown.
        const end = [
          x + lean * level + u * 1.18,
          tip[1] - r * 0.16,
          z + v * 1.18,
        ];
        b.tri(
          [x + lean * level, tip[1] + 0.22 * r, z],
          tip,
          end,
          color,
          0.55 * tone,
        );
        b.tri(
          [tip[0] - v * 0.21, tip[1] + r * 0.45, tip[2] + u * 0.21],
          tip,
          end,
          snow ? 0xcbdde9 : color,
          0.96 * tone,
        );
      }
      last = tip;
    }
  }
}

export function understory(b, at, d, lane, stage, rand) {
  const [x, y, z] = at(d, lane, 0);
  const size = 0.34 + rand() * 0.56;
  const foliage = [0x507430, 0x69743c, 0x65818a, 0x989039][stage];
  const dry = stage === 3;
  for (let i = 0; i < 2; i++) {
    const u = x + (i ? 0.36 : -0.36) * size;
    const h = size * (0.35 + 0.39 * rand());
    crown(
      b,
      u,
      y + h * 0.49,
      z + rand() * 0.29,
      size * 0.69,
      h,
      stage === 2 && i ? 0xe9f3f8 : foliage,
      0.67 + rand() * 0.55,
      rand() * 3,
      5,
    );
  }
  if (stage === 2) return;
  // Keep the collision and scenery random streams independent of extra detail.
  for (let i = 0; i < 14; i++) {
    const angle = i * 2.4 + d;
    const dx = cos(angle),
      dz = sin(angle);
    const root = x + dx * size * 0.8,
      depth = z + dz * size * 0.79;
    const tip = y + 0.12 + size * (0.16 + 0.1 * sin(i * 1.71));
    b.tri(
      [root - 0.024, y, depth],
      [root + 0.024, y, depth],
      [root + dx * 0.13, tip, depth + dz * 0.13],
      dry ? 0xc6ad64 : 0x819647,
      0.87 + 0.27 * dx,
    );
  }
  // Wildflowers beside the ditch and little tufts of dry seed heads.
  const bloom = dry ? 0xe6bc68 : rand() < 0.56 ? 0xffdb71 : 0xe9e7d0;
  for (let i = 0; i < 4; i++) {
    const u = x + size * (rand() - 0.5),
      w = z + size * 0.73;
    const h = y + 0.26 + rand() * 0.34;
    b.tri([u, y, w], [u + 0.02, y, w], [u + 0.05, h, w], foliage);
    b.tri(
      [u, h, w],
      [u + 0.09, h, w],
      [u + 0.04, h + (dry ? 0.155 : 0.066), w + 0.05],
      bloom,
    );
  }
}

// Gnarled trunks with a low, silvery canopy on the Ligurian terraces.
export function oliveTree(batch, at, d, lane) {
  const b = batch.rigid?.(d) ?? batch;
  const [x, y, z] = at(d, lane, 0.46);
  const height = 2.75 + 0.46 * sin(d);
  limb(b, [x, y, z], [x + 0.25, y + height * 0.8, z], 0.41, 0x54442d);
  for (let i = 0; i < 4; i++) {
    const a = 1.57 * i + d;
    const c = [x + 1.02 * cos(a), y + height + 0.51 * sin(2 * a), z + sin(a)];
    limb(b, [x + 0.13, y + 0.98, z], c, 0.21, 0x685336);
    crown(b, ...c, 1.2, 0.96, i % 2 ? 0x78824b : 0x76804c, 0.94, a, 7);
  }
}
