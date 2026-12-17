import * as T from "three";

// Moving parts share a single, small mesh. The static bodies and poles live in
// the scenery batch. Distance culling avoids updating crowds between sectors.
export function createCrowd(scene, props, toWorld) {
  const geometry = new T.BufferGeometry();
  const positions = new T.BufferAttribute(
    new Float32Array(4096 * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  const colors = new T.BufferAttribute(new Float32Array(4096 * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  geometry.setAttribute("position", positions);
  geometry.setAttribute("color", colors);
  const mesh = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }),
  );
  mesh.frustumCulled = false;
  scene.add(mesh);
  const tint = new T.Color();
  let count,
    frame = -1;
  function quad(a, b, c, d, col, scale = 1) {
    tint.set(col).multiplyScalar(scale);
    for (const v of [a, b, c, a, c, d]) {
      positions.setXYZ(count, ...v);
      colors.setXYZ(count++, tint.r, tint.g, tint.b);
    }
  }
  function update(time, distance) {
    const tick = Math.floor(time * 24);
    if (frame === tick) return;
    frame = tick;
    count = 0;
    for (const item of props) {
      const { d, lane, y, side, type, stage } = item;
      if (Math.abs(distance - d) > 140) continue;
      const point = (u, h, z) => {
        const { x, z: worldZ } = toWorld(d + z, lane + u * side);
        return [x, y + h, worldZ];
      };
      if (type === "flag") {
        const fly = (t, h) =>
          point(
            0.19 * t * Math.sin(10 * t - time * 5 + d),
            h - 0.12 * t * t + 0.055 * t * Math.cos(time * 4 + t * 8),
            1.65 * t,
          );
        for (let i = 0; i < 6; i++) {
          const a = i / 6,
            b = (i + 1) / 6;
          const stripe = (lo, hi, col) =>
            quad(
              fly(a, lo),
              fly(b, lo),
              fly(b, hi),
              fly(a, hi),
              col,
              0.92 + 0.08 * Math.sin(i + time * 5),
            );
          if (stage === 0 || stage === 2) {
            const field = stage === 0 ? 0xffffff : 0x1363ab,
              cross = stage === 0 ? 0x16568a : 0xffd12d;
            stripe(0, 0.38, i === 2 ? cross : field);
            stripe(0.38, 0.59, cross);
            stripe(0.59, 0.97, i === 2 ? cross : field);
          } else if (stage === 1) {
            stripe(0, 0.49, 0xffffff);
            stripe(0.49, 0.97, 0xcd2c38);
          } else {
            stripe(0, 0.31, 0x278447);
            stripe(0.31, 0.66, 0xbe2933);
            stripe(0.66, 0.97, 0x26272b);
          }
        }
      } else if (type === "flash") {
        if (Math.abs(distance - d) > 40 || Math.sin(time * 5.1 + d * 4) < 0.986)
          continue;
        for (const [u, z] of [
          [0.24, 0],
          [0, 0.24],
        ]) {
          quad(
            point(-u, 0, -z),
            point(0, 0.055, 0),
            point(u, 0, z),
            point(0, -0.055, 0),
            0xffffed,
          );
          quad(
            point(-u * 0.19, 0, -z * 0.19),
            point(0, 0.24, 0),
            point(u * 0.19, 0, z * 0.19),
            point(0, -0.24, 0),
            0xffffff,
          );
        }
      } else {
        const wave = 0.23 * Math.sin(time * (4.7 + 0.55 * Math.cos(d)) + d);
        const limb = (t, z) => point(-t * 0.14, t * 0.48, z + t * wave);
        for (const [a, b, col] of [
          [0, 0.75, item.coat],
          [0.75, 1, item.skin],
        ])
          quad(
            limb(a, -0.075),
            limb(a, 0.075),
            limb(b, 0.075),
            limb(b, -0.075),
            col,
          );
      }
    }
    mesh.visible = count > 0;
    geometry.setDrawRange(0, count);
    if (!count) return;
    for (const attribute of [positions, colors]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * 3);
      attribute.needsUpdate = true;
    }
  }
  return { update };
}
