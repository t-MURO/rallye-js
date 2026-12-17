import * as T from "three";

const full = Math.PI * 2;
const unit = (value) => Math.max(0, Math.min(1, value));

export function dialScale(key, spec, index) {
  // Scale values are in simulation units. Printed RPM and boost use their
  // conventional face markings. Boost is an estimate from normalized load.
  switch (key) {
    case "rpm": {
      const high = index < 9 ? 10000 : 9000;
      return [
        0,
        high,
        high / 1000,
        index === 4 ? "GIRI × 1000" : "RPM × 1000",
        0.001,
        spec.redline,
      ];
    }
    case "speed":
      return [0, 240, 12, "km/h", 1];
    case "water":
      return [40, 140, 5, "H₂O °C", 1, 110];
    case "oilTemp":
      return [50, 150, 5, "OIL °C", 1, 125];
    case "oil":
      return [0, 8, 4, "OIL bar", 1];
    case "volts":
      return [8, 16, 4, "VOLTS", 1];
    case "boost":
      if (spec.induction === "supercharger") return [0, 1, 5, "BOOST bar", 1.5];
      return [0, 1, 6, "BOOST bar", 3, 0.91];
    case "watch":
      return [0, 60, 12, "SEC", 1];
    case "minutes":
      return [0, 60, 12, "MIN", 1];
    default:
      throw Error("Unknown historic instrument " + key);
  }
}

function atlas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return [canvas.getContext("2d"), texture];
}

function text(c, words, x, y, size, ink, font = "Arial") {
  c.fillStyle = ink;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "bold " + size + "px " + font;
  c.fillText(words, x, y);
}

function dialFace(c, key, spec, index) {
  const [lo, hi, divisions, label, factor, warning] = dialScale(
    key,
    spec,
    index,
  );
  const watch = key === "watch" || key === "minutes";
  const paper = watch || (index === 10 && key === "rpm");
  const angle = watch ? full : key === "rpm" ? 4.82 : 4.43;
  const origin = watch ? 0 : -angle / 2;
  const ink = paper ? "#1d2020" : index === 9 ? "#ffa942" : "#f7eed6";
  const face = paper ? "#efe6d3" : "#17191d";
  c.beginPath();
  c.arc(0, 0, 124, 0, full);
  c.fillStyle = face;
  c.fill();
  if (warning !== undefined) {
    c.strokeStyle = "#ed3724";
    c.lineWidth = 12;
    c.beginPath();
    c.arc(
      0,
      0,
      111,
      origin + angle * unit((warning - lo) / (hi - lo)) - Math.PI / 2,
      origin + angle - Math.PI / 2,
    );
    c.stroke();
  }
  const ticks = divisions * 5;
  for (let j = 0; j <= ticks; j++) {
    const a = origin + (angle * j) / ticks;
    const large = j % 5 === 0;
    const inner = large ? 93 : 106;
    c.save();
    c.rotate(a);
    c.fillStyle = ink;
    const width = large ? 5 : 2;
    c.fillRect(-width / 2, -117, width, 117 - inner);
    c.restore();
    if (large && (!watch || j > 0)) {
      const v = Number(((lo + ((hi - lo) * j) / ticks) * factor).toFixed(1));
      text(
        c,
        v,
        75 * Math.sin(a),
        -75 * Math.cos(a),
        key === "speed" ? 19 : 24,
        ink,
      );
    }
  }
  text(c, label, 0, watch ? 35 : 46, 16, ink);
  if (key === "rpm" && [6, 9, 10].includes(index))
    text(
      c,
      index === 10 ? "TTE" : index === 9 ? "VEGLIA" : "JAEGER",
      0,
      -36,
      13,
      ink,
    );
  return { lo, hi, angle, origin };
}

