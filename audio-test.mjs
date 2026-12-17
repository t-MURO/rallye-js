import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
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
    const runs = [];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 2; j++) {
        const ctx = new OfflineAudioContext(1, 24000 * 7, 24000);
        const car = await makeEngine(ctx, i);
        for (let frame = 0; frame < 420; frame++) {
          const t = frame / 60,
            speed = Math.max(0, Math.min((t - 0.6) * 8, 36 - (t - 5.1) * 7));
          car.update(
            {
              speed,
              gear: 1 + Math.floor(speed / 9),
              drive: t >= 0.6 && t < 5.1,
              inside: false,
              slip: 0,
              surface: 0,
            },
            t,
          );
        }
        const data = (await ctx.startRendering()).getChannelData(0);
        const pcm = Int16Array.from(data, (x) =>
          Math.max(-32767, Math.min(x * 32767, 32767)),
        );
        let raw = "";
        const bytes = new Uint8Array(pcm.buffer);
        for (let n = 0; n < bytes.length; n += 8192)
          raw += String.fromCharCode(...bytes.subarray(n, n + 8192));
        const peak = data.reduce((a, x) => Math.max(a, Math.abs(x)), 0);
        function rms(begin, end) {
          const clip = data.slice(begin * 24000, end * 24000);
          return Math.sqrt(clip.reduce((a, x) => a + x * x, 0) / clip.length);
        }
        runs.push({
          audio: btoa(raw),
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
    const { audio, ...levels } = runs[i];
    console.log(i, JSON.stringify(levels));
    assert.ok(levels.peak < 1 && levels.power > levels.idle && levels.lift > 0);
    if (i % 2) assert.notEqual(audio, runs[i - 1].audio);
    if (process.env.AUDIO_OUTPUT)
      await writeFile(
        process.env.AUDIO_OUTPUT + "/" + i + ".pcm",
        Buffer.from(audio, "base64"),
      );
  }
} finally {
  await browser.close();
  await server.close();
}
