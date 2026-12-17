import { addLivery } from "./livery";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export const cars = [
  ["Subaru Impreza WRC", "1997", 300, 1230, 0x1052f4, 0xffdb14],
  ["Audi Sport quattro S1", "1985", 476, 1090, 0xf5f2e7, 0xfabb12],
  ["Mitsubishi Lancer Evo VI", "1999", 310, 1260, 0xd71621, 0xffffff],
  ["Subaru Impreza WRX STI", "2004", 320, 1230, 0x075dd9, 0xffdb14],
];
export function buildCar(index) {
  const [, , , , paint, accent] = cars[index],
    audi = index === 1,
    evo = index === 2,
    bug = index === 3;
  const root = new T.Group(),
    parts = [],
    wheels = [],
    glass = 0x1b344c,
    black = 0x13181f,
    white = 0xfaf9ee;
  function part(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed();
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    const rgb = new T.Color(c),
      arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) rgb.toArray(arr, i);
    g.setAttribute("color", new T.BufferAttribute(arr, 3));
    g.deleteAttribute("uv");
    parts.push(g);
  }
  const box = (c, x, y, z, w, h, d, ...rot) =>
    part(new T.BoxGeometry(w, h, d), c, x, y, z, ...rot);
  const cyl = (c, x, y, z, r, d, rx = 0, rz = 0) =>
    part(new T.CylinderGeometry(r, r, d, 24), c, x, y, z, rx, 0, rz);
  const round = (c, x, y, z, w, h, d, r, ...rot) =>
    part(new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z, ...rot);
  function bar(c, a, b, r) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b),
      dir = to.clone().sub(from);
    const geo = new T.CylinderGeometry(r, r, dir.length(), 7);
    geo.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        dir.normalize(),
      ),
    );
    part(geo, c, ...from.lerp(to, 0.5).toArray());
  }
  function face(c, ...points) {
    let g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [
          points[0],
          points[1],
          points[2],
          points[2],
          points[3],
          points[0],
        ].flat(),
        3,
      ),
    );
    g.computeVertexNormals();
    part(g, c);
  }
  function shell(c, rings) {
    let last;
    for (const [z, w, b, h, t] of rings) {
      let p = [
        [-w + 0.07, b, z],
        [-w, b + 0.12, z],
        [-w, h - 0.09, z],
        [-t, h, z],
        [t, h, z],
        [w, h - 0.09, z],
        [w, b + 0.12, z],
        [w - 0.07, b, z],
      ];
      if (last)
        for (let i = 0; i < 8; i++) {
          let j = (i + 1) % 8;
          face(c, last[i], p[i], p[j], last[j]);
        }
      else face(c, p[1], p[6], p[4], p[3]);
      last = p;
    }
    face(c, last[1], last[3], last[4], last[6]);
  }
  shell(paint, [
    [-2.15, 0.85, 0.18, 0.77, 0.71],
    [-1.95, 0.94, 0.16, 0.86, 0.78],
    [-1.28, 0.97, 0.18, 0.93, 0.8],
    [-0.73, 0.92, 0.19, 0.98, 0.79],
    [1.22, 0.93, 0.18, 1.02, 0.8],
    [1.94, 0.91, 0.2, 0.96, 0.8],
    [2.12, 0.84, 0.22, 0.91, 0.75],
  ]);
  const back = audi ? 1.88 : 1.48;
  shell(glass, [
    [-0.86, 0.836, 0.88, 0.98, 0.77],
    [-0.19, 0.755, 0.92, 1.454, 0.675],
    [0.75, 0.744, 0.93, 1.45, 0.68],
    [back, 0.816, 0.93, 1.009, 0.75],
  ]);
  shell(paint, [
    [-0.23, 0.73, 1.41, 1.465, 0.64],
    [0.1, 0.74, 1.42, 1.501, 0.66],
    [0.78, 0.73, 1.41, 1.47, 0.65],
  ]);
  round(paint, 0, 1.505, 0.049, 0.43, 0.09, 0.31, 0.026);
  box(black, 0, 1.51, -0.1, 0.35, 0.052, 0.01);
  box(black, 0.14, 1.74, 0.56, 0.012, 0.56, 0.012, 0.26);
  box(black, 0, 0.33, -2.14, 1.78, 0.33, 0.09);
  box(paint, 0, 0.176, -2.16, 1.83, 0.083, 0.15);
  box(black, 0, 0.123, -2.17, 1.87, 0.035, 0.18);
  box(paint, 0, 0.517, -2.16, 1.8, 0.1, 0.115);
  box(black, 0, 0.675, -2.16, 0.78, 0.207, 0.04);
  for (let i = 0; i < 6; i++)
    box(0x46525b, 0, 0.235 + i * 0.04, -2.194, 0.8, 0.013, 0.01);
  if (!audi) {
    round(paint, 0, 0.95, -1.34, 0.6, 0.105, 0.48, 0.036, 0.126);
    box(black, 0, 0.936, -1.587, 0.51, 0.066, 0.015);
  }
  for (const s of [-1, 1]) {
    box(paint, s * 0.795, 1.188, -0.52, 0.055, 0.06, 0.87, -0.63);
    box(black, s * 0.795, 1.202, 0.32, 0.073, 0.51, 0.075, 0, 0, s * 0.164);
    face(
      paint,
      [s * 0.75, 1.45, 0.64],
      [s * 0.75, 1.45, 0.795],
      [s * 0.85, 0.95, back + 0.04],
      [s * 0.84, 0.95, 1.02],
    );
    round(paint, s * 0.986, 1.05, -0.56, 0.25, 0.125, 0.16, 0.045);
    bar(black, [s * 0.83, 0.964, -0.55], [s * 0.971, 1.04, -0.56], 0.03);
    round(0x9caebd, s * 1.003, 1.05, -0.471, 0.165, 0.066, 0.012, 0.005);
    // Window seals, panel gaps and bonnet pins.
    bar(black, [s * 0.85, 0.956, -0.84], [s * 0.85, 0.968, 1.21], 0.015);
    bar(black, [s * 0.75, 1.399, -0.19], [s * 0.748, 1.397, 0.734], 0.018);
    bar(black, [s * 0.935, 0.29, -0.797], [s * 0.935, 0.861, -0.746], 0.006);
    bar(black, [s * 0.941, 0.29, 0.298], [s * 0.941, 0.892, 0.298], 0.004);
    bar(black, [s * 0.936, 0.296, -0.797], [s * 0.94, 0.296, 0.298], 0.006);
    bar(black, [s * 0.72, 0.866, -1.944], [s * 0.736, 0.979, -0.842], 0.006);
    cyl(0xc3cbd3, s * 0.65, 0.886, -1.831, 0.038, 0.012);
    bar(black, [s * 0.672, 0.896, -1.844], [s * 0.628, 0.896, -1.818], 0.007);
    bar(
      black,
      [s * 0.31, 1.023, -0.823],
      [s * 0.31 + 0.29, 1.073, -0.751],
      0.009,
    );
    bar(
      black,
      [s * 0.31 - 0.24, 1.07, -0.75],
      [s * 0.31 + 0.37, 1.08, -0.739],
      0.012,
    );
    for (let i = 0; i < 5; i++)
      box(0x414953, s * 0.214, 0.607 + 0.034 * i, -2.185, 0.334, 0.009, 0.006);
    part(
      new T.TorusGeometry(0.117, 0.009, 6, 32),
      0xafb6bf,
      s * 0.65,
      0.35,
      -2.224,
    );

    box(black, s * 1.003, 1.05, -0.48, 0.19, 0.078, 0.01);
    box(black, s * 0.931, 0.87, 0.16, 0.018, 0.035, 0.18);
    box(paint, s * 0.937, 0.211, 0, 0.095, 0.134, 1.97);
    box(accent, s * 0.989, 0.228, 0, 0.01, 0.036, 1.91);
    box(paint, s * 0.475, 0.347, -2.18, 0.084, 0.3, 0.085);
    box(paint, s * 0.84, 0.347, -2.162, 0.094, 0.3, 0.09);
    box(black, s * 0.619, 0.674, -2.165, 0.474, 0.198, 0.064);
    if (bug) {
      for (let j of [0.52, 0.716])
        cyl(white, s * j, 0.695, -2.2, 0.102, 0.04, Math.PI / 2);
    } else {
      box(0xe4eff4, s * 0.604, 0.685, -2.202, 0.394, 0.139, 0.014);
      for (let j = 0; j < 7; j++)
        box(
          0xb7c9d8,
          s * (0.441 + j * 0.052),
          0.685,
          -2.212,
          0.015,
          0.122,
          0.01,
        );
    }
    box(0xff9726, s * 0.838, 0.664, -2.193, 0.064, 0.125, 0.02);
    cyl(0x333743, s * 0.65, 0.35, -2.2, 0.137, 0.036, Math.PI / 2);
    cyl(
      audi ? white : 0xffe399,
      s * 0.65,
      0.35,
      -2.223,
      0.108,
      0.015,
      Math.PI / 2,
    );
    box(black, s * 0.49, 0.884, -1.56, 0.26, 0.02, 0.28, 0.105);
    for (let i = 0; i < 3; i++)
      box(
        paint,
        s * 0.49,
        0.887 + i * 0.01,
        -1.65 + i * 0.085,
        0.264,
        0.017,
        0.024,
        0.1,
      );
    box(0x9b101c, s * 0.595, 0.755, 2.127, 0.5, 0.21, 0.044);
    box(0xff4127, s * 0.595, 0.786, 2.154, 0.44, 0.066, 0.015);
    box(white, s * 0.45, 0.686, 2.153, 0.14, 0.044, 0.014);
    box(paint, s * 0.735, 1.094, 1.894, 0.07, 0.38, 0.35, 0.24);
    box(paint, s * 0.85, 1.24, 1.894, 0.04, 0.16, 0.44);
    for (let i = 0; i < 3; i++) {
      const dz = 0.145 * i;
      face(
        audi ? [0xffbf12, 0xff5921, 0xc80c12][i] : accent,
        [s * 0.949, 0.659, 0.055 + dz],
        [s * 0.949, 0.659, 0.146 + dz],
        [s * 0.949, 0.895, 0.524 + dz],
        [s * 0.949, 0.895, 0.416 + dz],
      );
    }
    for (const z of [-1.34, 1.37]) {
      // Continuous flared wheel lip tapering back into the stamped panel.
      const section = (t, r, x) => [
        s * x,
        0.363 + Math.sin(t) * r,
        z + Math.cos(t) * r,
      ];
      for (let j = 0; j < 24; j++) {
        const a = (j * Math.PI) / 24,
          b = ((j + 1) * Math.PI) / 24;
        for (const [color, r1, x1, r2, x2] of [
          [black, 0.352, 1.012, 0.398, 1.021],
          [paint, 0.398, 1.021, 0.426, 1.025],
          [paint, 0.426, 1.025, 0.506, 0.923],
        ])
          face(
            color,
            section(a, r1, x1),
            section(b, r1, x1),
            section(b, r2, x2),
            section(a, r2, x2),
          );
      }
      box(black, s * 0.922, 0.226, z + 0.394, 0.2, 0.33, 0.048);
      box(accent, s * 0.922, 0.099, z + 0.421, 0.195, 0.024, 0.009);
      const wheel = new T.Group(),
        start = parts.length;
      const gold = audi || evo ? white : 0xf8b738;
      const ring = (color, r, t, offset) =>
        part(
          new T.TorusGeometry(r, t, 8, 48),
          color,
          s * offset,
          0,
          0,
          0,
          Math.PI / 2,
        );
      const disk = (color, r, d, offset) =>
        cyl(color, s * offset, 0, 0, r, d, 0, Math.PI / 2);
      // Shoulder, sidewall beads, ventilated rotor, rim lip, spokes and lug nuts.
      disk(0x13151b, 0.362, 0.215, 0);
      ring(0x191b21, 0.317, 0.046, 0.103);
      ring(0x292a30, 0.302, 0.003, 0.149);
      ring(0x25272e, 0.332, 0.003, 0.147);
      disk(0x101216, 0.295, 0.042, 0.124);
      disk(0x53535a, 0.187, 0.014, 0.147);
      ring(0x898b92, 0.158, 0.005, 0.154);
      ring(gold, 0.233, 0.014, 0.159);
      ring(gold, 0.211, 0.008, 0.156);
      disk(gold, 0.074, 0.047, 0.161);
      disk(black, 0.031, 0.01, 0.188);
      const spokes = audi ? 16 : evo ? 6 : bug ? 12 : 10;
      for (let i = 0; i < spokes; i++) {
        const t = (i * Math.PI * 2) / spokes;
        box(
          gold,
          s * 0.166,
          0.142 * Math.cos(t),
          0.142 * Math.sin(t),
          0.026,
          0.166,
          evo ? 0.047 : 0.023,
          t,
        );
      }
      for (let i = 0; i < 5; i++) {
        const t = i * Math.PI * 0.4;
        cyl(
          0x555761,
          s * 0.188,
          0.053 * Math.cos(t),
          0.053 * Math.sin(t),
          0.011,
          0.016,
          0,
          Math.PI / 2,
        );
      }
      for (let i = 0; i < 40; i++) {
        const t = (i * Math.PI) / 20;
        box(
          0x212329,
          s * 0.065,
          0.358 * Math.cos(t),
          0.358 * Math.sin(t),
          0.097,
          0.009,
          0.023,
          t,
        );
      }
      const mesh = new T.Mesh(
        mergeGeometries(parts.splice(start)),
        new T.MeshStandardMaterial({
          vertexColors: true,
          metalness: 0.27,
          roughness: 0.43,
        }),
      );
      mesh.castShadow = true;
      wheel.add(mesh);
      wheel.position.set(0.901 * s, 0.363, z);
      root.add(wheel);
      wheels.push(wheel);
    }
  }
  box(paint, 0, 1.262, 1.89, 1.72, 0.079, 0.35, -0.1);
  box(black, 0, 0.4, 2.129, 1.71, 0.19, 0.042);
  box(0xffc33a, 0, 0.637, 2.158, 0.44, 0.117, 0.015);
  cyl(black, -0.615, 0.21, 2.18, 0.08, 0.23, Math.PI / 2);
  box(accent, 0, 0.678, -2.195, 0.145, 0.051, 0.02);
  if (audi) {
    box(white, 0, 1.38, 1.92, 1.88, 0.074, 0.54);
    box(black, 0, 0.12, -2.24, 2.02, 0.066, 0.44);
  }
  if (evo) {
    for (const s of [-1, 1]) {
      box(black, s * 0.947, 0.87, 0.94, 0.02, 0.034, 0.15);

      box(black, s * 0.59, 0.378, -2.253, 0.435, 0.265, 0.022);
      cyl(0xdcdfe6, s * 0.59, 0.378, -2.276, 0.116, 0.032, Math.PI / 2);
    }
    box(black, 0, 0.687, -2.206, 0.68, 0.193, 0.026);
    box(paint, 0, 0.703, -2.226, 0.075, 0.195, 0.02);
  }
  if (audi) {
    for (const s of [-1, 1]) {
      box(black, s * 0.978, 0.584, -1.34, 0.107, 0.4, 0.78);
      box(white, s * 0.98, 0.792, -1.34, 0.16, 0.149, 0.95);
      box(white, s * 0.983, 0.78, 1.36, 0.16, 0.165, 0.98);
      box(accent, s * 0.922, 0.285, 0.06, 0.17, 0.137, 1.81);
      for (let j = 0; j < 2; j++) {
        cyl(
          black,
          s * (0.155 + 0.304 * j),
          0.724,
          -2.267,
          0.154,
          0.156,
          Math.PI / 2,
        );
        cyl(
          0xfffbe1,
          s * (0.155 + 0.304 * j),
          0.724,
          -2.35,
          0.134,
          0.02,
          Math.PI / 2,
        );
      }
    }
  }
  addLivery(root, index);
  const brakes = new T.Group();
  const red = new T.MeshStandardMaterial({
    color: 0xb30916,
    emissive: 0xff1504,
  });
  for (const s of [-1, 1]) {
    const light = new T.Mesh(
      new RoundedBoxGeometry(0.415, 0.057, 0.018, 1, 0.007),
      red,
    );
    light.position.set(s * 0.594, 0.791, 2.164);
    brakes.add(light);
    box(0xff9827, s * 0.751, 0.689, 2.16, 0.116, 0.048, 0.014);
    for (let i = 0; i < 4; i++)
      box(0x7d1719, s * (0.42 + 0.099 * i), 0.735, 2.167, 0.007, 0.046, 0.009);
    box(black, s * 0.722, 0.286, 2.123, 0.266, 0.084, 0.026);
    box(black, s * 0.843, 1.25, 1.895, 0.019, 0.02, 0.4);
    if (bug)
      for (let k = 0; k < 2; k++)
        box(
          paint,
          s * (0.22 + 0.26 * k),
          1.105,
          1.895,
          0.028,
          0.298,
          0.25,
          0.13,
        );
  }
  // Trunk catches, rear bumper trim, tow loop and window demister.
  for (const s of [-1, 1]) {
    box(black, s * 0.317, 0.695, 2.13, 0.027, 0.09, 0.014);
    cyl(0xcfd4d9, s * 0.317, 0.711, 2.144, 0.012, 0.014, Math.PI / 2);
    box(paint, s * 0.545, 0.409, 2.155, 0.554, 0.076, 0.026);
    for (let i = 0; i < 3; i++)
      box(0x252730, s * (0.432 + 0.116 * i), 0.411, 2.172, 0.067, 0.039, 0.01);
    box(0xe32619, s * 0.726, 0.548, 2.134, 0.129, 0.025, 0.014);
  }
  for (let i = 1; i < 8; i++) {
    const u = i / 9;
    box(
      0x3e4c57,
      0,
      1.45 - 0.441 * u,
      0.756 + (back - 0.75) * u,
      1.29,
      0.004,
      0.003,
    );
  }
  box(black, 0, 1.293, 1.939, 1.632, 0.018, 0.105);
  box(0xff3527, 0, 1.239, 2.073, 0.414, 0.022, 0.01);
  box(0x282d33, 0, 0.39, 2.166, 0.484, 0.125, 0.02);
  part(new T.TorusGeometry(0.045, 0.012, 6, 20), 0xe9271c, 0.529, 0.287, 2.18);
  root.add(brakes);
  root.userData.brakeLight = red;
  part(new T.TorusGeometry(0.074, 0.009, 8, 32), 0xb9c2c6, -0.615, 0.21, 2.294);
  part(new T.TorusGeometry(0.041, 0.01, 6, 20), 0xe9271c, 0.369, 0.21, -2.262);
  for (let i = 0; i < 5; i++)
    box(black, (i - 2) * 0.201, 0.212, 2.122, 0.023, 0.103, 0.188);
  const body = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.48,
      metalness: 0.18,
    }),
  );
  root.add(body);
  body.castShadow = true;
  body.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
   vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
   outgoingLight+=vec3(.6,.79,1.)*edge*.29*smoothstep(-.25,.45,reflected.y);
   if(distance(diffuseColor.rgb,vec3(.01096,.03434,.07227))<.003){
     vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
     outgoingLight=mix(vec3(.006,.016,.026),vec3(.08,.15,.23),smoothstep(.45,1.2,r.y));
     outgoingLight+=.024*smoothstep(.805,.82,r.y+r.x*.65);
   }
   #include <opaque_fragment>`,
    );
  };
  if (audi) root.scale.set(1.05, 0.97, 0.916);
  if (evo) root.scale.set(1, 1.035, 1.047);
  root.userData.wheels = wheels;
  return root;
}