// One static atlas and a single instanced set of moving needles keep the
// mechanical instruments crisp without uploading new textures every frame.
export function instrumentFaces(parent, layout, index, spec) {
  const dialHeight = Math.ceil(layout.dials.length / 4) * 256;
  const height = dialHeight + Math.ceil(layout.labels.length / 6) * 56;
  const [c, map] = atlas(1024, height);
  const vertices = [],
    uvs = [],
    indices = [];
  function quad([x, y, z], w, h, u, v, a, b) {
    const start = vertices.length / 3;
    vertices.push(
      x - w / 2,
      y - h / 2,
      z,
      x + w / 2,
      y - h / 2,
      z,
      x + w / 2,
      y + h / 2,
      z,
      x - w / 2,
      y + h / 2,
      z,
    );
    uvs.push(
      u / 1024,
      1 - (v + b) / height,
      (u + a) / 1024,
      1 - (v + b) / height,
      (u + a) / 1024,
      1 - v / height,
      u / 1024,
      1 - v / height,
    );
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  let watch = false;
  const pointers = layout.dials.map(([key, x, y, z, r], i) => {
    if (key === "watch") {
      if (watch) key = "minutes";
      watch = true;
    }
    const a = (i % 4) * 256,
      b = Math.floor(i / 4) * 256;
    quad([x, y, z], r * 2, r * 2, a + 4, b + 4, 248, 248);
    c.save();
    c.translate(a + 128, b + 128);
    const scale = dialFace(c, key, spec, index);
    c.restore();
    return { key, x, y, z, r, ...scale };
  });
  let count = 0;
  for (const [name, x, y, z, w, h] of layout.labels) {
    if (name === "trip") continue;
    const a = (count % 6) * 164,
      b = dialHeight + Math.floor(count / 6) * 56;
    c.fillStyle = "#ece7d7";
    c.fillRect(a + 2, b + 2, 158, 46);
    const size = Math.min(35, 241 / name.length);
    text(c, name, a + 81, b + 26, size, "#1d2024", "monospace");
    quad([x, y, z], w, h, a + 2, b + 2, 158, 46);
    count++;
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  const print = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({ map, alphaTest: 0.5, toneMapped: false }),
  );
  print.name = "Gauge print";
  parent.add(print);
  const hand = new T.Shape();
  hand.moveTo(-0.04, -0.22);
  hand.lineTo(0.04, -0.22);
  hand.lineTo(0.017, 0.84);
  hand.lineTo(-0.017, 0.84);
  hand.closePath();
  const cap = new T.Shape();
  cap.absarc(0, 0, 0.088, 0, full);
  const needles = new T.InstancedMesh(
    new T.ShapeGeometry([hand, cap], 8),
    new T.MeshBasicMaterial({
      color: index === 9 ? 0xecdd6c : 0xff4623,
      toneMapped: false,
    }),
    pointers.length,
  );
  needles.name = "Gauge needles";
  needles.frustumCulled = false;
  if (pointers.length) parent.add(needles);
  const matrix = new T.Matrix4(),
    radius = new T.Vector3();
  const night = new T.Color(
    index === 9 ? 0xffab68 : index === 10 ? 0xc7e4c3 : 0xffdf98,
  );
  return (s) => {
    print.material.color.setHex(0xffffff).lerp(night, s.illuminate);
    for (let i = 0; i < pointers.length; i++) {
      const { key, x, y, z, r, lo, hi, angle, origin } = pointers[i];
      const value =
        key === "watch"
          ? s.time % 60
          : key === "minutes"
            ? (s.time / 60) % 60
            : s[key];
      matrix.makeRotationZ(-origin - angle * unit((value - lo) / (hi - lo)));
      matrix.scale(radius.set(r, r, 1)).setPosition(x, y, z + 0.0008);
      needles.setMatrixAt(i, matrix);
    }
    if (pointers.length) needles.instanceMatrix.needsUpdate = true;
  };
}

function displaySurface(parent, name, [x, y, z, w, h], width, height) {
  const [ctx, texture] = atlas(width, height);
  const surface = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  surface.name = name;
  surface.position.set(x, y, z);
  parent.add(surface);
  return { ctx, texture };
}

function drawScreen(c, index, s, spec) {
  const light = index === 12,
    green = index === 13;
  const ink = light ? "#21271f" : green ? "#deecbd" : "#ffbd56";
  const fill = light ? "#bbc3a5" : green ? "#173533" : "#161716";
  c.fillStyle = fill;
  c.fillRect(0, 0, 320, 180);
  const speed = Math.round(s.speed);
  const rpm = Math.round(s.rpm / 50) * 50;
  const left = green ? 7 : 108;
  const gear = green ? 267 : 52;
  c.fillStyle = ink;
  c.fillRect(gear - 44, 10, 88, 119);
  text(c, s.gear, gear, 78, 107, fill, "monospace");
  if (light) {
    text(c, "PEUGEOT SPORT", 205, 24, 19, ink);
    text(c, rpm, 196, 64, 49, ink, "monospace");
    text(c, "RPM", 284, 71, 16, ink);
    text(c, speed + " km/h", 206, 111, 34, ink, "monospace");
  } else if (green) {
    text(c, speed, 97, 48, 79, ink, "monospace");
    text(c, "km/h", 190, 65, 17, ink);
    text(c, rpm + " RPM", 112, 107, 35, ink, "monospace");
  } else {
    text(c, rpm, 189, 39, 50, ink, "monospace");
    text(c, "RPM", 277, 48, 17, ink);
    text(c, speed + " km/h", 206, 83, 29, ink, "monospace");
    text(
      c,
      "H₂O " + Math.round(s.water) + "°   OIL " + s.oil.toFixed(1),
      203,
      117,
      18,
      ink,
      "monospace",
    );
  }
  c.fillStyle = ink;
  for (let i = 0; i < 24; i++) {
    if (i / 24 >= unit((s.rpm - 2000) / (spec.redline - 2000))) break;
    c.fillRect(left + 8.2 * i, 139, 6, 12);
  }
  if (s.warning) {
    c.fillStyle = "#c8201a";
    c.fillRect(0, 155, 320, 25);
    text(c, s.warning, 160, 169, 21, "#fffbea", "monospace");
  } else
    text(
      c,
      "SS " + (s.distance / 1000).toFixed(2) + " km",
      160,
      168,
      18,
      ink,
      "monospace",
    );
}

export function digitalDisplay(parent, layout, index, spec) {
  const trip = layout.labels.find(([name]) => name === "trip");
  const odo =
    trip && displaySurface(parent, "Trip meter", trip.slice(1), 384, 64);
  const dash =
    layout.screen &&
    displaySurface(parent, "LCD cluster", layout.screen, 320, 180);
  const drums =
    layout.drums &&
    displaySurface(parent, "Mechanical trip", layout.drums, 384, 48);
  let lastReading, last;
  return (s) => {
    if (drums && lastReading !== Math.floor(s.distance)) {
      // Left register reads total kilometres with the two red decimal
      // wheels. The short counter restarts every kilometre and reads metres.
      lastReading = Math.floor(s.distance);
      const c = drums.ctx;
      c.fillStyle = "#262729";
      c.fillRect(0, 0, 384, 48);
      for (const [offset, reading] of [
        [90, Math.floor(s.distance / 10)],
        [294, lastReading % 1000],
      ]) {
        const digits = String(reading).padStart(4, "0");
        for (let i = 0; i < 4; i++) {
          const x = offset + 36 * (i - 1.5);
          c.fillStyle = "#ece6d6";
          c.fillRect(x - 16, 1, 32, 46);
          text(
            c,
            digits[i],
            x,
            26,
            38,
            offset === 90 && i >= 2 ? "#ac201a" : "#101215",
            "monospace",
          );
        }
      }
      drums.texture.needsUpdate = true;
    }
    if (odo) {
      const reading = (s.distance / 1000).toFixed(2);
      if (reading !== lastReading) {
        const c = odo.ctx;
        c.fillStyle = "#110f0f";
        c.fillRect(0, 0, 384, 64);
        text(c, reading.padStart(6, "0"), 112, 34, 54, "#ff5636", "monospace");
        text(c, "km", 277, 37, 29, "#e45238", "monospace");
        lastReading = reading;
        odo.texture.needsUpdate = true;
      }
    }
    if (!dash) return;
    const k = [
      s.gear,
      Math.round(s.speed),
      Math.round(s.rpm / 50),
      s.warning,
      Math.round(s.water),
      Math.round(s.oil * 10),
      Math.round(s.distance / 10),
    ].join("/");
    if (last === k) return;
    last = k;
    drawScreen(dash.ctx, index, s, spec);
    dash.texture.needsUpdate = true;
  };
}
