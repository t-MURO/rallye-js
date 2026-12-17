// One output per device. Keep normal levels linear and round off peaks
// when an impact and a spoken consonant happen at the same instant.
const outputs = new WeakMap();
export function outputFor(ctx) {
  if (!outputs.has(ctx)) {
    const limiter = ctx.createWaveShaper();
    limiter.curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = i / 2048 - 1;
      const t = Math.abs(x) - 0.72;
      return t <= 0 ? x : Math.sign(x) * (0.72 + 0.26 * Math.tanh(t / 0.26));
    });
    limiter.connect(ctx.destination);
    outputs.set(ctx, limiter);
  }
  return outputs.get(ctx);
}
