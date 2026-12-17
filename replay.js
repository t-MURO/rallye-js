import { ghostTargets } from "./split-targets.js";
import * as T from "three";

import { encode, decode, routeSignature } from "./trace.js";
import { loadGhost, saveGhost } from "./ghost-store.js";

// Reuse model geometry without cloning cockpit cameras, textures or userData.
function ghostCar(car) {
  const tint = new T.MeshBasicMaterial({
    color: 0x70eaff,
    transparent: true,
    opacity: 0.32,
    depthWrite: true,
  });
  const group = new T.Group();
  car.updateMatrixWorld(true);
  const inverse = car.matrixWorld.clone().invert();
  car.traverse((part) => {
    if (
      !part.isMesh ||
      part.isInstancedMesh ||
      part.name === "Windshield effects" ||
      !part.visible
    )
      return;
    for (
      let parent = part.parent;
      parent && parent !== car;
      parent = parent.parent
    ) {
      if (!parent.visible || parent.name === "Driver gloves") return;
    }
    const mesh = new T.Mesh(part.geometry, tint);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.multiplyMatrices(inverse, part.matrixWorld);
    group.add(mesh);
  });
  group.scale.copy(car.scale);
  group.visible = false;
  return { group, tint };
}

function pose(samples, time, model, route, wheels) {
  let low = 0,
    high = samples.length - 1;
  while (high - low > 1) {
    const mid = (high + low) >> 1;
    if (samples[mid].time > time) high = mid;
    else low = mid;
  }
  const a = samples[low],
    b = samples[high];
  // Hold a recovery in place through a time penalty rather than sliding
  // sideways from a bank into the road over three seconds.
  const span = b.time - a.time;
  const f =
    span > 0.4
      ? Number(time >= b.time)
      : span
        ? T.MathUtils.clamp((time - a.time) / span, 0, 1)
        : 0;
  const mix = (k) => T.MathUtils.lerp(a[k], b[k], f);
  const d = mix("d"),
    X = mix("X");
  const point = route?.point(d, X) ?? { x: X, z: -d };
  model.position.set(point.x, mix("height") + 0.012, point.z);
  const turn = b.angle - a.angle;
  const heading = a.angle + Math.atan2(Math.sin(turn), Math.cos(turn)) * f;
  model.rotation.set(mix("pitch"), heading, mix("roll"), "YXZ");
  if (wheels) {
    wheels.forEach((wheel, i) => {
      wheel.position.y = T.MathUtils.lerp(a.wheelY[i], b.wheelY[i], f);
      wheel.rotation.x = T.MathUtils.lerp(a.spin[i], b.spin[i], f);
      if (wheel.position.z < 0) wheel.rotation.y = mix("steer") * 0.38;
    });
    model.userData.driver?.update(false, mix("steer"), mix("v"));
  }
  return { d, X, angle: heading, time, v: wheels ? mix("v") : 0 };
}

function celebration(course) {
  const count = 240;
  const pieces = new T.InstancedMesh(
    new T.PlaneGeometry(0.075, 0.16),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    count,
  );
  pieces.frustumCulled = false;
  const gate = course.route?.point(course.len) ?? {
    x: course.x(course.len),
    z: -course.len,
  };
  pieces.position.set(gate.x, course.y(course.len), gate.z);
  pieces.rotation.y = course.yaw(course.len);
  const palette = [0xff492d, 0xffdb14, 0xffffff, 0x68d8ff];
  const seeds = Array.from({ length: count }, (_, i) => {
    pieces.setColorAt(i, new T.Color(palette[i % palette.length]));
    return {
      side: i % 2 ? 1 : -1,
      delay: Math.random() * 0.35,
      speed: 2 + Math.random() * 5,
      up: 5 + Math.random() * 4,
      z: Math.random() * 7 - 3.5,
    };
  });
  const piece = new T.Object3D();
  course.scene.add(pieces);
  return {
    show(t) {
      pieces.visible = t >= 0;
      if (t < 0) return;
      seeds.forEach(({ side, delay, speed, up, z }, i) => {
        const age = t - delay;
        piece.position.set(
          side * (4.4 - speed * age),
          0.5 + up * age - 4.9 * age * age,
          z * age,
        );
        piece.scale.setScalar(age < 0 || piece.position.y < 0 ? 0 : 1);
        piece.rotation.set(i + age * 7, i * 3 + age * 5, age * 9);
        piece.updateMatrix();
        pieces.setMatrixAt(i, piece.matrix);
      });
      pieces.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      pieces.removeFromParent();
      pieces.dispose();
      pieces.geometry.dispose();
      pieces.material.dispose();
    },
  };
}

