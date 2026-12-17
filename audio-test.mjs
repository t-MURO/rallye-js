import { chromium } from "playwright";

import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({
  server: { port: 5194, host: "127.0.0.1" },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()))
      console.log(m.text().slice(0, 200));
  });
  await page.route("**/favicon.ico", (route) => route.fulfill({ status: 204 }));
  await page.goto(server.resolvedUrls.local[0] + "style.css");
  const runs = await page.evaluate(async () => {
    const { makeEngine } = await import("/engine.js");
    const { resetDrivetrain, stepDrivetrain, drivetrains } =
      await import("/drivetrain.js");
    const { reflections } = await import("/acoustics.js");
    const energy = [];
    for (const zone of ["open", "forest", "village", "tunnel"]) {
      // Feed one isolated pulse into the wet bus and compare the delayed
      // output after the dry signal has stopped. No random engine noise here.
      const ctx = new OfflineAudioContext(2, 24000, 24000);
      const source = ctx.createBufferSource();
      source.buffer = ctx.createBuffer(1, 1, 24000);
      source.buffer.getChannelData(0)[0] = 1;
      const update = reflections(ctx, source, ctx.destination);
      update(
        0,
        false,
        zone === "tunnel",
        zone === "village",
        zone === "forest",
      );
      source.start(0.5);
      const result = await ctx.startRendering();
      const left = result.getChannelData(0),
        right = result.getChannelData(1);
      const power = left.reduce(
        (sum, v, i) => sum + v * v + right[i] * right[i],
        0,
      );
      if (!left.some((v, i) => Math.abs(v - right[i]) > 1e-5))
        throw Error("Missing stereo reflections");
      if (power <= (energy.at(-1) ?? 0))
        throw Error("Incorrect reflection level in " + zone);
      energy.push(power);
    }
    const runs = [];
    for (let i = 0; i < drivetrains.length; i++) {
      for (let j = 0; j < 2; j++) {
        const ctx = new OfflineAudioContext(1, 24000 * 7, 24000);
        const car = await makeEngine(ctx, i);
        const body = {};
        resetDrivetrain(body, i);
        for (let frame = 0; frame < 420; frame++) {
          const t = frame / 60,
            speed = Math.max(0, Math.min((t - 0.6) * 8, 36 - (t - 5.1) * 7));
          body.v = speed;
          stepDrivetrain(body, i, { gas: Number(t >= 0.6 && t < 5.1) }, 1 / 60);
          car.update(
            {
              speed,
              ...body,
              drive: body.throttle,
              inside: j === 1,
              landing: frame === 180 ? 0.85 : 0,
              impact: frame === 320 ? 0.5 : 0,
              slip: 0,
              surface: 0,
              tunnel: t > 4 && t < 5.7,
              forest: t < 2.8,
              village: t >= 2.8 && t < 4,
              heave: Math.sin(t * 7) * 0.63,
              corners: Array(4).fill({
                contact: 1,
                treadSpeed: speed + 1,
                roadSpeed: speed,
                slipRatio: 0.11,
                loose: 0.37,
              }),
            },
            t,
          );
          if (car.rpm !== body.rpm)
            throw new Error("Audio lost engine synchronisation");
        }
        const data = (await ctx.startRendering()).getChannelData(0);
        const peak = data.reduce((a, x) => Math.max(a, Math.abs(x)), 0);
        function rms(begin, end) {
          const clip = data.slice(begin * 24000, end * 24000);
          return Math.sqrt(clip.reduce((a, x) => a + x * x, 0) / clip.length);
        }
        runs.push({
          car: i,
          inside: j === 1,
          peak,
          idle: rms(0.1, 0.55),
          power: rms(1, 5),
          lift: rms(6, 7),
        });
      }
    }
    return runs;
  });
  for (let i = 0; i < runs.length; i++) {
    const levels = runs[i];
    console.log(i, JSON.stringify(levels));
    assert.ok(levels.peak < 1 && levels.power > levels.idle && levels.lift > 0);
    if (i % 2) assert.notEqual(levels.power, runs[i - 1].power);
  }
} finally {
  await browser.close();
  await server.close();
}
