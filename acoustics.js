// Tooth counts are mix approximations. The gearbox follows the selected ratio
// and output shaft, while the differential responds to wheel-speed differences.
export function gearSound(spec, gear, speed, gearing, corners) {
  const ratio = gear < 0 ? spec.reverse : spec.gears[gear - 1];
  const wheelHz = Math.abs(speed) / (Math.PI * 2 * spec.radius);
  const shaft = (wheelHz * spec.finalDrive * gearing) / 100;
  const teeth = Math.round(44 / (1 + ratio));
  let scrub = 0,
    slip = 0,
    loose = 0;
  if (corners) {
    for (const w of corners) {
      const travel = Math.abs((w.treadSpeed ?? 0) - (w.roadSpeed ?? 0));
      scrub += travel * w.contact * 0.25;
      slip += Math.min(1, Math.abs(w.slipRatio)) * w.contact * 0.25;
      loose += w.loose * w.contact * 0.25;
    }
  }
  return {
    gearbox: Math.max(20, shaft * teeth * ratio),
    finalDrive: Math.max(20, shaft * 9 + scrub * 7),
    stress: Math.min(1, scrub / 4),
    slip,
    loose,
  };
}

// Fixed taps avoid the Doppler sweep caused by retuning delay time when
// entering a village. The voice and cockpit mechanisms never enter this bus.
const spaces = {
  open: [0.01, 0.008, 0.006, 0.002],
  forest: [0.037, 0.064, 0.046, 0.017],
  village: [0.14, 0.085, 0.045, 0.022],
  tunnel: [0.22, 0.17, 0.12, 0.075],
};
export function reflections(ctx, source, destination) {
  const taps = [0.027, 0.059, 0.104, 0.173].map((time, i) => {
    const delay = ctx.createDelay(0.2);
    delay.delayTime.value = time;
    const eq = ctx.createBiquadFilter();
    eq.type = "lowpass";
    eq.frequency.value = [3900, 2480, 1700, 1130][i];
    const pan = ctx.createStereoPanner();
    pan.pan.value = [-0.71, 0.64, -0.46, 0.47][i];
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source
      .connect(delay)
      .connect(eq)
      .connect(pan)
      .connect(gain)
      .connect(destination);
    return gain.gain;
  });
  let active, seated;
  return (time, inside, tunnel, village, forest) => {
    const space = tunnel
      ? spaces.tunnel
      : village
        ? spaces.village
        : forest
          ? spaces.forest
          : spaces.open;
    if (active === space && inside === seated) return;
    active = space;
    seated = inside;
    taps.forEach((g, i) =>
      g.setTargetAtTime(space[i] * (inside ? 0.47 : 1), time, 0.085),
    );
  };
}