export function createReplay(course, car, recordKey, opponent) {
  const key = "rallye-ghost-" + recordKey;
  const signature = routeSignature(course);
  let best = [],
    encoded;
  if (opponent?.signature === signature) best = decode(opponent.trace);
  else
    loadGhost(key, signature, decode, (samples) => {
      best = samples;
    });
  const samples = [],
    wheels = car.userData.wheels;
  let rival,
    party,
    backup,
    highlight = 0,
    score = -Infinity,
    playback;
  function record(time, body) {
    const { X, d, height, angle, pitch, roll, v, steer } = body;
    if (samples.length && time - samples.at(-1).time < 0.049 && d < course.len)
      return;
    const spin = wheels.map((wheel) => wheel.rotation.x);
    samples.push({
      time,
      X,
      d,
      height,
      angle,
      pitch,
      roll,
      v,
      steer,
      spin,
      slip: body.slip,
      gear: body.gear,
      brake: body.brakeInput,
      brakeTemp: body.corners?.reduce(
        (max, w) => Math.max(max, w.brakeTemp),
        0,
      ),
      wheelY: wheels.map((w) => w.position.y),
    });
    if (d > 40 && d < course.len - 260) {
      const current =
        Math.abs(v) *
        (0.5 + Math.abs(body.slip) + Math.abs(roll) + (body.airborne ? 1 : 0));
      if (current > score) {
        score = current;
        highlight = time;
      }
    }
  }

  function ghost(time, visible) {
    if (!visible || !best.length || time > best.at(-1).time) {
      if (rival) rival.group.visible = false;
      return;
    }
    if (!rival) {
      rival = ghostCar(car);
      course.scene.add(rival.group);
    }
    pose(best, time, rival.group, course.route);
    const distance = rival.group.position.distanceTo(car.position);
    rival.group.visible = distance > 2.5 && distance < 140;
    rival.tint.opacity = 0.36 * T.MathUtils.smoothstep(distance, 2.5, 5);
  }
  function trace() {
    return (encoded ??= encode(samples));
  }
  function finish(isBest) {
    ghost(0, false);
    if (isBest && samples.length >= 2) {
      return saveGhost(key, {
        signature,
        trace: trace(),
        time: samples.at(-1).time,
      });
    }
  }

  function restore() {
    party?.show(-1);
    if (!backup) return;
    car.position.copy(backup.position);
    car.rotation.copy(backup.rotation);
    car.visible = backup.visible;
    wheels.forEach((wheel, i) => {
      wheel.position.copy(backup.wheels[i].position);
      wheel.rotation.copy(backup.wheels[i].rotation);
    });
    const { camera } = backup;
    camera.position.copy(backup.cameraPosition);
    camera.quaternion.copy(backup.cameraRotation);
    camera.fov = backup.fov;
    camera.updateProjectionMatrix();
    car.updateMatrixWorld(true);
    backup = null;
  }

  function play(elapsed, camera, seek) {
    if (elapsed >= 10 || !samples.length) {
      restore();
      return false;
    }
    if (!backup) {
      backup = {
        position: car.position.clone(),
        rotation: car.rotation.clone(),
        visible: car.visible,
        wheels: wheels.map((w) => ({
          position: w.position.clone(),
          rotation: w.rotation.clone(),
        })),
        camera,
        cameraPosition: camera.position.clone(),
        cameraRotation: camera.quaternion.clone(),
        fov: camera.fov,
      };
    }
    const end = samples.at(-1).time;
    const first = elapsed < 3.5,
      last = elapsed >= 7;
    const time =
      seek ??
      (first
        ? Math.max(0, highlight - 1.6) + elapsed
        : last
          ? end - (10 - elapsed) * 0.31
          : end - 4.43 + (elapsed - 3.5));
    car.visible = true;
    playback = pose(
      samples,
      Math.min(end, Math.max(0, time)),
      car,
      course.route,
      wheels,
    );
    car.updateMatrixWorld(true);
    const { x, y, z } = car.position;
    const heading = car.rotation.y;
    const azimuth = first
      ? -0.95 + elapsed * 0.25
      : last
        ? Math.PI - (elapsed - 7) * 0.26
        : 0.48;
    const radius = first ? 6.8 : last ? 6.3 : 9.5;
    const cx = x + Math.sin(heading + azimuth) * radius,
      cz = z + Math.cos(heading + azimuth) * radius;
    const eye = course.route?.project(cx, cz, playback.d) ?? {
      d: -cz,
      offset: cx - course.x(-cz),
    };
    const limit = (course.halfWidth?.(eye.d) ?? 4.35) - 0.24;
    const lane = T.MathUtils.clamp(eye.offset, -limit, limit);
    const target = course.route?.point(eye.d, lane) ?? {
      x: course.x(eye.d) + lane,
      z: cz,
    };
    const ground = course.ground(eye.d, lane);
    camera.position.set(
      target.x,
      Math.max(
        ground + 0.75,
        y +
          (first
            ? 1.25 + elapsed * 0.55
            : last
              ? 2.3 - (elapsed - 7) * 0.35
              : 3.4),
      ),
      target.z,
    );
    camera.lookAt(x, y + 0.8, z);
    camera.fov = (camera.aspect < 1 ? 76 : 49) + (last ? 3 : 0);
    camera.updateProjectionMatrix();
    course.dome.position.copy(camera.position);
    course.mountains.position.copy(camera.position);
    course.sun.position.set(x - 22, y + 30, z - 16);
    course.sun.target.position.set(x, y, z);
    if (last && !party) party = celebration(course);
    party?.show(elapsed - 8.95);
    return true;
  }
  function dispose() {
    restore();
    rival?.group.removeFromParent();
    rival?.tint.dispose();
    party?.dispose();
  }
  return {
    record,
    trace,
    ghost,
    finish,
    play,
    restore,
    dispose,
    signature,
    opponentSplits:
      opponent?.signature === signature ? ghostTargets(best, course.len) : null,
    get samples() {
      return samples;
    },
    get duration() {
      return samples.at(-1)?.time ?? 0;
    },
    get playback() {
      return playback;
    },
  };
}
