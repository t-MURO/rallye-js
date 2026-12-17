// Include the actual road profile so that an old best cannot cut across a
// redesigned corner. Format revisions also invalidate incompatible recordings.
export function routeSignature(course) {
  let hash = 2166136261;
  for (let d = 0; d <= course.len; d += 2) {
    const x = course.x(d);
    const heading = course.route?.yaw(d) ?? 0;
    for (const value of [
      x,
      heading * 100,
      course.ground(d, x),
      course.ground(d, x + 1),
    ]) {
      hash = Math.imul(hash ^ Math.round(value * 100), 16777619);
    }
  }
  return "2:" + course.len + ":" + (hash >>> 0);
}

// A ghost stores 10 poses per second. Each 20-byte pose has a millisecond
// timestamp, centimetre progress, lateral offset and height, and milliradian rotation.
const sampleBytes = 20;
export function encode(samples) {
  const count = Math.floor(samples.length / 2) + 1;
  const buffer = new ArrayBuffer(count * sampleBytes),
    data = new DataView(buffer);
  for (let i = 0; i < count; i++) {
    const { time, X, d, height, pitch, angle, roll } =
      samples[i === count - 1 ? samples.length - 1 : i * 2];
    const p = i * sampleBytes;
    data.setUint32(p, Math.round(time * 1000));
    data.setInt32(p + 4, Math.round(d * 100));
    data.setInt16(p + 8, Math.round(X * 100));
    data.setInt32(p + 10, Math.round(height * 100));
    data.setInt16(p + 14, Math.round(pitch * 1000));
    data.setInt16(
      p + 16,
      Math.round(Math.atan2(Math.sin(angle), Math.cos(angle)) * 1000),
    );
    data.setInt16(p + 18, Math.round(roll * 1000));
  }
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}

export function decode(source) {
  const bytes = Uint8Array.from(atob(source), (ch) => ch.charCodeAt(0));
  if (!bytes.length || bytes.length % sampleBytes) return [];
  const data = new DataView(bytes.buffer),
    samples = [];
  for (let p = 0; p < bytes.length; p += sampleBytes) {
    const time = data.getUint32(p) / 1000;
    if (samples.length && samples.at(-1).time > time) return [];
    samples.push({
      time,
      d: data.getInt32(p + 4) / 100,
      X: data.getInt16(p + 8) / 100,
      height: data.getInt32(p + 10) / 100,
      pitch: data.getInt16(p + 14) / 1000,
      angle: data.getInt16(p + 16) / 1000,
      roll: data.getInt16(p + 18) / 1000,
    });
  }
  return samples;
}
