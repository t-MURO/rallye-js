import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from "three";

const leather = 0x1b2029,
  palm = 0x343a44,
  rubber = 0x101419,
  thread = 0xe7e6da;
const tau = Math.PI * 2;
const v = (x, y, z) => new Vector3(x, y, z);

// A glove is one continuous draw call. Profiles and stitching are in mm.
// Fingers use the same vertex layout in their grip, release and paddle poses.
function fabric(lengthScale = 1) {
  const uv = [],
    pos = [],
    color = [],
    triangles = [];
  const ink = new Color();
  function point(p, shade) {
    pos.push(p.x / 1000, p.y / 1000, p.z / 1000);
    uv.push((p.x + p.y * 0.49) / 22, (p.z * lengthScale + p.y * 0.43) / 22);
    ink.set(shade);
    color.push(ink.r, ink.g, ink.b);
  }
  function loft(n, rows, sample, closed = true) {
    const start = pos.length / 3;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < n; j++) {
        sample(point, i, j, (tau * j) / n);
        if (!i || (!closed && j === n - 1)) continue;
        const a = start + n * (i - 1) + j,
          b = start + n * (i - 1) + ((j + 1) % n);
        triangles.push(a, b, a + n, b, b + n, a + n);
      }
    }
  }
  function tube(points, radii, shade, sides = 8, steps = points.length * 2) {
    const curve = new CatmullRomCurve3(points.map(([x, y, z]) => v(x, y, z)));
    const frames = curve.computeFrenetFrames(steps, false);
    const center = v();
    loft(sides, steps + 1, (emit, i, j, t) => {
      const f = i / steps;
      if (j === 0) curve.getPointAt(f, center);
      const r = f * (radii.length - 1),
        k = Math.min(Math.floor(r), radii.length - 2);
      const radius = radii[k] + (radii[k + 1] - radii[k]) * (r - k);
      const p = center
        .clone()
        .addScaledVector(frames.normals[i], radius * Math.cos(t))
        .addScaledVector(frames.binormals[i], radius * Math.sin(t));
      emit(p, typeof shade === "function" ? shade(f, j) : shade);
    });
  }
  function geometry() {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(color, 3));
    g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    g.setIndex(triangles);
    g.computeVertexNormals();
    return g;
  }
  return { loft, tube, geometry };
}

