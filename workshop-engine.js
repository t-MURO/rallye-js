import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Visual interpretations of the selected rally layouts. The pack, heat
// shields and plumbing are designed to fit these particular Blender shells.
export const engines = [
  ["SUBARU", "Boxer 4 · Turbo", 0xc42e29],
  ["Audi Sport", "Inline 5 · Turbo", 0x292d32],
  ["MITSUBISHI", "Inline 4 · Turbo", 0xcb1d13],
  ["SUBARU", "Boxer 4 · Turbo", 0xca1c13],
  ["LANCIA", "V6 · Naturally aspirated", 0x343a3e],
  ["ABARTH", "Inline 4 · Supercharged", 0xce2521],
  ["PEUGEOT TALBOT", "Inline 4 · Turbo", 0x246cc0],
  ["COSWORTH", "Inline 4 · Turbo", 0x223d78],
  ["LANCIA", "Inline 4 · Twincharged", 0xbe2921],
  ["LANCIA", "Inline 4 · Turbo", 0xc32124],
  ["TOYOTA", "Inline 4 · Turbo", 0x282e38],
  ["COSWORTH", "Inline 4 · Turbo", 0x245592],
  ["PEUGEOT SPORT", "Inline 4 · Turbo", 0xca2823],
  ["FORD RACING", "Inline 4 · Turbo", 0x224dae],
  ["CITROËN SPORT", "Inline 4 · Turbo", 0xba1411],
];

