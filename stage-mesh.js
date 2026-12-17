import * as T from "three";

// Vertices arrive as [lane, altitude, -station] in the forward survey. Bake
// the horizontal road frame once per row. Houses use the tangent at their
// foundation, so a curved street can't bend a straight wall over its windows.
export function batch(scene, toWorld, limit, terrain) {
  const positions = [],
    colors = [],
    indices = [],
    uv = [],
    mask = [];
  const tint = new T.Color();
  const rows = new Map();
  function frame(d) {
    if (rows.has(d)) return rows.get(d);
    const origin = toWorld(d);
    const unit = toWorld(d, 1);
    const row = { ...origin, rx: unit.x - origin.x, rz: unit.z - origin.z };
    if (Number.isInteger(d)) rows.set(d, row);
    return row;
  }
  function vertex(p, anchor) {
    const [lane, height, z] = p;
    const d = -z;
    if (!toWorld) positions.push(lane, height, z);
    else {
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
      positions.push(
        row.x + across * row.rx + along * row.rz,
        altitude,
        row.z + across * row.rz - along * row.rx,
      );
      if (terrain) {
        uv.push(0.5 + T.MathUtils.clamp(lane, -9, 9) / 18, -d / 28);
        mask.push(Math.abs(lane) <= terrain.halfWidth(d) + 0.001 ? 1 : 0);
      }
    }
    colors.push(tint.r, tint.g, tint.b);
  }
  function writer(anchor) {
    function tri(a, b, c, col, k = 1) {
      const start = positions.length / 3;
      tint.set(col).multiplyScalar(k);
      vertex(a, anchor);
      vertex(b, anchor);
      vertex(c, anchor);
      indices.push(start, start + 1, start + 2);
    }
    function quad(a, b, c, d, col, k = 1) {
      const start = positions.length / 3;
      tint.set(col).multiplyScalar(k);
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
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    if (terrain) {
      geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geometry.setAttribute("roadMask", new T.Float32BufferAttribute(mask, 1));
      geometry.computeVertexNormals();
    }
    const mesh = new T.Mesh(geometry, material);
    scene.add(mesh);
    return mesh;
  }
  return { ...writer(), rigid, finish };
}
