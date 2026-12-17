import * as T from "three";

// Shared across streamed chunks. Colour conversion to linear RGB is much
// more expensive than looking up one of the stage's fixed paint colours.
const palette = new Map();

// Vertices arrive as [lane, altitude, -station] in the forward survey. Bake
// the horizontal road frame once per row. Houses use the tangent at their
// foundation, so a curved street can't bend a straight wall over its windows.
export function batch(scene, toWorld, limit, terrain) {
  // Interleave position and colour directly in GPU order. Avoid growing and
  // then converting two large arrays on a frame entering a forest section.
  const capacity = terrain ? 9000 : toWorld ? 24576 : 4096;
  let data = new Float32Array(capacity * 6),
    count = 0;
  const indices = [],
    uv = [],
    mask = [],
    accents = [];
  const tint = new T.Color();
  const rows = new Map();
  function frame(d) {
    if (rows.has(d)) return rows.get(d);
    const origin = toWorld(d);
    const unit = toWorld(d, 1);
    const row = {
      x: origin.x,
      z: origin.z,
      rx: unit.x - origin.x,
      rz: unit.z - origin.z,
      width: terrain?.halfWidth(d),
    };
    if (Number.isInteger(d)) rows.set(d, row);
    return row;
  }
  function vertex(p, anchor) {
    const [lane, height, z] = p;
    const d = -z;
    const i = count++ * 6;
    if (!toWorld) {
      data[i] = lane;
      data[i + 1] = height;
      data[i + 2] = z;
    } else if (!anchor && !terrain && !Number.isInteger(d)) {
      // Loose stones and blades of grass use many unique sample positions.
      const p = toWorld(d, lane);
      data[i] = p.x;
      data[i + 1] = height;
      data[i + 2] = p.z;
    } else {
      const row = anchor ?? frame(d);
      let across = lane,
        altitude = height;
      if (terrain && Math.abs(lane) > 8) {
        const extent = limit(d, Math.sign(lane));
        if (Math.abs(lane) > extent) {
          across = extent * Math.sign(lane);
          altitude = terrain.ground(d, across);
        }
      }
      const along = anchor ? d - anchor.d : 0;
      data[i] = row.x + across * row.rx + along * row.rz;
      data[i + 1] = altitude;
      data[i + 2] = row.z + across * row.rz - along * row.rx;
      if (terrain) {
        uv.push(0.5 + T.MathUtils.clamp(lane, -9, 9) / 18, -d / 28);
        mask.push(Math.abs(lane) <= row.width + 0.001 ? 1 : 0);
      }
    }
    data[i + 3] = tint.r;
    data[i + 4] = tint.g;
    data[i + 5] = tint.b;
  }
  // A single signed byte distinguishes lit windows and retroreflectors
  // from ordinary surfaces in the scenery batch, without extra draws.
  function face(size, col, k, light) {
    if ((count + size) * 6 > data.length) {
      const larger = new Float32Array(data.length * 2);
      larger.set(data);
      data = larger;
    }
    let base = palette.get(col);
    if (!base) {
      base = new T.Color(col);
      palette.set(col, base);
    }
    tint.copy(base).multiplyScalar(k);
    if (light) accents.push([count, size, light === "lamp" ? -1 : 1]);
    return count;
  }
  function writer(anchor) {
    function tri(a, b, c, col, k = 1, light) {
      const start = face(3, col, k, light);
      vertex(a, anchor);
      vertex(b, anchor);
      vertex(c, anchor);
      indices.push(start, start + 1, start + 2);
    }
    function quad(a, b, c, d, col, k = 1, light) {
      const start = face(4, col, k, light);
      vertex(a, anchor);
      vertex(b, anchor);
      vertex(c, anchor);
      vertex(d, anchor);
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    return { tri, quad };
  }
  function rigid(d) {
    return writer({ ...frame(d), d });
  }
  function finish(material) {
    const geometry = new T.BufferGeometry();
    const vertices = new T.InterleavedBuffer(data.slice(0, count * 6), 6);
    geometry.setAttribute(
      "position",
      new T.InterleavedBufferAttribute(vertices, 3, 0),
    );
    geometry.setAttribute(
      "color",
      new T.InterleavedBufferAttribute(vertices, 3, 3),
    );
    geometry.setIndex(indices);
    if (terrain) {
      geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geometry.setAttribute("roadMask", new T.Float32BufferAttribute(mask, 1));
      geometry.computeVertexNormals();
    } else {
      const light = new Int8Array(count);
      for (const [start, count, value] of accents)
        light.fill(value, start, start + count);
      geometry.setAttribute("rallyLight", new T.BufferAttribute(light, 1));
    }
    const mesh = new T.Mesh(geometry, material);
    scene.add(mesh);
    return mesh;
  }
  return { ...writer(), rigid, finish };
}
