import * as T from "three";
export const stages = [
  [
    "Finland",
    "Ouninpohja",
    "Gravel",
    3.24,
    0.82,
    0xe9c69e,
    0x899450,
    0x254d3f,
    0xffdeb0,
    0x74add1,
  ],
  [
    "Monaco",
    "Col de Turini",
    "Tarmac",
    3.82,
    1,
    0x777983,
    0x888c57,
    0x2d594f,
    0xffd3aa,
    0x86b9dc,
  ],
  [
    "Sweden",
    "Värmland",
    "Snow",
    2.96,
    0.6,
    0xc0cede,
    0xf5f8ff,
    0x405e6d,
    0xe2edff,
    0x729bd0,
  ],
  [
    "Kenya",
    "Lake Naivasha",
    "Gravel",
    4.15,
    0.76,
    0xd58450,
    0xcca34b,
    0x817631,
    0xffcd93,
    0x80b6c1,
  ],
];
export function makeStage(n) {
  const scene = new T.Scene(),
    [, , , km, , road, grass, leaf, haze, sky] = stages[n];
  let seed = 987 + n;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const { sin, cos, abs } = Math,
    len = km * 1000;
  const x = (d) => {
    let u = d / (1 - n * 0.029);
    return (
      (n === 1 ? 1.32 : 1) *
      (23 * sin(u / 53 + n) +
        11 * sin(u / 28) +
        35 * sin(u / 94 - n) +
        5 * sin(u / 15 + n)) *
      (1 - Math.exp(-((d / 63) ** 2)))
    );
  };
  const y = (d) =>
    (n === 1 ? 1.6 : 1) *
    (4 * sin(d / 59) + 2 * sin(d / 31 + n) + 9 * sin(d / 147)) *
    (1 - Math.exp(-((d / 45) ** 2)));
  const yaw = (d) => -Math.atan(x(d + 0.5) - x(d - 0.5));
  const width = (d) => 4.35 / Math.cos(yaw(d));
  scene.fog = new T.FogExp2(haze, 0.007);
  scene.add(new T.HemisphereLight(0xfffaff, 0xd2c6c2, 1.64));
  const sun = new T.DirectionalLight(0xffefd2, 2.25);
  sun.position.set(-6, 8, -3);
  scene.add(sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -24,
    right: 24,
    top: 24,
    bottom: -24,
    near: 0.1,
    far: 90,
  });
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.023;
  const dome = new T.Mesh(
    new T.SphereGeometry(680, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        low: { value: new T.Color(haze) },
        high: { value: new T.Color(sky) },
      },
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 v; uniform vec3 low,high;void main(){vec3 p=normalize(v);float a=distance(p,normalize(vec3(.64,.168,.77)));vec3 col=mix(low,high,smoothstep(.01,.46,p.y));col+=vec3(1.,.68,.37)*(.23/(a+.13)+2.*(1.-smoothstep(.056,.059,a)));gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(dome);
  function batch() {
    let pos = [],
      colors = [];
    function tri(a, b, c, col, k = 1) {
      pos.push(...a, ...b, ...c);
      let v = new T.Color(col).multiplyScalar(k);
      for (let i = 0; i < 3; i++) colors.push(v.r, v.g, v.b);
    }
    function quad(a, b, c, d, col, k) {
      tri(a, b, c, col, k);
      tri(a, c, d, col, k);
    }
    function finish(
      mat = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }),
    ) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      let m = new T.Mesh(g, mat);
      scene.add(m);
      return m;
    }
    return { tri, quad, finish };
  }
  const mountain = batch();
  for (let j = 0; j < 3; j++) {
    let last;
    for (let i = 0; i <= 180; i++) {
      let t = (i * Math.PI) / 90,
        r = 230 + j * 68,
        h = 10 + j * 10 + 10 * sin(t * 9 + j) + 9 * sin(t * 17) + rand() * 12;
      let p = [r * sin(t), h, r * cos(t)],
        q = [r * sin(t), -50, r * cos(t)];
      if (last)
        mountain.quad(
          last[0],
          last[1],
          q,
          p,
          [0x728785, 0x9ca5a0, 0xcac0b1][j],
          0.95 + rand() * 0.1,
        );
      last = [p, q];
    }
  }
  const mountains = mountain.finish(
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      fog: false,
    }),
  );
  const tex = document.createElement("canvas");
  tex.width = tex.height = 512;
  const ctx = tex.getContext("2d"),
    data = ctx.createImageData(512, 512);
  for (let i = 0; i < data.data.length; i += 4) {
    let v = 170 + rand() * 83;
    data.data.set([v, v, v, 255], i);
  }
  ctx.putImageData(data, 0, 0);
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = rand() < 0.5 ? "#342e2a35" : "#ffffff65";
    ctx.fillRect(rand() * 512, rand() * 512, rand() * 4, rand() * 3);
  }
  const map = new T.CanvasTexture(tex);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 8;
  for (let from = -320; from < len + 260; from += 80) {
    const b = batch(),
      ground = batch();
    const at = (d, u, h = 0) => [x(d) + u, y(d) + h, -d];
    function cone(X, Y, Z, r, h, c, k) {
      let last;
      for (let j = 0; j <= 6; j++) {
        const p = [X + r * cos(j * 1.0472), Y, Z + r * sin(j * 1.0472)];
        if (last)
          b.tri(
            last,
            p,
            [X, Y + h, Z],
            c,
            k * (0.69 + 0.29 * cos(j) + rand() * 0.14),
          );
        last = p;
      }
    }
    if (n !== 3 && from === -80) {
      for (let j = 0; j < 90; j++) {
        const X = 18 + rand() * 55,
          Z = 23 + rand() * 29,
          H = 2 + rand() * 6,
          Y = 0.9 + X * 0.057;
        cone(X, Y - 3, Z, 0.35, H, 0x423626, 1);
        for (let i = 0; i < 3; i++)
          cone(
            X,
            Y + H * (0.15 + i * 0.19),
            Z,
            H * (0.2 - i * 0.032),
            H * 0.49,
            n === 2 ? 0xe2e9ea : leaf,
            0.7 + i * 0.15,
          );
      }
    }
    let prev;
    for (let d = from; d <= from + 80; d += 2) {
      let w = width(d),
        row = [
          -180,
          -55,
          -16,
          -w - 2,
          -w - 0.4 - rand() * 0.35,
          -w,
          -w * 0.7,
          -w * 0.42,
          0,
          w * 0.42,
          w * 0.7,
          w,
          w + 0.4 + rand() * 0.35,
          w + 2,
          16,
          55,
          180,
        ].map((u, i) =>
          at(
            d,
            u,
            [8, 5, 1.2, 0.03, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.03, 1.2, 5, 8][i] *
              (0.6 + rand() * 0.7),
          ),
        );
      if (prev)
        for (let i = 0; i < 16; i++) {
          let k = [
            0.69, 0.75, 0.9, 1, 0.75, 0.95, 0.81, 0.94, 0.94, 0.81, 0.95, 0.75,
            1, 0.9, 0.75, 0.69,
          ][i];
          ground.quad(
            prev[i],
            prev[i + 1],
            row[i + 1],
            row[i],
            i >= 4 && i < 12 ? road : grass,
            k * (0.97 + 0.05 * rand()),
          );
        }
      prev = row;
      if (d === from + 80) break;
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          let u = w + 3 + rand() ** 1.7 * 43;
          let X = x(d) + s * u,
            Y = y(d) - 0.55 + Math.max(0, u - 12) * 0.09,
            Z = -d + rand() * 2,
            H = 4 + rand() * 10,
            K = 0.67 + rand() * 0.62;
          if (n === 3 && rand() < 0.83) continue;
          if (abs(d) < 12 && u < 12) continue;
          if (
            d < 5 &&
            d > -120 &&
            X > 0 &&
            X < (-d + 12) * 2 &&
            X > (-d - 8) * 0.16
          ) {
            if (d > -15 || i > 2) continue;
            H *= 0.58;
          }
          cone(X, Y, Z, 0.36, H, 0x584333, 1);
          if (n === 3) cone(X, Y + H * 0.47, Z, 4, 2, leaf, K);
          else
            for (let j = 0; j < 3; j++)
              cone(
                X,
                Y + H * (0.16 + j * 0.196),
                Z,
                H * (0.195 - j * 0.034),
                H * 0.475,
                n === 2 && j === 2 ? 0xe1efff : leaf,
                K + j * 0.15,
              );
        }
        for (let i = 0; i < 12; i++) {
          let u = s * (w + 0.7 + rand() * 5),
            p = at(d + rand() * 2, u),
            h = 0.12 + rand() * 0.55;
          b.tri(
            p,
            [p[0] + 0.16, p[1], p[2]],
            [p[0] + 0.15, p[1] + h, p[2] + 0.1],
            grass,
            0.46 + rand() * 0.96,
          );
        }
        if (d % 16 === 0) {
          let u = s * (w + 0.66);
          for (let j = 0; j < 2; j++)
            b.quad(
              at(d, u - 0.07, j * 0.66),
              at(d, u + 0.07, j * 0.66),
              at(d, u + 0.07, 0.66 + j * 0.17),
              at(d, u - 0.07, 0.66 + j * 0.17),
              j ? 0xe84423 : 0xeeeeea,
            );
        }
        if (((d % 110) + 110) % 110 < 42) {
          let u = s * (w + 1.6),
            v = s * (width(d + 2) + 1.6);
          b.quad(
            at(d, u, 0.69),
            at(d, u, 0.82),
            at(d + 2, v, 0.82),
            at(d + 2, v, 0.69),
            d % 4 ? 0xffffff : 0xff462a,
          );
          if (d % 4 === 0)
            b.quad(
              at(d, u),
              at(d, u + 0.09),
              at(d, u + 0.09, 1),
              at(d, u, 1),
              0x554331,
            );
        }
      }
    }
    let m = ground.finish(
      new T.MeshLambertMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        map,
      }),
    );
    let p = m.geometry.attributes.position,
      uv = [];
    for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / 7, p.getZ(i) / 7);
    m.geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    m.receiveShadow = true;
    b.finish().castShadow = true;
  }
  const finish = batch();
  for (const s of [-1, 1])
    finish.quad(
      [x(len) + s * 6, y(len), -len],
      [x(len) + s * 6 + 0.22, y(len), -len],
      [x(len) + s * 6 + 0.22, y(len) + 5, -len],
      [x(len) + s * 6, y(len) + 5, -len],
      0x191925,
    );
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 2; j++) {
      let a = x(len) - 6 + i * 0.5,
        h = y(len) + 4 + j * 0.5;
      finish.quad(
        [a, h, -len],
        [a + 0.5, h, -len],
        [a + 0.5, h + 0.5, -len],
        [a, h + 0.5, -len],
        (i + j) % 2 ? 0xffffff : 0x181818,
      );
    }
  finish.finish();
  return { scene, x, y, yaw, len, dome, mountains, sun };
}
