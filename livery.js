import * as T from "three";

// Corners run clockwise from the top left as seen from outside the car.
export function addLivery(root, index) {
  const [make, team, number, ink, band, plate] = [
    ["SUBARU", "WORLD RALLY TEAM", "3", "#ffed20", "#083499", "P 97 WRC"],
    ["Audi", "quattro", "5", "#131619", "#ffffff", "IN • S 85"],
    ["MITSUBISHI", "RALLIART", "1", "#ffffff", "#15171e", "T 6 MRE"],
    ["SUBARU", "WORLD RALLY TEAM", "7", "#ffea00", "#082c82", "S 03 WRC"],
  ][index];
  const audi = index === 1,
    evo = index === 2;
  function decal(w, h, draw, ...surfaces) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext("2d");
    function rect(color, x, y, width, height) {
      c.fillStyle = color;
      c.fillRect(x, y, width, height);
    }
    function text(label, size, color, x, y, max = w) {
      c.font = "italic 900 " + size + "px Arial, sans-serif";
      c.fillStyle = color;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(label, x, y, max);
    }
    draw(c, rect, text);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute(surfaces.flat(2), 3),
    );
    geo.setAttribute(
      "uv",
      new T.Float32BufferAttribute(
        surfaces.flatMap(() => [0, 1, 1, 1, 1, 0, 0, 0]),
        2,
      ),
    );
    geo.setIndex(
      surfaces.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((j) => 4 * i + j)),
    );
    root.add(
      new T.Mesh(
        geo,
        new T.MeshBasicMaterial({
          map,
          transparent: true,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
  }
  const sides = (x, top, bottom, z1, z2) =>
    [-1, 1].map((s) => {
      const [l, r] = s === -1 ? [z1, z2] : [z2, z1];
      return [
        [s * x, top, l],
        [s * x, top, r],
        [s * x, bottom, r],
        [s * x, bottom, l],
      ];
    });
  decal(
    1024,
    128,
    (c, r, t) => {
      r(band, 0, 0, 1024, 128);
      r(ink, 0, 118, 1024, 10);
      t(audi ? "Audi Sport" : make, 98, ink, 512, 66, 780);
      for (const x of [44, 870])
        for (let i = 0; i < 3; i++)
          r(
            audi ? ["#ffbd12", "#f54a16", "#c80b22"][i] : ink,
            x + 35 * i,
            29,
            21,
            59,
          );
    },
    [
      [0.7, 1.455, -0.215],
      [-0.7, 1.455, -0.215],
      [-0.728, 1.368, -0.341],
      [0.728, 1.368, -0.341],
    ],
  );
  decal(
    512,
    512,
    (c, r, t) => {
      r("#141823", 0, 0, 512, 512);
      r("#fffefa", 7, 83, 498, 414);
      r("#ed4328", 10, 10, 78, 62);
      t("RALLYE", 55, "white", 278, 46);
      t(number, 407, "#0a1019", 248, 314);
    },
    ...sides(0.957, 0.85, 0.391, -0.695, -0.233),
  );
  decal(
    1024,
    256,
    (c, r, t) => {
      t(make, 142, ink, 512, 90, 960);
      t(team, 76, ink, 512, 206, 870);
    },
    ...sides(0.967, 0.62, 0.365, -0.192, 0.852),
  );
  decal(
    1024,
    64,
    (c, r, t) => {
      r(band, 0, 0, 1024, 64);
      t(team + "    /    MOTORSPORT", 48, ink, 512, 34, 950);
    },
    ...sides(0.997, 0.211, 0.144, -0.903, 0.917),
  );
  decal(
    512,
    128,
    (c, r, t) => {
      r("#101321", 0, 0, 512, 128);
      r(audi ? "#fcfcf8" : "#ffbd30", 7, 7, 498, 114);
      t(plate, 98, "#111627", 256, 72, 448);
    },
    [
      [-0.238, 0.7, 2.17],
      [0.238, 0.7, 2.17],
      [0.238, 0.58, 2.17],
      [-0.238, 0.58, 2.17],
    ],
  );
  decal(
    1024,
    128,
    (c, r, t) => {
      t(make, 111, ink, 512, 69, 890);
    },
    [
      [-0.36, 0.864, 2.165],
      [0.36, 0.864, 2.165],
      [0.36, 0.77, 2.165],
      [-0.36, 0.77, 2.165],
    ],
    [
      [0.407, 0.871, -1.958],
      [-0.407, 0.871, -1.958],
      [-0.407, 0.798, -2.116],
      [0.407, 0.798, -2.116],
    ],
  );
  decal(
    1024,
    64,
    (c, r, t) => {
      t(team, 54, audi ? "#151515" : "white", 512, 35, 862);
    },
    [
      [-0.631, 1.302, 2.071],
      [0.631, 1.302, 2.071],
      [0.631, 1.239, 2.071],
      [-0.631, 1.239, 2.071],
    ],
  );
  decal(
    512,
    128,
    (c, r, t) => {
      t("RALLYE", 102, "#f0f4fa", 256, 70, 423);
    },
    [
      [-0.224, 0.45, 2.179],
      [0.224, 0.45, 2.179],
      [0.224, 0.335, 2.179],
      [-0.224, 0.335, 2.179],
    ],
  );
  decal(
    512,
    512,
    (c, r, t) => {
      r("#fafaf3", 0, 0, 512, 512);
      t(number, 458, "#151822", 248, 282);
    },
    [
      [-0.27, 1.501, 0.756],
      [0.27, 1.501, 0.756],
      [0.27, 1.514, 0.24],
      [-0.27, 1.514, 0.24],
    ],
  );
  function lamp(c, r) {
    const lens = c.createRadialGradient(91, 70, 3, 128, 128, 128);
    for (const [p, color] of [
      [0, "white"],
      [0.28, "#e5f1ff"],
      [0.56, "#8c9fae"],
      [0.77, "#fff9de"],
      [0.9, "#bec8cd"],
      [1, "#303a45"],
    ])
      lens.addColorStop(p, color);
    c.beginPath();
    c.arc(128, 128, 128, 0, Math.PI * 2);
    c.clip();
    r(lens, 0, 0, 256, 256);
    for (let i = 6; i < 256; i += 12) r("#ffffff65", i, 0, 4, 256);
    r("#ffffffbb", 0, 80, 256, 6);
    r("#13294055", 0, 175, 256, 4);
  }
  function lens(x, y, z, r) {
    return [
      [x + r, y + r, z],
      [x - r, y + r, z],
      [x - r, y - r, z],
      [x + r, y - r, z],
    ];
  }
  const lights = [];
  for (const s of [-1, 1]) {
    lights.push(
      evo
        ? lens(0.59 * s, 0.378, -2.295, 0.114)
        : lens(0.65 * s, 0.35, -2.234, 0.107),
    );
    if (audi)
      for (const x of [0.155, 0.459])
        lights.push(lens(s * x, 0.724, -2.363, 0.135));
    if (index === 3)
      for (const x of [0.52, 0.716])
        lights.push(lens(s * x, 0.695, -2.224, 0.1));
  }
  decal(256, 256, lamp, ...lights);
}
