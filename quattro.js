import * as T from "three";

export function quattroDriver(car, scene) {
  const wheel = scene.getObjectByName("Steering"),
    rev = scene.getObjectByName("RevNeedle"),
    speedo = scene.getObjectByName("SpeedNeedle");
  const column = new T.Vector3(0, 0.338, 1).normalize();
  const rear = new T.PerspectiveCamera(26, 3.64, 0.1, 850);
  const target = new T.WebGLRenderTarget(384, 106);
  const screen = new T.Mesh(
    new T.PlaneGeometry(0.202, 0.054),
    new T.MeshBasicMaterial({ map: target.texture }),
  );
  screen.position.set(0, 1.206, -0.369);
  screen.scale.x = -1;
  screen.material.side = T.DoubleSide;
  car.add(screen);
  let mirrorTime = -Infinity;
  const driver = {
    eye: new T.Vector3(-0.355, 1.147, 0.198),
    mirror(renderer, world) {
      const now = performance.now();
      if (now - mirrorTime < 50) return;
      mirrorTime = now;
      rear.position.set(0, 1.24, 1.99).applyMatrix4(car.matrixWorld);
      rear.quaternion.copy(car.quaternion);
      rear.rotateY(Math.PI);
      rear.rotateX(-0.078);
      const previous = renderer.getRenderTarget();
      const shadows = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      car.visible = false;
      renderer.setRenderTarget(target);
      renderer.render(world, rear);
      renderer.setRenderTarget(previous);
      renderer.shadowMap.autoUpdate = shadows;
      car.visible = true;
    },
    update(inside, steer, v) {
      screen.visible = inside;
      wheel.quaternion.setFromAxisAngle(column, steer * 1.95);
      speedo.rotation.z = -Math.min(1, (Math.abs(v) * 3.6) / 200) * 4.6775;
      rev.rotation.z =
        -4.6775 * (0.13 + 0.83 * Math.min(1, (Math.abs(v) % 9) / 9));
    },
  };
  return driver;
}
