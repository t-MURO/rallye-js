import * as T from "three";

// Bounded world-space geometry, independent of streamed terrain chunks.
// The two rear contact patches feed one indexed strip buffer. Only the new
// vertices are uploaded, even after several minutes of driving.
const capacity = 6144;
const looseColor = [0x563821, 0x171b22, 0x8795a7, 0x612c16];
const stones = [0x926b46, 0x514f4a, 0xe7f4ff, 0xba6a36];

function makeGravel(course, biome) {
  const count = 280;
  const mesh = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({ color: stones[biome], flatShading: true }),
    count,
  );
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const debris = Array.from({ length: count }, () => ({
    pos: new T.Vector3(),
    v: new T.Vector3(),
    life: 0,
  }));
  const transform = new T.Matrix4();
  let next = 0;
  function eject(x, y, z, side, energy, d) {
    const part = debris[next++ % count];
    part.pos.set(x, y + 0.045, z);
    part.v.set(
      side.x * (0.4 + Math.random() * 1.7),
      0.65 + Math.random() * (1.9 + energy),
      side.z * (0.4 + Math.random() * 1.7),
    );
    part.floor = y;
    part.near = d;
    part.life = 0.75;
    part.size = 0.018 + Math.random() * 0.046;
    mesh.count = Math.min(count, next);
  }
  function update(dt) {
    let moved = false;
    for (let i = 0; i < mesh.count; i++) {
      const part = debris[i];
      if (part.life <= 0) continue;
      part.life -= dt;
      part.v.y -= 9.81 * dt;
      part.pos.addScaledVector(part.v, dt);
      if (part.pos.y <= part.floor || part.life <= 0) {
        part.life = 0;
        const { d, offset } = course.route.project(
          part.pos.x,
          part.pos.z,
          part.near,
        );
        part.pos.y = course.ground(d, offset) + part.size * 0.26;
      }
      const r = part.size;
      transform.makeScale(r, r * 0.59, r * 0.85).setPosition(part.pos);
      mesh.setMatrixAt(i, transform);
      moved = true;
    }
    if (moved) mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    mesh,
    eject,
    update,
    reset() {
      mesh.count = next = 0;
    },
  };
}

export function createTracks(course, biome) {
  const geometry = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(capacity * 12), 3);
  const colors = new T.BufferAttribute(new Uint8Array(capacity * 16), 4, true);
  const uv = new T.BufferAttribute(new Float32Array(capacity * 8), 2);
  const indices = new Uint16Array(capacity * 6);
  for (let i = 0; i < capacity; i++) {
    const j = i * 4;
    indices.set([j, j + 1, j + 2, j + 2, j + 1, j + 3], i * 6);
    uv.array.set([0, 0, 1, 0, 0, 1, 1, 1], i * 8);
  }
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  geometry.setAttribute("position", positions.setUsage(T.DynamicDrawUsage));
  geometry.setAttribute("color", colors.setUsage(T.DynamicDrawUsage));
  geometry.setAttribute("uv", uv);
  const color = new T.Color(looseColor[biome]);
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  material.forceSinglePass = true;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying float trackU;\n" +
      shader.vertexShader.replace(
        "#include <uv_vertex>",
        "#include <uv_vertex>\n trackU=uv.x;",
      );
    shader.fragmentShader =
      "varying float trackU;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
        #include <color_fragment>
        float edge=min(trackU,1.-trackU);
        diffuseColor.a*=smoothstep(.0,.14,edge)*(.8+.2*sin(trackU*23.));
      `,
      );
  };
  const tracks = new T.Mesh(geometry, material);
  tracks.frustumCulled = false;
  tracks.renderOrder = 1;
  tracks.name = "Tyre marks";
  const gravel = makeGravel(course, biome);
  gravel.mesh.name = "Scattered gravel";
  const previous = [null, null];
  let next;
  function reset() {
    previous.fill(null);
    next = 0;
    geometry.setDrawRange(0, 0);
    positions.clearUpdateRanges();
    colors.clearUpdateRanges();
    gravel.reset();
  }
  reset();

  function segment(a, b, opacity) {
    const index = next++ % capacity;
    const start = index * 4;
    positions.setXYZ(start, a.leftX, a.y, a.leftZ);
    positions.setXYZ(start + 1, a.rightX, a.y, a.rightZ);
    positions.setXYZ(start + 2, b.leftX, b.y, b.leftZ);
    positions.setXYZ(start + 3, b.rightX, b.y, b.rightZ);
    for (let i = 0; i < 4; i++)
      colors.setXYZW(start + i, color.r, color.g, color.b, opacity);
    positions.addUpdateRange(start * 3, 12);
    colors.addUpdateRange(start * 4, 16);
    positions.needsUpdate = colors.needsUpdate = true;
    geometry.setDrawRange(0, Math.min(next, capacity) * 6);
  }
  function update(dt, body, water) {
    gravel.update(dt);
    if (
      !course.route ||
      !body.corners ||
      body.airborne ||
      water ||
      Math.abs(body.v) < 1.8
    ) {
      previous.fill(null);
      return;
    }
    for (const wheel of body.corners) {
      if (wheel.z <= 0) continue;
      const side = wheel.x > 0 ? 1 : 0;
      const skid = Math.min(
        1,
        Math.max(
          body.rearLock || 0,
          Math.abs(body.slip) * 3.1,
          Math.abs(wheel.slipRatio ?? wheel.spin ?? 0),
        ),
      );
      const loose = biome !== 1 || wheel.surface === "Verge";
      if (wheel.contact < 0.24 || (!loose && skid < 0.27)) {
        previous[side] = null;
        continue;
      }
      const p = course.route.point(wheel.d, wheel.X);
      const old = previous[side];
      const dist = old ? Math.hypot(p.x - old.x, p.z - old.z) : Infinity;
      if (dist < 0.36) continue;
      // Use actual direction of travel, so a sideways slide still draws a
      // continuous strip rather than laying down disconnected tyre stamps.
      const linked = dist < 6;
      const direction = Math.sign(body.v);
      const dx = linked
        ? (-direction * (p.z - old.z)) / dist
        : Math.cos(body.angle);
      const dz = linked
        ? (direction * (p.x - old.x)) / dist
        : -Math.sin(body.angle);
      const w = 0.136 + 0.058 * skid;
      const now = {
        x: p.x,
        z: p.z,
        y: (wheel.ground ?? wheel.floor) + 0.016,
        leftX: p.x - dx * w,
        leftZ: p.z - dz * w,
        rightX: p.x + dx * w,
        rightZ: p.z + dz * w,
      };
      if (linked) {
        const opacity = loose
          ? 0.22 + 0.46 * skid + (wheel.rut ?? 0) * 6
          : 0.77 * skid;
        segment(old, now, opacity);
        if (
          loose &&
          (skid > 0.27 || Math.random() < 0.12 + (wheel.loose ?? 0.3) * 0.6)
        ) {
          const s = side ? 1 : -1;
          gravel.eject(
            p.x,
            now.y,
            p.z,
            { x: dx * s, z: dz * s },
            skid,
            wheel.d,
          );
        }
      }
      previous[side] = now;
    }
  }
  return { objects: [tracks, gravel.mesh], update, reset };
}
