import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Position and rotation of the silvered inserts in the Blender body models.
// Coordinates are in metres in the exported car frame (+Y up, +Z rear).
const fittings = [
  {
    center: [0, 1.267, -0.329],
    side: [0.935, 1.073, -0.484, 0.13, 0.069, 0.25, 0.29],
  },
  {
    center: [0, 1.206, -0.369],
    side: [0.943, 0.992, -0.493, 0.13, 0.069, 0, 0],
    shell: true,
  },
  {
    center: [0, 1.272, -0.346],
    side: [0.917, 1.04, -0.537, 0.142, 0.076, -0.2, 0],
  },
  {
    center: [0, 1.259, -0.369],
    side: [0.914, 1.04, -0.597, 0.117, 0.12, 0.15, 0.21],
  },
];

// Reuse one wide rear view. Each wing mirror samples the outer portion on
// its own side, while the interior mirror shows the road immediately behind.
export function createMirrors(car, cockpit, profile) {
  const fitting = typeof profile === "number" ? fittings[profile] : profile;
  const target = new T.WebGLRenderTarget(512, 144);
  const rear = new T.PerspectiveCamera(
    34,
    target.width / target.height,
    0.1,
    850,
  );
  const mirrors = new T.Group();
  mirrors.name = "Live mirrors";
  cockpit.add(mirrors);
  const mirror = new T.MeshBasicMaterial({
    map: target.texture,
    color: 0xe9f3fb,
    toneMapped: false,
  });
  function glass(name, width, height, center, coverage) {
    const geometry = new T.PlaneGeometry(width, height);
    const uv = geometry.attributes.uv;
    const vertical = Math.min(1, (coverage * rear.aspect * height) / width);
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        center + (0.5 - uv.getX(i)) * coverage,
        0.5 + (uv.getY(i) - 0.5) * vertical,
      );
    const pane = new T.Mesh(geometry, mirror);
    pane.name = name;
    mirrors.add(pane);
    return pane;
  }
  const [mainWidth, mainHeight] = fitting.size ?? [0.202, 0.054];
  const main = glass("Rear view", mainWidth, mainHeight, 0.5, 0.68);
  main.position.set(...fitting.center);
  if (!fitting.shell) {
    // The Audi has its original centre housing. On the other shells, pivot
    // a slim housing down from the existing front roof cross tube.
    const plastic = new T.MeshStandardMaterial({
      color: 0x171719,
      roughness: 0.72,
    });
    const housing = new T.Mesh(
      new RoundedBoxGeometry(
        mainWidth + 0.02,
        mainHeight + 0.017,
        0.024,
        2,
        0.009,
      ),
      plastic,
    );
    housing.position.copy(main.position);
    housing.position.z -= 0.013;
    const pivot = new T.Vector3(...(fitting.pivot ?? [0, 1.34, -0.16]));
    const socket = housing.position.clone();
    socket.y += mainHeight / 2 + 0.004;
    const stem = new T.Mesh(
      new T.CylinderGeometry(0.005, 0.007, pivot.distanceTo(socket), 8),
      plastic,
    );
    stem.position.lerpVectors(socket, pivot, 0.5);
    stem.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      pivot.sub(socket).normalize(),
    );
    mirrors.add(housing, stem);
  }
  for (const sign of fitting.side ? [-1, 1] : []) {
    const [x, y, z, width, height, yaw, roll, pitch = 0] = fitting.side;
    const pane = glass(
      sign < 0 ? "Left mirror" : "Right mirror",
      width,
      height,
      0.5 - sign * 0.3,
      0.26,
    );
    pane.position.set(sign * x, y, z);
    pane.rotation.set(pitch, sign * yaw, sign * roll, "YZX");
    pane.translateZ(0.0075);
  }
  let last = -Infinity;
  mirrors.visible = false;
  return {
    show(inside) {
      if (inside && !mirrors.visible) last = -Infinity;
      mirrors.visible = inside;
    },
    render(renderer, world) {
      const now = performance.now();
      if (!mirrors.visible || now - last < 50) return;
      last = now;
      rear.position.set(0, 1.21, 1.96).applyMatrix4(car.matrixWorld);
      car.getWorldQuaternion(rear.quaternion);
      rear.rotateY(Math.PI);
      rear.rotateX(-0.082);
      const previous = renderer.getRenderTarget();
      const shadows = renderer.shadowMap.autoUpdate;
      const visible = car.visible;
      try {
        renderer.shadowMap.autoUpdate = false;
        car.visible = false;
        renderer.setRenderTarget(target);
        renderer.render(world, rear);
      } finally {
        renderer.setRenderTarget(previous);
        renderer.shadowMap.autoUpdate = shadows;
        car.visible = visible;
      }
    },
  };
}