function handShape(config, pose) {
  const { panel, trim } = config;
  const { loft, tube, geometry } = fabric();
  // Asymmetric metacarpal profiles. The thumb side rolls inward towards
  // the wheel, while the little-finger side tapers into the heel of the hand.
  const sections = [
    [31, 0, -12, 4, 30],
    [32, 0, -5, 14, 39],
    [31, 0, 4, 18, 43],
    [26, -1, 17, 24, 46],
    [19, -4, 30, 29, 45],
    [14, -8, 44, 31, 41],
    [15, -14, 57, 27, 37],
    [17, -17, 69, 28, 33],
    [20, -18, 79, 29, 32],
    [20, -18, 88, 22, 25],
    [20, -18, 90, 0.5, 0.5],
  ];
  loft(24, sections.length, (emit, i, j, t) => {
    const [x, y, z, rx, ry] = sections[i];
    const c = Math.cos(t),
      s = Math.sin(t);
    const shade = c < -0.24 ? palm : c < 0.24 ? leather : panel;
    emit(v(x + rx * c, y + ry * s, z - 4 * s), shade);
  });
  const fingers = [
    [-1, 33, 10.6],
    [0, 11.8, 11.1],
    [1, -10, 10.6],
    [2, -30.5, 9.5],
  ];
  for (const [id, y, r] of fingers) {
    const reach =
      pose === "release" ? 1 : pose === "paddle" && id <= 0 ? 0.86 : 0;
    const spread = id === -1 ? 6 : id === 2 ? -6 : 0;
    const dx = id === 2 ? 3 : 0;
    const path = [
      [29, y, 13],
      [32, y, -3],
      [28 + reach * 4, y, -18],
      [13 + reach * 13, y + spread * reach, -28 - reach * 9],
      [-5 + reach * 18 + dx, y + spread * reach, -29 - reach * 26],
      [-18 + reach * 20 + dx, y + spread * reach, -20 - reach * 44],
      [-21 + reach * 21 + dx, y + spread * reach, -11 - reach * 57],
    ];
    tube(
      path,
      [r * 0.86, r * 1.07, r, r * 0.94, r * 0.88, r * 0.78, 1.1],
      (f) => (f > 0.63 ? palm : f > 0.23 ? leather : panel),
      10,
      15,
    );
    // Raised dorsal seam on each finger follows the first two phalanges.
    tube(
      path
        .slice(0, 4)
        .map(([x, y, z], i) => [
          x + r * (i === 3 ? 0.4 : 0.93),
          y + 1,
          z - i * 1.5,
        ]),
      [0.4, 1.04, 0.94, 0.45],
      id === -1 ? trim : rubber,
      5,
      7,
    );
  }
  const open = pose === "release" ? 1 : 0;
  tube(
    [
      [12, -17, 54],
      [1, -4, 42],
      [-8, 11, 33],
      [-15 - open * 14, 24, 23],
      [-19 - open * 21, 34, 11],
      [-19 - open * 25, 38, 0],
      [-17 - open * 28, 37, -8],
    ],
    [14, 18, 17, 14, 12.4, 10.1, 1.4],
    (f) => (f < 0.34 ? palm : f < 0.8 ? panel : leather),
    12,
    18,
  );
  tube(
    [
      [0, 5, 52],
      [-8, 17, 45],
      [-17 - open * 12, 32, 33],
      [-22 - open * 18, 43, 18],
      [-22 - open * 22, 48, 4],
    ],
    [0.45, 0.87, 1.15, 0.95, 0.4],
    leather,
    5,
    11,
  );

  // Contrasting protection panel, piping and wrist binding.
  tube(
    [
      [37, 37, 5],
      [33, 41, 17],
      [23, 40, 30],
      [18, 33, 45],
      [20, 23, 59],
      [22, 15, 72],
    ],
    [1.2, 1.9, 1.6, 1.7, 1.8, 1.1],
    trim,
    6,
    14,
  );
  tube(
    [
      [38, -32, 7],
      [37, -42, 20],
      [26, -46, 34],
      [21, -46, 47],
      [22, -47, 62],
    ],
    [1, 1.6, 1.4, 1.4, 1],
    thread,
    5,
    10,
  );
  const band = [
    [60, 27, 34, leather],
    [62, 29, 35, trim],
    [65, 30, 36, trim],
    [66, 31, 36, rubber],
    [79, 32, 36, rubber],
    [81, 31, 35, panel],
    [84, 30, 34, leather],
    [86, 27, 32, leather],
  ];
  loft(24, band.length, (emit, i, j, t) => {
    const [z, rx, ry, col] = band[i];
    emit(
      v(18 + rx * Math.cos(t), -16 + ry * Math.sin(t), z - 3 * Math.sin(t)),
      col,
    );
  });
  // Sewn chevrons on the upper side of the cuff.
  for (let k = 0; k < 3; k++) {
    loft(
      2,
      3,
      (emit, j, i) => {
        const t = 1.28 + k * 0.26 + 0.13 * i + 0.08 * (1 - Math.abs(j - 1));
        emit(
          v(18 + 32.8 * Math.cos(t), -16 + 36.5 * Math.sin(t), 65.7 + j * 4.4),
          k === 2 ? trim : thread,
        );
      },
      false,
    );
  }
  return geometry();
}

