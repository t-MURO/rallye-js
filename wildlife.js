// Fixed herds stand beyond the verge, behind the stock fence or across the
// ford. Their feet share one local frame so the road can't warp a silhouette.
const { sin, cos, PI } = Math;
function animal(batch, at, d, lane, scale, heading) {
  const b = batch.rigid?.(d) ?? batch;
  const y = at(d, lane)[1];
  const point = (u, h, v) => [
    lane + scale * (u * cos(heading) - v * sin(heading)),
    y + h * scale,
    -d + scale * (u * sin(heading) + v * cos(heading)),
  ];
  // Tapered cross sections describe legs, torsos and the incline of a neck.
  function shape(rows, coat, sides = 6, spots = false) {
    for (let j = 1; j < rows.length; j++) {
      const edge = (row, i) => {
        const [x, y, z, rx, rz] = row;
        const a = (i * 2 * PI) / sides;
        return point(x + rx * cos(a), y, z + rz * sin(a));
      };
      for (let i = 0; i < sides; i++) {
        const lo = rows[j - 1],
          hi = rows[j];
        const a = edge(lo, i),
          c = edge(lo, i + 1),
          f = edge(hi, i + 1),
          g = edge(hi, i);
        const tone = 0.86 + 0.19 * cos((i * 2 * PI) / sides - 0.9);
        if (!lo[3]) b.tri(a, f, g, coat, tone);
        else if (!hi[3]) b.tri(a, c, f, coat, tone);
        else {
          b.quad(a, c, f, g, coat, tone);
          if (spots) {
            const inset = (p, q, k) =>
              p.map((v, axis) => v + (q[axis] - v) * k);
            b.quad(
              inset(a, f, 0.15),
              inset(c, g, 0.11),
              inset(f, a, 0.22),
              inset(g, c, 0.18),
              0x93512e,
              tone,
            );
          }
        }
      }
    }
  }
  function oval(x, y, z, length, h, width, color) {
    shape(
      [
        [x, y - h, z, 0, 0],
        [x, y - h * 0.41, z, length, width * 0.87],
        [x, y + h * 0.46, z, length * 0.94, width],
        [x, y + h, z, 0, 0],
      ],
      color,
    );
  }
  return { shape, oval };
}

function giraffe(model) {
  const { shape, oval } = model;
  const tan = 0xf3bd6a,
    dark = 0x5c3626;
  for (const s of [-1, 1])
    for (const f of [-1, 1]) {
      const x = f * 0.73,
        z = s * 0.27,
        k = x + 0.16 * s;
      shape(
        [
          [k, -0.24, z, 0.095, 0.07],
          [k, 0.13, z, 0.094, 0.081],
          [x, 0.95, z, 0.075, 0.064],
          [x, 1.56, z, 0.14, 0.12],
          [x, 2.4, z, 0.21, 0.21],
        ],
        tan,
        5,
      );
      oval(k, 0.045, z, 0.127, 0.11, 0.088, dark);
      shape(
        [
          [x, 1.4, z, 0.127, 0.12],
          [x, 1.7, z, 0.165, 0.157],
        ],
        0xb46a32,
        5,
      );
    }
  shape(
    [
      [0, 1.64, 0, 0, 0],
      [0, 1.8, 0, 0.91, 0.35],
      [0, 2.18, 0, 1.12, 0.51],
      [0, 2.52, 0, 1, 0.46],
      [0.16, 2.74, 0, 0.7, 0.27],
      [0.32, 2.79, 0, 0, 0],
    ],
    tan,
    10,
    true,
  );
  const neck = [];
  for (let i = 0; i <= 6; i++) {
    const k = i / 6,
      r = 0.383 - 0.212 * k;
    neck.push([0.63 + 0.9 * k, 2.34 + k * 2.39, 0, r, r * 0.79]);
  }
  shape(neck, tan, 7, true);
  shape(
    [
      [0.38, 2.6, 0, 0.12, 0.07],
      [1.41, 4.76, 0, 0.093, 0.05],
    ],
    dark,
    4,
  );
  oval(1.63, 4.75, 0, 0.32, 0.27, 0.249, tan);
  oval(1.957, 4.66, 0, 0.31, 0.16, 0.17, tan);
  oval(2.162, 4.61, 0, 0.143, 0.112, 0.156, dark);
  for (const side of [-1, 1]) {
    const z = 0.128 * side;
    shape(
      [
        [1.58, 4.84, z, 0.063, 0.056],
        [1.56, 5.17, z, 0.042, 0.044],
      ],
      tan,
      5,
    );
    oval(1.56, 5.174, z, 0.067, 0.068, 0.066, dark);
    shape(
      [
        [1.493, 4.79, z, 0.069, 0.061],
        [1.401, 4.945, z * 2.84, 0.086, 0.061],
        [1.336, 5.052, z * 3.13, 0, 0],
      ],
      tan,
      5,
    );
    oval(1.794, 4.81, 0.202 * side, 0.052, 0.054, 0.047, 0x231e14);
  }
  shape(
    [
      [-1.31, 1.22, 0, 0.02, 0.02],
      [-1.08, 2.38, 0, 0.05, 0.05],
    ],
    dark,
    4,
  );
  oval(-1.32, 1.17, 0, 0.073, 0.208, 0.068, dark);
}
function sheep({ oval, shape }, grazing) {
  const wool = 0xf8f2d9,
    black = 0x342f2b;
  for (const side of [-1, 1]) {
    for (const f of [-1, 1])
      shape(
        [
          [0.44 * f, -0.11, 0.175 * side, 0.046, 0.039],
          [0.43 * f, 0.56, 0.165 * side, 0.083, 0.073],
        ],
        black,
        4,
      );
  }
  oval(0, 0.655, 0, 0.762, 0.435, 0.399, wool);
  oval(-0.63, 0.66, 0, 0.183, 0.193, 0.18, wool);
  const h = grazing ? 0.228 : 0.79;
  oval(0.627, (0.66 + h) / 2, 0, 0.26, 0.23, 0.234, wool);
  oval(0.8, h, 0, 0.26, 0.214, 0.18, black);
  oval(0.8, h + 0.145, 0, 0.207, 0.142, 0.19, wool);
  for (const side of [-1, 1])
    oval(0.78, h + 0.09, side * 0.21, 0.074, 0.064, 0.125, black);
}

