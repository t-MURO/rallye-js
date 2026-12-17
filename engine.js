import { historicSounds, synthBank } from "./combustion.js";
import { gearSound, reflections } from "./acoustics.js";
import { historic } from "./historic.js";
import { outputFor } from "./audio-output.js";
import { drivetrains } from "./drivetrain.js";

// Only decode the selected car, even in the single-file build.
const recordings = import.meta.glob(
  ["./sounds/*.wav", "!./sounds/codriver.wav", "!./sounds/rally-calls.wav"],
  {
    eager: true,
    query: "?inline",
    import: "default",
  },
);

// Tuning values describe the mix, not manufacturer specifications.
const profiles = [
  {
    bank: recordings["./sounds/impreza.wav"],
    body: 154,
    whistle: 1870,
    flutter: 13,
    pops: 0.47,
  },
  {
    bank: recordings["./sounds/quattro.wav"],
    body: 367,
    whistle: 2650,
    flutter: 20,
    pops: 0.77,
  },
  {
    bank: recordings["./sounds/evo.wav"],
    body: 530,
    whistle: 2190,
    flutter: 16,
    pops: 0.87,
  },
  {
    bank: recordings["./sounds/wrx.wav"],
    body: 235,
    whistle: 2380,
    flutter: 11,
    pops: 0.56,
  },
  ...historic.map(({ slug }) => ({
    ...historicSounds[slug],
    bank: recordings["./sounds/" + slug + ".wav"],
  })),
];
const random = (lo, hi) => lo + (hi - lo) * Math.random();
const clamp = (x) => Math.max(0, Math.min(1, x));
const approach = (from, to, dt, seconds) =>
  from + (to - from) * (1 - Math.exp(-dt / seconds));
const banks = new Map();

// Each recording contains five aligned sections, each 60 four-stroke cycles
// at 512 samples/cycle. All voices share one clock to prevent phasing on shifts.
async function bankFor(ctx, profile) {
  const url = profile.bank;
  if (!banks.has(url))
    banks.set(
      url,
      (async () => {
        const data = await fetch(url).then((r) => r.arrayBuffer());
        const decoded = await ctx.decodeAudioData(data);
        const length = Math.round(decoded.length / 5);
        return Array.from({ length: 5 }, (_, i) => {
          const buffer = ctx.createBuffer(1, length, decoded.sampleRate);
          buffer.copyToChannel(
            decoded.getChannelData(0).subarray(i * length, (i + 1) * length),
            0,
          );
          return buffer;
        });
      })(),
    );
  return banks.get(url);
}