function sleeveShape(config) {
  const { loft, geometry } = fabric(0.315);
  // Longitudinal dimension is normalized so the fabric can follow the elbow.
  const rings = [
    [0, 27, leather],
    [18, 32, leather],
    [44, 34, leather],
    [54, 35, config.trim],
    [65, 36, config.trim],
    [72, 37, config.suit],
    [110, 42, config.suit],
    [128, 40, config.suit],
    [145, 44, config.suit],
    [180, 46, config.suit],
    [195, 44, config.suit],
    [211, 48, config.suit],
    [268, 49, config.suit],
    [305, 47, config.suit],
    [350, 52, config.suit],
    [545, 57, config.suit],
    [690, 58, config.suit],
    [760, 63, config.suit],
    [820, 59, config.suit],
    [955, 65, config.suit],
    [1000, 64, config.suit],
  ];
  const surface = (i, t, lift = 0) => {
    const [z, r] = rings[i];
    const size = r * (1 + 0.032 * Math.sin(5 * t + i * 0.66)) + lift;
    return v(
      size * Math.cos(t),
      size * Math.sin(t) * 0.95,
      z + Math.min(11, z * 0.1) * Math.cos(2 * t + i * 0.9),
    );
  };
  loft(24, rings.length, (emit, i, j, t) => emit(surface(i, t), rings[i][2]));
  // Contrast piping runs along both seams. A raised panel carries the
  // stitched bars just below the wrist, independently of the sleeve folds.
  for (const s of [-1, 1]) {
    const t = Math.PI / 2 + s * 0.82;
    for (const [w, lift, col] of [
      [0.071, 0.5, leather],
      [0.033, 0.79, thread],
    ])
      loft(
        2,
        rings.length - 5,
        (emit, i, j) => emit(surface(i + 5, t + (j * 2 - 1) * w, lift), col),
        false,
      );
  }
  loft(
    8,
    7,
    (emit, i, j) => emit(surface(i + 5, 0.95 + j * 0.178, 0.89), rubber),
    false,
  );
  loft(
    8,
    5,
    (emit, i, j) => emit(surface(i + 6, 1.01 + j * 0.16, 1.27), leather),
    false,
  );
  for (let k = 0; k < 3; k++) {
    loft(
      2,
      4,
      (emit, i, j) => {
        const t = 1.145 + k * 0.265 + 0.16 * j + 0.055 * i;
        emit(surface(i + 6, t, 1.92), k === 2 ? config.trim : thread);
      },
      false,
    );
  }
  return geometry();
}

// A small neutral twill tile breaks up the reflected light on fabric. Share
// the same texture between every car and let vertex colors define the livery.
let twill;
function weave() {
  if (twill) return twill;
  const px = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const strand = (x + 2 * y) % 8;
      const c = 226 + (strand < 4 ? 12 : 0) + ((x ^ y) % 2 ? 8 : 0);
      px.set([c, c, c, 255], (y * 32 + x) * 4);
    }
  twill = new DataTexture(px, 32, 32);
  twill.wrapS = twill.wrapT = RepeatWrapping;
  twill.generateMipmaps = true;
  twill.magFilter = LinearFilter;
  twill.minFilter = LinearMipmapLinearFilter;
  twill.needsUpdate = true;
  return twill;
}

export function racingGloves(config) {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    map: weave(),
    roughness: 0.87,
    metalness: 0.015,
  });
  const hand = handShape(config, "grip");
  const poses = [handShape(config, "release"), handShape(config, "paddle")];
  for (const name of ["position", "normal"])
    hand.morphAttributes[name] = poses.map((g) => g.attributes[name]);
  const sleeve = sleeveShape(config);
  return [-1, 1].map((side) => {
    const glove = new Mesh(hand, material),
      arm = new Mesh(sleeve, material);
    glove.scale.x = side;
    glove.name = side === 1 ? "Right glove" : "Left glove";
    arm.name = side === 1 ? "Right sleeve" : "Left sleeve";
    return { glove, arm, side };
  });
}