export function safariHerd(b, at, d, extent) {
  // On the far bank, leave enough room for both travel directions.
  if (d === 174 && extent > 17)
    giraffe(animal(b, at, d, 11.8, 1.05, PI + 0.44));
  if (d === 182 && extent > 21)
    giraffe(animal(b, at, d, 11.2, 0.77, PI - 0.22));
  if (d === 184 && extent > 25) giraffe(animal(b, at, d, 23.6, 1.1, 0.33));
}

export function pasture(b, at, d, extent) {
  const p = (s, h, dx = 0) => at(d + s, 6.45 + dx, h);
  const wood = 0x6a543c;
  // Strained wire and a wooden field gate set back from the verge.
  if (d % 4 === 0) {
    const post = (x, z, h) => p(z, h, x);
    for (const side of [-1, 1]) {
      b.quad(
        post(-0.072, side * 0.075, -0.12),
        post(0.072, side * 0.075, -0.12),
        post(0.072, side * 0.075, 1.05),
        post(-0.072, side * 0.075, 1.05),
        wood,
      );
      b.quad(
        post(side * 0.072, -0.075, -0.12),
        post(side * 0.072, 0.075, -0.12),
        post(side * 0.072, 0.075, 1.05),
        post(side * 0.072, -0.075, 1.05),
        wood,
        0.78,
      );
    }
  }
  const gate = d % 480 >= 72 && d % 480 < 76;
  for (const h of [0.28, 0.58, 0.88])
    b.quad(
      p(0, h),
      p(2, h),
      p(2, h + (gate ? 0.112 : 0.017)),
      p(0, h + (gate ? 0.112 : 0.017)),
      gate ? wood : 0x5c625b,
    );
  if (gate) {
    const high = d % 4 === 0 ? 0.97 : 0.27;
    b.quad(
      p(0, high, -0.024),
      p(2, 1.24 - high, -0.024),
      p(2, 1.34 - high, -0.024),
      p(0, high + 0.1, -0.024),
      wood,
      0.84,
    );
  }
  if (d % 6 !== 0 || extent < 18) return;
  const lane = 10.4 + 4.2 * (1 + sin(d * 1.6));
  sheep(
    animal(
      b,
      at,
      d,
      lane,
      0.95 + 0.14 * cos(d * 0.66),
      PI + 0.84 * sin(d * 0.72),
    ),
    d % 12 === 0,
  );
  if (d % 12 === 0 && extent > 25)
    sheep(animal(b, at, d + 1.6, lane + 3, 0.69, d * 0.5), false);
}
