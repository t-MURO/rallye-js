import { Vector3 } from "three";
export const views = ["Third person", "First person", "Hood", "Bumper"];

export function createRaceCamera(camera) {
  const offset = new Vector3();
  let chaseYaw, slope, lift;
  return {
    reset() {
      chaseYaw = undefined;
    },
    update(view, body, car, course, dt, fov) {
      const { X, d, v, angle, slip, pitch, height } = body;
      const driver = car.userData.driver;
      if (view === 0) {
        const blend = chaseYaw === undefined ? 1 : 1 - Math.exp(-dt * 11);
        const desired = angle + Math.sin(slip) * Math.sign(v) * 0.42;
        const baseline = course.y(d);
        const origin = course.route?.point(d, X) ?? { x: X, z: -d };
        const grade =
          (course.y(d + 2) - course.y(d - 2)) *
          0.25 *
          Math.cos(angle - (course.route?.yaw(d) ?? 0));
        chaseYaw ??= desired;
        const delta = desired - chaseYaw;
        chaseYaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * blend;
        slope =
          (slope ?? 0) * (1 - blend) + (grade * 0.8 + pitch * 0.2) * blend;
        lift = (lift ?? 0) * (1 - blend) + (height - baseline) * 0.58 * blend;
        const s = Math.sin(chaseYaw),
          c = Math.cos(chaseYaw);
        camera.position.set(
          origin.x + 6.85 * s,
          baseline + 2.82 + lift - 4 * slope,
          origin.z + 6.85 * c,
        );
        const eye = course.route?.project(
          camera.position.x,
          camera.position.z,
          d,
        ) ?? { d: -camera.position.z, offset: camera.position.x };
        // Stay just inside the rails when following a car round a tight bend.
        if (course.route) {
          const bound = Math.max(
            Math.abs(X),
            (course.halfWidth?.(eye.d) ?? 4.35) - 0.35,
          );
          if (Math.abs(eye.offset) > bound) {
            eye.offset = Math.sign(eye.offset) * bound;
            const p = course.route.point(eye.d, eye.offset);
            camera.position.x = p.x;
            camera.position.z = p.z;
          }
        }
        camera.position.y = Math.max(
          camera.position.y,
          course.ground(eye.d, eye.offset) + 0.9,
        );
        camera.lookAt(
          origin.x - 4 * s,
          baseline + 1.01 + lift + 4 * slope,
          origin.z - 4 * c,
        );
        camera.fov = 60 + Math.abs(v) * 0.15;
        return;
      }
      if (view === 1) {
        if (driver?.eye) offset.copy(driver.eye);
        else offset.set(-0.34, 1.23, 0.34);
        offset.y += (body.seatHeight ?? 0) / 100;
        offset.z -= (body.seatReach ?? 0) / 100;
        camera.position.copy(offset).applyMatrix4(car.matrixWorld);
        camera.fov = Math.min(105, fov + (camera.aspect < 1 ? 13 : 0));
      } else {
        const hood = view === 2;
        const nose = car.userData.footprint?.front ?? 2.24;
        const cowl = driver?.glass;
        if (hood)
          offset.set(
            0,
            cowl ? cowl[1] + 0.207 : 1.18,
            cowl ? -cowl[2] - 0.035 : -0.74,
          );
        else offset.set(0, 0.56, -nose - 0.18);
        camera.position.copy(offset).applyMatrix4(car.matrixWorld);
        camera.fov = hood ? 72 : 80;
      }
      camera.quaternion.copy(car.quaternion);
      camera.rotateX(view === 1 ? -0.145 : view === 2 ? -0.11 : -0.055);
    },
  };
}
