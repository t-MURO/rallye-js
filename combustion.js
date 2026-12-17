// A 512-sample four-stroke cycle at 24 kHz corresponds to 5,625 rpm.
// Different collector lengths delay each cylinder's exhaust pulse. A short
// echo and a damped ring model the return wave from the other end of the pipe.
// Parameters are sound design settings, in samples, not measured geometry.
export const historicSounds = {
  stratos: {
    body: 295,
    collector: [0, 8, -2, 7, 0, 9],
    pipe: 45,
    rasp: 0.88,
    whistle: 0,
    flutter: 0,
    pops: 0.14,
  },
  "037": {
    body: 352,
    collector: [0, 5, -4, 4],
    pipe: 36,
    rasp: 0.81,
    whistle: 0,
    flutter: 0,
    pops: 0.23,
    blower: 9.4,
  },
  205: {
    body: 240,
    collector: [0, 5, 8, 2],
    pipe: 49,
    rasp: 0.71,
    whistle: 2560,
    flutter: 18,
    pops: 0.74,
  },
  rs200: {
    body: 367,
    collector: [0, 9, -3, 3],
    pipe: 40,
    rasp: 0.76,
    whistle: 2890,
    flutter: 14,
    pops: 0.8,
  },
  s4: {
    body: 216,
    collector: [0, 3, -2, 1],
    pipe: 52,
    rasp: 0.85,
    whistle: 2080,
    flutter: 21,
    pops: 0.79,
    blower: 10.2,
  },
  integrale: {
    body: 193,
    collector: [0, 2, 5, -2],
    pipe: 58,
    rasp: 0.57,
    whistle: 2360,
    flutter: 16,
    pops: 0.52,
  },
  celica: {
    body: 340,
    collector: [0, 6, -3, 4],
    pipe: 56,
    rasp: 0.55,
    whistle: 2100,
    flutter: 15,
    pops: 0.44,
  },
  escort: {
    body: 408,
    collector: [0, 9, 6, -4],
    pipe: 50,
    rasp: 0.74,
    whistle: 2610,
    flutter: 22,
    pops: 0.75,
  },
  206: {
    body: 428,
    collector: [0, -2, 4, 0],
    pipe: 43,
    rasp: 0.67,
    whistle: 2150,
    flutter: 16,
    pops: 0.68,
  },
  focus: {
    body: 228,
    collector: [0, -3, 5, 1],
    pipe: 62,
    rasp: 0.68,
    whistle: 2430,
    flutter: 18,
    pops: 0.89,
  },
  xsara: {
    body: 183,
    collector: [0, 1, -1, 2],
    pipe: 54,
    rasp: 0.48,
    whistle: 1780,
    flutter: 13,
    pops: 0.76,
  },
};
const frames = 60 * 512;
export function exhaustLayer(profile, layer) {
  const { collector, pipe, rasp, blower } = profile;
  const count = collector.length;
  const raw = new Float32Array(frames);
  let seed = pipe * 193 + layer * 11;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  }
  const load = layer / 4;
  const attack = 1.4 + (1 - load) * 1.5;
  for (let i = 0; i < 60 * count; i++) {
    const cylinder = i % count;
    const strength =
      (1 + noise() * (0.21 - 0.11 * load)) * (cylinder % 2 ? 0.89 : 1);
    const begin = Math.round(
      frames +
        (i * 512) / count +
        collector[cylinder] +
        noise() * (3 - load * 2),
    );
    const resonance = pipe * (0.95 + 0.04 * noise() + 0.18 * load);
    for (let j = 0; j < 210; j++) {
      const ramp = 1 - Math.exp(-j / attack);
      const pulse = Math.exp(-j / (11 + load * 6)) - 0.38 * Math.exp(-j / 41);
      const ring = Math.sin((2 * Math.PI * j) / resonance) * Math.exp(-j / 47);
      const hiss = noise() * rasp * (0.14 + 0.26 * load) * Math.exp(-j / 24);
      const pressure = strength * ramp * (pulse + 0.27 * ring + hiss);
      const n = (begin + j) % frames;
      raw[n] += pressure;
      raw[(n + pipe) % frames] -= 0.48 * pressure;
      raw[(n + pipe * 2) % frames] += 0.24 * pressure;
    }
  }
  let mean = 0;
  // The straight-cut blower drive follows crank speed even before the
  // turbo takes over. Use a whole number of periods to keep the loop clean.
  const teeth = blower ? Math.round(120 * blower) : 0;
  for (let i = 0; i < frames; i++) {
    const whine = teeth
      ? Math.sin((i * 2 * Math.PI * teeth) / frames) * (0.018 + 0.043 * load)
      : 0;
    raw[i] = Math.tanh((3.75 + 1.6 * load) * raw[i]) + whine;
    mean += raw[i] / frames;
  }
  for (let i = 0; i < frames; i++) raw[i] = (raw[i] - mean) * 0.86;
  return raw;
}

export function synthBank(ctx, profile) {
  return Array.from({ length: 5 }, (_, i) => {
    const buffer = ctx.createBuffer(1, frames, 24000);
    buffer.copyToChannel(exhaustLayer(profile, i), 0);
    return buffer;
  });
}
