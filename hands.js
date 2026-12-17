import { Euler, Group, Quaternion, Vector3 } from "three";
import { handAnchors, movingControl } from "./cockpit-controls.js";
import { racingGloves } from "./racing-gloves.js";

const axis = new Vector3(0, 0, 1);
const clamp = (x) => Math.min(1, Math.max(0, x));
function ease(x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}

// An H-pattern gate stays in the selected detent. The sequential handle and
// the S10's fixed shift paddle spring back to centre after the stroke.
function gate(gear, out) {
  if (gear < 0) return out.set(0.12, 0, -0.158);
  const lane = Math.floor((gear - 1) / 2) - 1;
  return out.set(gear % 2 ? -0.095 : 0.095, 0, -0.092 * lane);
}

export function createHands(car, scene, index, config = handAnchors[index]) {
  const wheel = scene.getObjectByName("Steering");
  if (!config || !wheel) return { update() {} };
  const shifter = movingControl(scene, config.shifter, "Moving selector");
  const brake = movingControl(scene, config.brake, "Moving handbrake");
  const hands = new Group();
  hands.name = "Driver gloves";
  hands.visible = false;
  car.add(hands);
  const pairs = racingGloves(config);
  for (const { glove, arm } of pairs) hands.add(glove, arm);
  const rake = -Math.atan(config.rake);
  const rest = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), rake);
  const column = new Vector3(0, config.rake, 1).normalize();
  const turn = new Quaternion(),
    goal = new Quaternion();
  const selectorPose = new Quaternion().setFromEuler(
    new Euler(-0.16, -0.86, 0.09, "YXZ"),
  );
  const brakePose = new Quaternion().setFromEuler(
    new Euler(config.brake.pull >= 0.28 ? -0.91 : -0.32, -1.02, 0.05, "YXZ"),
  );
  const destination = new Vector3(),
    wrist = new Vector3(),
    elbow = new Vector3(),
    dir = new Vector3();
  const start = new Vector3(),
    end = new Vector3();
  const pattern = config.shifter.pattern;
  let previous,
    elapsed = 1,
    brakeReach = 0,
    direction = 1;

  function update(inside, body, dt = 0, showHands = true) {
    hands.visible = !!(inside && showHands && body);
    if (!body) return;
    const gear = body.gear ?? 1;
    const delta = Math.min(0.1, Math.max(0, dt));
    if (previous !== gear) {
      direction = Math.sign(gear - previous) || 1;
      elapsed = previous === undefined || !inside ? 1 : 0;
      start.set(shifter.pivot.rotation.x, 0, shifter.pivot.rotation.z);
      gate(gear, end);
      previous = gear;
    }
    elapsed += delta;
    const press = body.pressure ?? 0;
    brakeReach = clamp(brakeReach + delta * (press > 0.02 ? 7.4 : -6.2));
    const hold = ease(brakeReach);
    brake.pivot.rotation.x =
      config.brake.pull * press * ease((brakeReach - 0.58) / 0.42);
    const paddle = pattern === "paddle";
    const phase = elapsed / (paddle ? 0.235 : 0.405);
    const reach = ease(phase / 0.36) * ease((1 - phase) / 0.36);
    const stroke = ease((phase - 0.33) / 0.34);
    if (pattern === "gate") {
      const x =
        start.x * (1 - ease((phase - 0.33) / 0.15)) +
        end.x * ease((phase - 0.52) / 0.15);
      shifter.pivot.rotation.set(x, 0, start.z + (end.z - start.z) * stroke);
    } else {
      const travel = direction * Math.sin(Math.PI * stroke);
      if (paddle) shifter.pivot.rotation.y = -0.08 * travel;
      else shifter.pivot.rotation.x = 0.135 * travel;
    }
    if (!hands.visible) return;

    const q = wheel.quaternion;
    const spin = 2 * Math.atan2(q.y * column.y + q.z * column.z, q.w);
    // At full lock the lower hand feeds the rim through the fingers so the
    // forearms never need to cross in front of the instrument cluster.
    const extra = Math.max(0, Math.abs(spin) - 1.04);
    const angle = extra
      ? Math.sign(spin) * (1.04 + 0.29 * Math.tanh(extra / 0.29))
      : spin;
    for (const { glove, arm, side } of pairs) {
      const grip = angle + side * 0.215;
      turn.setFromAxisAngle(axis, grip);
      glove.quaternion.copy(rest).multiply(turn);
      glove.position
        .set(side * config.radius, 0, 0)
        .applyQuaternion(glove.quaternion)
        .add(wheel.position);
      if (side === 1) {
        const shift = reach * (1 - hold);
        if (shift > 0) {
          if (paddle) {
            goal.copy(rest).multiply(turn.setFromAxisAngle(axis, 0.19));
            destination
              .set(config.radius, 0, 0)
              .applyQuaternion(goal)
              .add(wheel.position);
          } else {
            shifter.target(destination);
            goal.copy(selectorPose);
          }
          glove.position.lerp(destination, shift);
          // The paddle is reachable with two fingers from the rim.
          // Only lift the hand clear of the wheel on a larger reach.
          const lift = paddle ? ease(Math.abs(angle)) * 0.044 : 0.075;
          glove.position.z += lift * 4 * shift * (1 - shift);
          glove.quaternion.slerp(goal, shift);
        }
        if (hold > 0) {
          brake.target(destination);
          glove.position.lerp(destination, hold);
          glove.position.z += 0.081 * 4 * hold * (1 - hold);
          glove.quaternion.slerp(brakePose, hold);
        }
        glove.morphTargetInfluences[0] = Math.max(
          4 * hold * (1 - hold),
          paddle ? 0 : 4 * shift * (1 - shift),
        );
        glove.morphTargetInfluences[1] = paddle
          ? shift * (1 - glove.morphTargetInfluences[0])
          : 0;
      }
      wrist
        .set(side * 0.018, -0.016, 0.067)
        .applyQuaternion(glove.quaternion)
        .add(glove.position);
      elbow.set(
        wheel.position.x + side * 0.223,
        wheel.position.y - 0.195,
        0.082,
      );
      dir.subVectors(elbow, wrist);
      arm.scale.z = dir.length();
      arm.position.copy(wrist);
      arm.quaternion.setFromUnitVectors(axis, dir.normalize());
    }
  }
  return { update };
}