const axisY = new T.Vector3(0, 1, 0);
const vector = (xyz) => new T.Vector3(...xyz);
export function engineBay(index, layout) {
  const [make, , headColor] = engines[index];
  const bay = new T.Group();
  bay.name = "Service engine";
  const { mid, sign, hinge, lip, endWidth, waist, nose } = layout;
  const height = mid
    ? Math.min(nose - 0.01, 0.844)
    : Math.min(waist - 0.041, nose + 0.041);
  bay.position.set(0, height, (hinge + lip) * 0.5 * sign);
  bay.scale.set(endWidth / 0.66, mid ? 1 : 0.93, lip - hinge);
  if (!mid) bay.rotation.y = Math.PI;
  const mat = (color, metalness = 0.35, roughness = 0.43) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const rubber = mat(0x161b22, 0.03, 0.77),
    black = mat(0x313640, 0.22),
    nickel = mat(0xdce1df, 0.72, 0.26),
    alloy = mat(0x989d9a, 0.52),
    gold = mat(0xd19943, 0.6),
    iron = mat(0x5c6269, 0.47),
    exhaust = mat(0x96715b, 0.52),
    paint = mat(headColor, 0.36),
    blue = mat(0x245abb, 0.22),
    red = mat(0xd1281e, 0.14),
    ivory = mat(0xf4ddae, 0.14, 0.56),
    yellow = mat(0xffbf22, 0.13);
  // Bake the many fittings into one draw per finish.
  const batches = new Map();
  function part(material, geometry, position, rotation) {
    if (rotation) geometry.applyQuaternion(rotation);
    geometry.translate(...position);
    geometry.deleteAttribute("uv");
    const value = geometry.index ? geometry.toNonIndexed() : geometry;
    if (value !== geometry) geometry.dispose();
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(value);
  }
  const box = (m, p, size, r = 0) =>
    part(
      m,
      r ? new RoundedBoxGeometry(...size, 2, r) : new T.BoxGeometry(...size),
      p,
    );
  function pipe(m, a, b, r, n = 14) {
    const start = vector(a),
      end = vector(b),
      dir = end.clone().sub(start);
    part(
      m,
      new T.CylinderGeometry(r, r, dir.length(), n),
      start.lerp(end, 0.5).toArray(),
      new T.Quaternion().setFromUnitVectors(axisY, dir.normalize()),
    );
  }
  const disc = (m, x, y, z, r, h, n) =>
    pipe(m, [x, y - h * 0.5, z], [x, y + h * 0.5, z], r, n);
  function hose(m, points, r) {
    const curve = new T.CatmullRomCurve3(points.map(vector));
    part(
      m,
      new T.TubeGeometry(curve, Math.max(14, points.length * 5), r, 10, false),
      [0, 0, 0],
    );
  }
  function badge(text, x, y, z, w, h, angle = 0) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 96;
    const c = canvas.getContext("2d");
    c.fillStyle = "#f5f3e8";
    c.font = "italic 900 68px Arial";
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.fillText(text, 256, 50, 490);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    const plane = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      }),
    );
    plane.rotation.set(-Math.PI / 2, 0, angle);
    plane.position.set(x, y, z);
    bay.add(plane);
  }
  // Tub, wheel wells and fastened bulkhead.
  box(rubber, [0, -0.37, 0], [1.35, 0.08, 1.04]);
  box(black, [0, -0.204, -0.482], [1.35, 0.39, 0.042]);
  for (const s of [-1, 1]) {
    box(black, [s * 0.625, -0.194, 0], [0.097, 0.36, 1.0], 0.02);
    box(iron, [s * 0.51, -0.26, -0.1], [0.21, 0.23, 0.65], 0.044);
    disc(black, s * 0.516, -0.098, -0.212, 0.118, 0.185, 24);
    disc(alloy, s * 0.516, -0.004, -0.212, 0.086, 0.016, 24);
    disc(iron, s * 0.516, 0.011, -0.212, 0.036, 0.021);
    disc(gold, s * 0.516, 0.028, -0.212, 0.018, 0.024, 6);
    for (let j = 0; j < 3; j++) {
      const a = (j * 2 * Math.PI) / 3;
      disc(
        nickel,
        s * 0.516 + 0.06 * Math.cos(a),
        0.011,
        -0.212 + 0.06 * Math.sin(a),
        0.009,
        0.014,
        6,
      );
    }
    for (let i = 0; i < 8; i++)
      disc(alloy, s * 0.622, -0.012, -0.415 + i * 0.115, 0.006, 0.008, 6);
  }
  hose(
    alloy,
    [
      [-0.52, 0.012, -0.215],
      [-0.37, 0.018, -0.329],
      [0, 0.023, -0.356],
      [0.37, 0.018, -0.329],
      [0.52, 0.012, -0.215],
    ],
    0.017,
  );
  // Radiator fins and a framed, removable top channel.
  box(rubber, [0, -0.155, 0.426], [1.128, 0.285, 0.106], 0.014);
  for (let i = 0; i < 47; i++)
    box(iron, [-0.464 + i * 0.02, -0.008, 0.427], [0.009, 0.009, 0.085]);
  for (const s of [-1, 1])
    box(alloy, [0, -0.012, 0.424 + s * 0.052], [1.146, 0.025, 0.013]);
  disc(nickel, 0.49, 0.008, 0.428, 0.035, 0.02);
  disc(yellow, 0.49, 0.021, 0.428, 0.022, 0.008);

  // Each cover has its own fasteners, ribs, fuel rail and plug leads.
  const boxer = index === 0 || index === 3,
    v6 = index === 4,
    longitudinal = [1, 5, 7, 8, 11].includes(index);
  const count = index === 1 ? 5 : boxer ? 2 : v6 ? 3 : 4;
  function head(x, z, sideways, length, width, level) {
    const dx = sideways ? 1 : 0,
      dz = 1 - dx;
    const offset = (u, h, v) => [
      x + dx * u - dz * v,
      level + h,
      z + dz * u + dx * v,
    ];
    const shape = (l, h, w) => (sideways ? [l, h, w] : [w, h, l]);
    box(
      iron,
      offset(0, -0.16, 0),
      shape(length + 0.036, 0.28, width + 0.076),
      0.014,
    );
    box(
      nickel,
      offset(0, -0.046, 0),
      shape(length + 0.016, 0.065, width + 0.025),
      0.012,
    );
    box(paint, offset(0, -0.006, 0), shape(length, 0.066, width), 0.017);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++)
        box(
          alloy,
          offset(0, 0.028, s * (width * 0.5 - 0.025 - i * 0.013)),
          shape(length - 0.038, 0.007, 0.006),
        );
      for (let i = 0; i <= count; i++)
        disc(
          nickel,
          ...offset(
            (i / count - 0.5) * (length - 0.043),
            0.031,
            s * (width / 2 - 0.012),
          ),
          0.007,
          0.012,
          6,
        );
    }
    const rail = width * 0.5 + 0.047;
    pipe(
      gold,
      offset(-length * 0.46, -0.007, rail),
      offset(length * 0.46, -0.007, rail),
      0.012,
    );
    for (let i = 0; i < count; i++) {
      const u = ((i + 0.5) / count - 0.5) * length;
      const plug = offset(u, 0.025, -0.054);
      disc(black, ...plug, 0.018, 0.024);
      hose(
        index === 4 ? red : rubber,
        [
          plug,
          offset(u, 0.047, -0.077),
          offset(u + 0.033, 0.034, -width * 0.58),
          offset(u + 0.048, -0.107, -width * 0.78),
        ],
        0.006,
      );
      pipe(blue, offset(u, -0.04, rail), offset(u, -0.012, rail), 0.014);
    }
    badge(
      make,
      x,
      level + 0.029,
      z,
      length * 0.64,
      0.049,
      sideways ? 0 : Math.PI * 0.5,
    );
  }
  if (boxer) {
    for (const s of [-1, 1]) {
      head(s * 0.257, 0.04, false, 0.36, 0.19, -0.107);
      for (const z of [-0.046, 0.117])
        hose(
          paint,
          [
            [0.048 * s, -0.043, z],
            [s * 0.14, 0.009, z],
            [s * 0.25, -0.016, z],
            [s * 0.26, -0.095, z],
          ],
          0.039,
        );
    }
    box(paint, [0, -0.056, 0.035], [0.202, 0.146, 0.315], 0.027);
    box(alloy, [0, -0.033, -0.221], [0.53, 0.088, 0.156], 0.013);
    for (let i = 0; i < 30; i++)
      box(iron, [-0.236 + i * 0.016, 0.013, -0.221], [0.009, 0.013, 0.14]);
    badge(make, 0, 0.02, 0.031, 0.156, 0.036);
  } else if (v6) {
    for (const s of [-1, 1]) head(0, s * 0.175, true, 0.595, 0.173, -0.055);
    // Three twin-choke carburettors with rolled intake trumpets.
    for (let i = 0; i < 3; i++)
      for (const s of [-1, 1]) {
        const x = (i - 1) * 0.177 + s * 0.039;
        disc(alloy, x, -0.036, 0, 0.033, 0.146);
        disc(gold, x, 0.036, 0, 0.038, 0.016);
        disc(rubber, x, 0.046, 0, 0.03, 0.008);
      }
  } else {
    head(
      longitudinal ? -0.046 : 0,
      longitudinal ? 0 : -0.055,
      !longitudinal,
      longitudinal ? 0.571 : 0.662,
      0.289,
      -0.015,
    );
    for (let i = 0; i < count; i++) {
      const u = ((i + 0.5) / count - 0.5) * 0.505;
      hose(
        exhaust,
        longitudinal
          ? [
              [0.111, -0.133, u],
              [0.185, -0.068, u],
              [0.251, -0.083, u],
              [0.282, -0.156, 0.116],
            ]
          : [
              [u, -0.117, 0.102],
              [u, -0.056, 0.157],
              [u, -0.086, 0.223],
              [0.17, -0.145, 0.255],
            ],
        0.021,
      );
    }
    disc(
      black,
      longitudinal ? -0.068 : -0.269,
      0.022,
      longitudinal ? 0.217 : -0.047,
      0.031,
      0.027,
      16,
    );
    disc(
      yellow,
      longitudinal ? -0.068 : -0.269,
      0.039,
      longitudinal ? 0.217 : -0.047,
      0.014,
      0.006,
      8,
    );
  }
  if (index === 5 || index === 8) {
    box(alloy, [-0.348, -0.067, 0.05], [0.201, 0.196, 0.388], 0.034);
    for (let j = 0; j < 7; j++)
      box(iron, [-0.345, 0.031, 0.197 - j * 0.05], [0.167, 0.013, 0.014]);
    for (const [x, r] of [
      [-0.35, 0.056],
      [-0.062, 0.085],
    ]) {
      pipe(black, [x, -0.128, 0.251], [x, -0.128, 0.295], r);
      pipe(nickel, [x, -0.128, 0.296], [x, -0.128, 0.307], r * 0.58);
    }
    for (const s of [-1, 1])
      pipe(
        rubber,
        [-0.35, -0.128 + s * 0.055, 0.28],
        [-0.062, -0.128 + s * 0.082, 0.28],
        0.009,
      );
  }
  if (!v6 && index !== 5) {
    // Compressor housing, snorkel, polished charge pipe and silicone joints.
    const tx = 0.392;
    part(alloy, new T.TorusGeometry(0.079, 0.029, 12, 32), [tx, -0.067, 0.165]);
    pipe(iron, [tx, -0.067, 0.115], [tx, -0.067, 0.206], 0.057);
    pipe(rubber, [tx, -0.067, 0.202], [tx, -0.067, 0.218], 0.042);
    hose(
      nickel,
      [
        [tx, 0.013, 0.159],
        [0.442, 0.018, 0.201],
        [0.452, 0.003, 0.302],
        [0.241, -0.008, 0.33],
        [0.137, -0.043, 0.338],
      ],
      0.035,
    );
    for (const x of [0.21, 0.318]) {
      pipe(blue, [x - 0.032, -0.008, 0.328], [x + 0.032, -0.008, 0.328], 0.041);
      for (const s of [-1, 1])
        pipe(
          nickel,
          [x + 0.023 * s - 0.004, -0.008, 0.328],
          [x + 0.023 * s + 0.004, -0.008, 0.328],
          0.043,
        );
    }
  }
  // Ancillaries: expansion bottle, braided hoses, battery and terminals.
  box(ivory, [-0.488, -0.063, 0.207], [0.135, 0.147, 0.162], 0.024);
  disc(black, -0.493, 0.019, 0.212, 0.04, 0.031);
  disc(yellow, -0.493, 0.038, 0.212, 0.023, 0.009);
  hose(
    rubber,
    [
      [-0.483, -0.02, 0.21],
      [-0.486, -0.015, 0.306],
      [-0.372, -0.023, 0.376],
      [-0.325, -0.086, 0.4],
    ],
    0.015,
  );
  box(black, [0.477, -0.09, -0.025], [0.181, 0.153, 0.144], 0.009);
  box(rubber, [0.477, -0.016, -0.025], [0.186, 0.026, 0.153], 0.005);
  for (const s of [-1, 1]) {
    const m = s > 0 ? red : rubber;
    box(m, [0.475 + s * 0.059, 0.002, -0.053], [0.035, 0.035, 0.041], 0.005);
    hose(
      m,
      [
        [0.475 + s * 0.059, 0.004, -0.053],
        [0.47 + s * 0.079, 0.021, -0.085],
        [0.419 + s * 0.085, 0.017, -0.108],
        [0.35 + s * 0.054, -0.153, -0.233],
      ],
      0.007,
    );
  }
  hose(
    rubber,
    [
      [-0.576, -0.093, -0.353],
      [-0.423, -0.049, -0.341],
      [-0.381, -0.045, 0.136],
      [-0.304, -0.096, 0.295],
      [-0.096, -0.13, 0.37],
    ],
    0.022,
  );
  for (let i = 0; i < 4; i++)
    hose(
      i === 0 ? red : black,
      [
        [0.565, -0.135, 0.31],
        [0.576, -0.05 + i * 0.012, 0.141],
        [0.59, -0.079 + i * 0.011, -0.32],
        [0.351, -0.049 + i * 0.011, -0.414],
        [-0.28, -0.056 + i * 0.011, -0.421],
      ],
      0.005,
    );
  for (const [material, geos] of batches) {
    const geometry = mergeGeometries(geos);
    bay.add(new T.Mesh(geometry, material));
    for (const g of geos) g.dispose();
  }
  return bay;
}
