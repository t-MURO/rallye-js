import * as T from "three";
import { batch } from "./stage-mesh.js";

// Use one local texture atlas for both gates and every direction board.
function signAtlas(country, festival) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const c = canvas.getContext("2d");
  const ink = "#121e2c",
    orange = "#ff4e28",
    white = "#fcf9ef";
  const tiles = {};
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function label(text, x, y, size, color = white, width = 1000) {
    c.save();
    c.translate(x, y);
    c.transform(1, 0, -0.16, 1, 0, 0);
    c.fillStyle = color;
    c.font = "italic 900 " + size + "px Arial, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, 0, 0, width);
    c.restore();
  }
  function tile(key, x, y, w, h, paint) {
    c.save();
    c.translate(x, y);
    paint(w, h);
    c.restore();
    tiles[key] = [
      (x + 1) / 2048,
      1 - (y + h - 1) / 1024,
      (x + w - 1) / 2048,
      1 - (y + 1) / 1024,
    ];
  }
  for (const [j, key] of ["start", "finish"].entries()) {
    tile(key, 0, j * 200, 2048, 198, (w, h) => {
      rect(0, 0, w, h, ink);
      rect(0, h - 11, w, 11, orange);
      for (const x of [0, 1728]) {
        for (let i = 0; i < 8; i++)
          for (let r = 0; r < 5; r++) {
            if ((i + r) % 2)
              rect(x + 40 * i, r * 40, 40, 40, j ? white : orange);
          }
      }
      label("RALLYE", 674, 101, 132, white, 590);
      label("JS", 1020, 101, 132, orange, 168);
      rect(1150, 40, 5, 115, "#536172");
      label(j ? "FINISH" : country.toUpperCase(), 1442, 100, 100, white, 475);
    });
  }
  for (let i = 0; i < 2; i++) {
    tile(i ? "right" : "left", i * 400, 408, 394, 276, (w, h) => {
      rect(0, 0, w, h, white);
      rect(6, 6, w - 12, h - 12, "#192635");
      for (let j = 0; j < 2; j++) {
        c.beginPath();
        for (const [x, y] of [
          [0, 0],
          [90, 0],
          [185, 117],
          [90, 234],
          [0, 234],
          [95, 117],
        ]) {
          const a = 12 + j * 184 + x;
          c.lineTo(i ? a : w - a, y + 21);
        }
        c.closePath();
        c.fillStyle = "#ffcb32";
        c.fill();
      }
    });
  }
  if (festival)
    tile("fafe", 804, 408, 1238, 274, (w, h) => {
      rect(0, 0, w, h, "#126547");
      rect(w * 0.4, 0, w * 0.6, h, "#c0272b");
      for (const x of [0, w - 210])
        for (let i = 0; i < 5; i++)
          for (let j = 0; j < 6; j++) {
            if ((i + j) % 2) rect(x + 42 * i, 46 * j, 42, 46, white);
          }
      rect(0, h - 11, w, 11, "#efb637");
      label("FAFE", w / 2, h / 2 + 4, 224, white, 686);
    });
  for (const [i, name] of ["S1", "S2", "S3", "150 M"].entries()) {
    tile(name, i * 366, 696, 360, 278, (w, h) => {
      rect(0, 0, w, h, ink);
      rect(6, 6, w - 12, h - 12, white);
      rect(12, 12, w - 24, 72, orange);
      label(i === 3 ? "FINISH" : "SPLIT", w / 2, 50, 48, white, 280);
      label(name, w / 2, 184, 147, ink, 307);
    });
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return { map, tiles };
}

