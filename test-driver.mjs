// Used only by Playwright and the standalone driving checks. This file is
// never imported by the game. Follow the road using steering and pedals.
export function driveLine(course, body, inputs) {
  const { d, X, v, angle } = body;
  const look = Math.max(4.5, v * 0.56);
  const a = course.route.point(d, X);
  const b = course.route.point(d + look);
  const bearing = Math.atan2(a.x - b.x, a.z - b.z);
  const diff = bearing - angle;
  const turn = Math.atan2(Math.sin(diff), Math.cos(diff));
  inputs.axis = Math.max(-1, Math.min(1, turn * 4.4));
  let speed = 26;
  for (let t = 0; t <= 60; t += 5) {
    const bend = Math.abs(course.yaw(d + t + 5) - course.yaw(d + t - 5)) / 10;
    const grip = course.grip * (course.onIce?.(d + t) ? 0.48 : 1);
    const corner = Math.max(6, Math.sqrt((9.4 * grip) / Math.max(bend, 0.001)));
    speed = Math.min(
      speed,
      Math.sqrt(corner * corner + 12 * grip * Math.max(0, t - 6)),
    );
  }
  inputs.throttle = Math.max(0, Math.min(1, (speed - v) * 0.8));
  inputs.brake = Math.max(0, Math.min(0.9, (v - speed - 0.3) * 0.65));
}