export async function makeEngine(ctx, index) {
  const spec = drivetrains[index],
    profile = profiles[index],
    clips = await bankFor(ctx, profile);
  const groupB = index === 1 || (index >= 5 && index <= 8);
  const cylinders = profile.collector?.length ?? (index === 1 ? 5 : 4);
  const sources = [];
  const master = ctx.createGain();
  master.gain.value = 0;
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 7;
  compressor.ratio.value = 5;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.13;
  master.connect(compressor).connect(outputFor(ctx));
  function filter(type, frequency, q, destination) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    node.connect(destination);
    return node;
  }
  const cabin = filter("lowpass", 7200, 0.4, master);
  const body = filter("peaking", profile.body, 0.98, cabin);
  body.gain.value = 3.1;
  const exhaust = filter("lowpass", 1600, 0.6, body);
  const environment = reflections(ctx, body, cabin);
  const air = filter("bandpass", 900, 1.3, cabin);
  const turbo = filter("bandpass", 2000, 9, cabin);
  const road = filter("bandpass", 320, 0.6, cabin);
  const spray = filter("bandpass", 1500, 0.64, cabin);
  const rainRoof = filter("bandpass", 1850, 0.9, cabin);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1);
  function loop(buffer, node) {
    const source = ctx.createBufferSource(),
      amp = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    amp.gain.value = 0;
    source.connect(amp).connect(node);
    sources.push(source);
    return { source, amp: amp.gain };
  }
  const layers = clips.map((clip) => loop(clip, exhaust));
  // Keep the individual collector and blower responses of the historic cars
  // as a quieter layer underneath the recorded exhaust.
  const pulses = profile.collector
    ? synthBank(ctx, profile).map((clip) => loop(clip, exhaust))
    : [];
  function toneVoice(type, node) {
    const src = ctx.createOscillator(),
      amp = ctx.createGain();
    src.type = type;
    amp.gain.value = 0;
    src.connect(amp).connect(node);
    src.start();
    sources.push(src);
    return { frequency: src.frequency, amp: amp.gain };
  }
  const intake = loop(noise, air),
    spool = loop(noise, turbo),
    rolling = loop(noise, road),
    wetTires = loop(noise, spray),
    rainBed = loop(noise, rainRoof);
  const startTime = ctx.currentTime + 0.008;
  const offset = random(0, 1.25);
  for (const source of sources) source.start(startTime, offset);

  const gearbox = toneVoice("triangle", cabin);
  const differential = toneVoice("sine", cabin);
  const induction = toneVoice("triangle", air);
  const firing = toneVoice("sine", body);
  function burst(t, freq, level, duration, q, destination = cabin) {
    const src = ctx.createBufferSource(),
      amp = ctx.createGain();
    src.buffer = noise;
    const resonance = filter("bandpass", freq, q, destination);
    src.connect(amp).connect(resonance);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + 0.003);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.start(t, random(0, 1));
    src.stop(t + duration + 0.01);
    src.onended = () => resonance.disconnect();
  }
  function thump(time, strength) {
    // Drop the resonant frequency rapidly as the chassis settles.
    const tone = ctx.createOscillator(),
      amp = ctx.createGain();
    tone.frequency.setValueAtTime(116, time);
    tone.frequency.exponentialRampToValueAtTime(42, time + 0.14);
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(0.42 * strength, time + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.27);
    tone.connect(amp).connect(cabin);
    tone.start(time);
    tone.stop(time + 0.28);
    tone.onended = () => amp.disconnect();
    burst(time, 340, 0.53 * strength, 0.135, 1.3);
  }
  let flash = 0;
  function release(t, intensity, shift) {
    if (!profile.whistle) return;
    const count = (shift ? 2 : Math.floor(random(3, 7))) + (groupB ? 2 : 0);
    const flutter = profile.flutter * random(0.83, 1.14);
    for (let i = 0; i < count; i++) {
      burst(
        t + (i + i * i * 0.066) / flutter,
        (profile.whistle * random(0.8, 1.1)) / (1 + 0.16 * i),
        intensity * 0.36 * Math.pow(0.69, i),
        random(0.092, 0.18),
        2.1,
      );
    }
    if (Math.random() < profile.pops) {
      flash = intensity;
      const n = shift ? 1 : Math.floor(random(1, 4));
      for (let i = 0; i < n; i++) {
        const hit = t + random(0.025, 0.069) + i * random(0.061, 0.115);
        const power = intensity * random(0.48, 1.1);
        burst(hit, random(92, 163), power * 2, 0.17, 1.4, body);
        burst(
          hit,
          random(640, 1450),
          power * 0.58,
          random(0.04, 0.082),
          0.7,
          body,
        );
        if (groupB)
          burst(
            hit + 0.012,
            random(1950, 3100),
            power * 0.33,
            0.056,
            1.2,
            body,
          );
      }
    }
  }
  let inWater = false,
    wiperBeat = 0;
  let last = ctx.currentTime,
    gear = 1,
    throttle = false,
    boost = 0,
    load = 0;
  let rpm = spec.idle,
    attack = 1,
    tone = 0,
    variation = 0;
  function update(
    {
      speed,
      drive,
      gear: nextGear,
      rpm: engineRpm,
      boost: pressure,
      shiftTimer = 0,
      limiter = false,
      inside,
      slip,
      rearLock = 0,
      surface,
      landing = 0,
      impact = 0,
      airborne = false,
      speaking = false,
      water = false,
      wipers = false,
      rain = 0,
      wetness = rain,
      tunnel = false,
      village = false,
      forest = false,
      corners,
      heave = 0,
      differential: lock = 55,
      gearing = 100,
    },
    time = ctx.currentTime,
  ) {
    const dt = Math.max(0.001, Math.min(0.15, time - last));
    last = time;
    const set = (param, value, smooth = 0.03) =>
      param.setTargetAtTime(value, time, smooth);
    const moving = Math.abs(speed);
    flash = Math.max(0, flash - dt * 10);
    environment(time, inside, tunnel, village, forest);
    const gearNoise = gearSound(spec, nextGear, moving, gearing, corners);
    const rollingSpeed = airborne ? 0 : clamp(moving / 28);
    const vibration = clamp(
      Math.abs(heave) * 0.42 + gearNoise.loose * rollingSpeed,
    );
    if (
      inside &&
      !airborne &&
      moving > 1 &&
      Math.random() < dt * 13 * vibration
    ) {
      const knock = random(0.052, 0.12) * vibration;
      burst(time, random(310, 590), knock, 0.065, 2.1);
      burst(time + 0.013, random(1800, 2750), knock * 0.49, 0.036, 2.2);
    }
    if (landing > 0.1 || impact > 0.08) thump(time, Math.max(landing, impact));
    if (impact > 0.08) burst(time, 1120, impact * 0.86, 0.18, 1.1);
    if (
      !airborne &&
      (surface === 0 || surface === 3) &&
      moving > 4 &&
      Math.random() < dt * rollingSpeed * (6 + gearNoise.loose * 13)
    ) {
      const strength = random(0.055, 0.18) * clamp(moving / 17);
      burst(time, random(1300, 3600), strength, 0.032, 2.4);
      burst(time + 0.009, random(420, 820), strength * 0.82, 0.045, 2);
    }
    const shifting = gear !== nextGear && moving > 4;
    if (drive && !throttle) {
      attack = random(0.85, 1.16);
      tone = random(-0.24, 0.24);
      burst(time, random(270, 500), random(0.095, 0.21), 0.16, 0.83);
    }
    if (shifting) {
      const up = nextGear > gear;
      burst(time, random(125, 215), 0.52, 0.092, 0.7);
      if (up && boost > 0.29) release(time, boost * 0.76, true);
      tone = random(-0.2, 0.2);
    }
    if (!drive && throttle && boost > 0.18) release(time, boost, false);
    // Boosted Group B cars spit a short burst on overrun, strongest just
    // after lift. Ignition cuts at idle or in the air should remain quiet.
    if (
      groupB &&
      !drive &&
      !airborne &&
      profile.whistle &&
      pressure > 0.36 &&
      engineRpm > spec.redline * 0.52 &&
      Math.random() < dt * 12
    ) {
      flash = Math.max(flash, pressure);
      burst(time, 125, 1.05 * pressure, 0.09, 1.1, body);
      burst(time, 1880, 0.32 * pressure, 0.051, 0.7, body);
    }
    throttle = drive;
    gear = nextGear;
    rpm = engineRpm;
    boost = pressure;
    const cut = shiftTimer > 0 || limiter;
    load = approach(
      load,
      cut ? 0 : Number(drive),
      dt,
      drive && !cut ? 0.08 * attack : 0.026,
    );
    variation = approach(variation, random(-1, 1), dt, 0.115);
    const rev = clamp(rpm / spec.redline);
    const rate = (rpm + variation * (35 + 65 * (1 - load))) / 5625;
    const morph = Math.max(
      0,
      Math.min(4, (4 * (rev - 0.16)) / 0.84 + tone * load - 0.44 * (1 - load)),
    );
    const volume =
      (profile.collector ? 0.83 : 1) *
      (0.16 + 0.14 * rev + 0.25 * load + 0.094 * boost) *
      (cut ? 0.42 : 1);
    layers.forEach(({ source, amp }, i) => {
      set(source.playbackRate, rate, 0.019);
      const blend = Math.cos(Math.min(1, Math.abs(morph - i)) * Math.PI * 0.5);
      set(amp, volume * blend, 0.026);
      if (pulses[i]) {
        set(pulses[i].source.playbackRate, rate, 0.019);
        set(pulses[i].amp, volume * blend * (0.13 + 0.09 * load), 0.026);
      }
    });
    set(
      exhaust.frequency,
      740 + rev * 1330 + load * (2900 + tone * 1800),
      0.048,
    );
    set(cabin.frequency, inside ? 2450 : 8200, 0.12);
    set(body.gain, inside ? 4 : 2.6, 0.12);
    // One intake event per cylinder per two crank rotations. Keep the
    // five-cylinder harmonic audible as the driver lifts between gears.
    const firingHz = (rpm * cylinders) / 120;
    set(firing.frequency, firingHz, 0.019);
    set(firing.amp, volume * (index === 1 ? 0.072 : 0.026));
    set(induction.frequency, firingHz * 3, 0.019);
    set(induction.amp, load * (0.018 + rev * 0.033));
    set(air.frequency, 430 + rev * 1440);
    const meshLevel =
      (inside ? 0.039 : 0.013) * clamp(moving / 10) * (cut ? 0.18 : 1);
    set(gearbox.frequency, gearNoise.gearbox, 0.018);
    set(gearbox.amp, meshLevel * (0.43 + load * 0.51 + (gear < 0 ? 0.82 : 0)));
    set(differential.frequency, gearNoise.finalDrive, 0.028);
    set(
      differential.amp,
      meshLevel * (0.21 + 0.27 * (1 - load) + (gearNoise.stress * lock) / 100),
    );
    set(intake.amp, load * (0.028 + 0.069 * rev) * attack);
    set(
      turbo.frequency,
      (profile.whistle || 1000) * (0.39 + 0.61 * boost + 0.035 * variation),
      0.064,
    );
    set(spool.amp, profile.whistle ? boost * (index === 1 ? 0.121 : 0.075) : 0);
    set(road.frequency, surface === 1 ? 410 : surface === 2 ? 170 : 270);
    set(
      rolling.amp,
      (airborne ? 0 : clamp(moving / 32)) *
        ((surface === 1 ? 0.037 : 0.078) +
          Math.min(
            0.17,
            Math.abs(slip) * 0.26 + rearLock * 0.09 + gearNoise.slip * 0.11,
          )),
    );
    const wet = water ? 1 : wetness;
    set(spray.frequency, 980 + rollingSpeed * 1350);
    set(wetTires.amp, wet * rollingSpeed * (water ? 0.22 : 0.069));
    set(rainBed.amp, rain * (inside ? 0.047 : 0.032), 0.18);
    if (water && !inWater && rollingSpeed > 0.12) {
      burst(time, 730, rollingSpeed * 0.56, 0.64, 0.5);
      burst(time + 0.032, 2580, rollingSpeed * 0.27, 0.48, 0.85);
    }
    inWater = water;
    if (inside && wipers) {
      wiperBeat -= dt;
      if (wiperBeat <= 0) {
        burst(time, 375, 0.051, 0.19, 3.6);
        wiperBeat = Math.PI / (4.7 + rain * 1.7);
      }
    } else wiperBeat = 0.2;
    set(
      master.gain,
      (inside ? 0.75 : 0.89) * (speaking ? 0.29 : 1),
      speaking ? 0.018 : 0.13,
    );
  }
  function stop() {
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(0, t, 0.009);
    for (const source of sources) source.stop(t + 0.055);
    sources[0].onended = () => compressor.disconnect();
  }
  return {
    update,
    stop,
    get flash() {
      return flash;
    },
    get rpm() {
      return rpm;
    },
  };
}

export function gameAudio() {
  let ctx,
    engine,
    version = 0;
  function stop() {
    version++;
    engine?.stop();
    engine = null;
  }
  function context() {
    if (!window.AudioContext) return;
    ctx ??= new AudioContext();
    return ctx;
  }
  function play(index) {
    stop();
    if (!context()) return;
    ctx.resume();
    const request = version;
    makeEngine(ctx, index)
      .then((next) => {
        if (request !== version) next.stop();
        else engine = next;
      })
      .catch((err) => console.warn("Engine audio unavailable", err));
  }
  return {
    play,
    context,
    stop,
    get flash() {
      return engine?.flash ?? 0;
    },
    get rpm() {
      return engine?.rpm;
    },
    update: (state) => engine?.update(state),
  };
}