export function raceSigns(course) {
  const { scene, route, ground, len, propsMaterial } = course;
  const structure = batch(scene);
  const festival = course.country === "Portugal" && course.variant === 0;
  const { map, tiles } = signAtlas(course.country, festival);
  const verts = [],
    uv = [],
    light = [];
  const point = (d, lane, h) => {
    const p = route.point(d, lane);
    return [p.x, h, p.z];
  };
  function panel(key, d, lane, base, w, h, yaw = route.yaw(d)) {
    const { x, z } = route.point(d, lane);
    const [u0, v0, u1, v1] = tiles[key];
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]) {
      const offset = (u - 0.5) * w;
      verts.push(
        x + offset * Math.cos(yaw),
        base + h * v,
        z - offset * Math.sin(yaw),
      );
      uv.push(u ? u1 : u0, v ? v1 : v0);
      light.push(
        key === "start" || key === "finish" || key === "fafe" ? -1 : 1,
      );
    }
  }
  function strut(a, b, r, color) {
    const a0 = new T.Vector3(...a),
      b0 = new T.Vector3(...b);
    const axis = b0.clone().sub(a0).normalize();
    const right = new T.Vector3()
      .crossVectors(
        axis,
        Math.abs(axis.y) > 0.9
          ? new T.Vector3(1, 0, 0)
          : new T.Vector3(0, 1, 0),
      )
      .normalize()
      .multiplyScalar(r);
    const up = new T.Vector3().crossVectors(axis, right);
    const corners = (origin) =>
      [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ].map(([u, v]) =>
        origin
          .clone()
          .addScaledVector(right, u)
          .addScaledVector(up, v)
          .toArray(),
      );
    const first = corners(a0),
      end = corners(b0);
    for (let i = 0; i < 4; i++)
      structure.quad(
        first[i],
        first[(i + 1) % 4],
        end[(i + 1) % 4],
        end[i],
        color,
        0.65 + 0.12 * i,
      );
  }
  function gate(d, key) {
    const base = route.y(d);
    for (const s of [-1, 1]) {
      const x = 5.1 * s;
      for (const a of [-0.22, 0.22])
        for (const z of [-0.17, 0.17]) {
          strut(
            point(d + z, x + a, base - 0.5),
            point(d + z, x + a, base + 5.33),
            0.044,
            0x263344,
          );
        }
      for (let j = 0; j < 12; j++) {
        const a = j % 2 ? 0.22 : -0.22;
        strut(
          point(d - 0.15, x + a, base + j * 0.44),
          point(d - 0.15, x - a, base + (j + 1) * 0.44),
          0.026,
          0x939ea7,
        );
      }
      for (let j = 0; j < 4; j++) {
        const y = base + j * 0.29;
        strut(
          point(d, x, y),
          point(d, x, y + 0.29),
          0.335,
          j % 2 ? 0xf9f6ec : 0xff4820,
        );
      }
    }
    strut(
      point(d, -5.3, base + 4.77),
      point(d, 5.3, base + 4.77),
      0.2,
      0x232938,
    );
    panel(key, d - 0.22, 0, base + 4.25, 10.72, 1.08);
  }
  gate(8, "start");
  gate(len, "finish");
  if (festival) {
    const d = course.reverse ? len - 42 : 42;
    const base = route.y(d) + 0.5;
    for (const s of [-1, 1]) {
      const pole = (lane, h) => point(d, s * lane, base + h);
      for (const lane of [5.65, 6.18])
        strut(pole(lane, -1.7), pole(lane, 6.42), 0.095, 0x29303c);
      for (let i = 0; i < 8; i++) {
        const left = i % 2 ? 5.65 : 6.18;
        strut(
          pole(left, i * 0.57),
          pole(11.83 - left, (i + 1) * 0.57),
          0.048,
          0xb5b7b4,
        );
      }
    }
    panel("fafe", d - 0.12, 0, base + 4.32, 12.76, 2.24);
  }

  function board(key, d, s, width, height) {
    const lane = (course.halfWidth(d) + 0.68) * s;
    const floor = ground(d, lane);
    const base = floor + 0.71;
    const facing = route.yaw(d - 7) - s * 0.18;
    strut(
      point(d, lane, floor - 0.34),
      point(d, lane, base + 0.25),
      0.044,
      0x798792,
    );
    panel(key, d - 0.1, lane, base, width, height, facing);
  }
  for (const d of route.hairpins) {
    const turn = Math.sign(route.yaw(d + 4) - route.yaw(d - 4));
    for (const shift of [-14, -5, 4, 13]) {
      const station = d + shift;
      if (course.inVillage(station) || course.inTunnel(station)) continue;
      board(turn > 0 ? "left" : "right", station, turn, 1.28, 0.88);
    }
  }
  for (let i = 1; i <= 3; i++) board("S" + i, (len * i) / 4, 1, 0.84, 0.65);
  if (len > 180)
    for (const side of [-1, 1]) board("150 M", len - 150, side, 1, 0.78);
  const support = structure.finish(propsMaterial);
  support.castShadow = true;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("rallyLight", new T.Int8BufferAttribute(light, 1));
  const signs = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
  );
  signs.material.color = propsMaterial.color;
  course.signMaterial = signs.material;
  scene.add(signs);
  const lights = [];
  const shape = new T.CircleGeometry(0.122, 16);
  for (let i = 0; i < 3; i++) {
    const light = new T.Mesh(shape, new T.MeshBasicMaterial());
    light.rotation.y = route.yaw(8);
    light.position.fromArray(point(7.7, (i - 1) * 0.42, route.y(8) + 4));
    scene.add(light);
    lights.push(light);
  }
  strutHousing();
  function strutHousing() {
    const frame = new T.Mesh(
      new T.BoxGeometry(1.47, 0.38, 0.1),
      new T.MeshBasicMaterial({ color: 0x101419 }),
    );
    frame.rotation.y = route.yaw(8);
    frame.position.fromArray(point(7.83, 0, route.y(8) + 4));
    scene.add(frame);
  }
  return function startLights(signal, d) {
    const go = signal === "GO!";
    for (let i = 0; i < lights.length; i++) {
      const light = lights[i];
      light.visible = d < 20;
      light.material.color.set(
        go ? 0x36ff84 : i < Number(signal) ? 0xff3316 : 0x462429,
      );
    }
  };
}
