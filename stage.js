import { createObstacles } from "./impacts.js";
import {
  switchbackRoute,
  stageFeatures,
  spectators,
  crowdSite,
  mountainRoad,
} from "./landmarks.js";
import { makeTerrain } from "./terrain.js";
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
  const baseX = (d) => {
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
  const x = n === 1 ? switchbackRoute(baseX) : baseX;
  const features = stageFeatures(n, len);
  const obstacles = createObstacles();
  const y = (d) =>
    (n === 1 ? 1.6 : 1) *
    (4 * sin(d / 59) + 2 * sin(d / 31 + n) + 9 * sin(d / 147)) *
    (1 - Math.exp(-((d / 45) ** 2)));
  const yaw = (d) => -Math.atan(x(d + 0.5) - x(d - 0.5));
  const width = (d) => 4.35 / Math.cos(yaw(d));
  const terrain = makeTerrain(n, { x, y, yaw, len }, rand);
  const { ground } = terrain;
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
        solar: { value: 1 },
        low: { value: new T.Color(haze) },
        high: { value: new T.Color(sky) },
      },
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 v; uniform vec3 low,high; uniform float solar;void main(){vec3 p=normalize(v);float a=distance(p,normalize(vec3(.64,.168,.77)));vec3 col=mix(low,high,smoothstep(.01,.46,p.y));col+=solar*vec3(1.,.68,.37)*(.23/(a+.13)+2.*(1.-smoothstep(.056,.059,a)));gl_FragColor=vec4(col,1.);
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
  const chunks = [];
  // A row extends 180 m on each side so its bounding sphere is a poor
  // visibility test. Drop chunks whose nearest edge has faded into the fog.
  scene.onBeforeRender = (_renderer, _scene, camera) => {
    const range = Math.max(100, 2.45 / scene.fog.density);
    for (const chunk of chunks) {
      const shown = Math.abs(chunk.center + camera.position.z) < range + 48;
      chunk.road.visible = chunk.props.visible = shown;
    }
  };
  for (let from = -320; from < len + 260; from += 80) {
    const b = batch(),
      surface = batch();
    const at = (d, u, h = 0) => [x(d) + u, ground(d, x(d) + u) + h, -d];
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
    const cabinSite =
      from >= 0 && from % 400 === 0 && (n === 0 || n === 2) ? from + 42 : null;
    if (cabinSite !== null) {
      let center = x(cabinSite) - width(cabinSite) - 10;
      for (let d = cabinSite - 3; d <= cabinSite + 3; d++) {
        center = Math.min(center, x(d) - width(d) * 1.7 - 3.5);
      }
      const base = ground(cabinSite, center);
      const point = (u, h, z) => [center + u, base + h, -cabinSite + z];
      const roof = n === 2 ? 0xf9fcff : 0x44332f;
      for (const s of [-1, 1]) {
        b.quad(
          point(-3, -4, s * 2.5),
          point(3, -4, s * 2.5),
          point(3, 3, s * 2.5),
          point(-3, 3, s * 2.5),
          0x973b2e,
        );
        b.tri(
          point(-3, 3, s * 2.5),
          point(3, 3, s * 2.5),
          point(0, 4.7, s * 2.5),
          0x973b2e,
        );
        b.quad(
          point(s * 3, -4, -2.5),
          point(s * 3, -4, 2.5),
          point(s * 3, 3, 2.5),
          point(s * 3, 3, -2.5),
          0x7f3529,
        );
        b.quad(
          point(0, 4.75, -2.9),
          point(0, 4.75, 2.9),
          point(s * 3.5, 2.8, 2.9),
          point(s * 3.5, 2.8, -2.9),
          roof,
          s > 0 ? 0.89 : 1,
        );
        for (const [size, color] of [
          [0.72, 0xf6e9d5],
          [0.55, 0x405463],
        ]) {
          const front = s * (2.6 - size * 0.1),
            side = s * (3.1 - size * 0.1);
          b.quad(
            point(-size, 1.7 - size, front),
            point(size, 1.7 - size, front),
            point(size, 1.7 + size, front),
            point(-size, 1.7 + size, front),
            color,
          );
          b.quad(
            point(side, 1.7 - size, -size),
            point(side, 1.7 - size, size),
            point(side, 1.7 + size, size),
            point(side, 1.7 + size, -size),
            color,
          );
        }
      }
    }
    terrain.draw(surface, from, road, grass);
    for (let d = from; d < from + 80; d += 2) {
      const w = width(d);
      const point = (z, u, height) => at(z, (u * width(z)) / 4.35, height);
      const tunnel = features.inTunnel(d + 1);
      const crowd = crowdSite(d, len) && !tunnel && !features.inWater(d + 1);
      const crowdSide = n === 1 ? 1 : -1;
      if (crowd) spectators(b, d, crowdSide, point, n, obstacles);
      const wall =
        n === 1 &&
        (tunnel ||
          (!crowd &&
            d > 18 &&
            (d % 200 < 100 || Math.abs(yaw(d + 3) - yaw(d - 3)) > 0.12)));
      if (wall) mountainRoad(b, d, point, obstacles, tunnel);
      if (tunnel || features.inWater(d + 1)) continue;
      for (const s of [-1, 1]) {
        // Packed snow banks and individual verge stones share the same facets.
        const snow = n === 2;
        const radius = snow ? 1.12 : 0.08 + rand() ** 3 * 0.58;
        const lane = s * (5.1 + radius + rand() * (snow ? 0.35 : 1.3));
        const color = [0x948578, 0x81796f, 0xf4fbff, 0xa05e3f][n];

        if (n === 0 || n === 3)
          for (let j = 0; j < 7; j++) {
            const z = d + 2 * rand(),
              u = s * (3 + 1.7 * rand()),
              size = 0.025 + 0.085 * rand();
            b.tri(
              point(z, u, 0.014),
              point(z + size, u + size, 0.035),
              point(z + 2 * size, u - size, 0.014),
              color,
              0.74 + 0.78 * rand(),
            );
          }
        const peak = point(d, lane, radius * (0.44 + 0.48 * rand()));
        let last;
        for (let k = 0; k <= 6; k++) {
          const angle = (k * Math.PI) / 3;
          const base = point(
            d + 1.4 * radius * sin(angle),
            lane + radius * cos(angle),
            -0.055,
          );
          if (last)
            b.tri(
              last,
              base,
              peak,
              color,
              0.72 + 0.26 * cos(angle) + 0.12 * rand(),
            );
          last = base;
        }
        const count =
          n === 0 ? Math.round(3.2 + 1.6 * sin(d / 54) + 0.8 * sin(d / 17)) : 4;
        for (let i = 0; i < count; i++) {
          if (
            s === crowdSide &&
            (crowdSite(d - 4, len) ||
              crowdSite(d, len) ||
              crowdSite(d + 4, len))
          )
            continue;
          if (s > 0 && terrain.shore[d]) continue;
          if (s < 0 && cabinSite !== null && abs(d - cabinSite) < 9) continue;
          if (n === 1 && s < 0 && rand() < 0.85) continue;
          const Z = -d + rand() * 2,
            u = width(-Z) * (6.45 / 4.35) + rand() ** 1.7 * 43,
            X = x(-Z) + s * u,
            Y = ground(-Z, X) - 0.55;
          let H = 4 + rand() * 10,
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
          if (u < width(-Z) * 2.4) {
            const trunk = [X, Y, Z];
            obstacles.add(trunk, trunk, 0.31, "tree");
          }
          cone(X, Y, Z, 0.36, n === 3 ? H * 0.57 : H, 0x584333, 1);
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
          let u = s * (w + 0.7 + rand() * 3.2),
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
        if (wall || (crowd && s === crowdSide)) continue;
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
          let u = s * w * (5.95 / 4.35),
            v = s * width(d + 2) * (5.95 / 4.35);
          obstacles.add(at(d, u), at(d + 2, v), 0.06, "barrier");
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
    let m = surface.finish(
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
    const props = b.finish();
    props.castShadow = true;
    chunks.push({ center: from + 40, road: m, props });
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
  return {
    scene,
    x,
    y,
    ground,
    yaw,
    len,
    dome,
    mountains,
    sun,
    obstacles,
    ...features,
  };
}
