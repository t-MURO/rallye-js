import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const server = await createServer({
  server: { host: "127.0.0.1", port: 5223, hmr: false, watch: null },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto(server.resolvedUrls.local[0] + "style.css");
  const levels = await page.evaluate(async () => {
    const { createRadio } = await import("/voice.js");
    const { callTiming } = await import("/call-timing.js");
    const { makeEngine } = await import("/engine.js");
    const phrase = "100, left 4 into right 3, don't cut";
    const timing = callTiming(phrase);
    // Exercise both full takes and cues that used to select another speaker.
    const check = new OfflineAudioContext(1, 48000 * 12, 48000);
    const buffers = new Set();
    const createSource = check.createBufferSource.bind(check);
    check.createBufferSource = () => {
      const node = createSource();
      const start = node.start.bind(node);
      node.start = (...args) => {
        buffers.add(node.buffer);
        if (node.playbackRate.value !== 1)
          throw Error("Unexpected voice pitch change");
        start(...args);
      };
      return node;
    };
    const intercom = createRadio(() => check);
    if (!(await intercom.prepare())) throw Error("Missing co-driver bank");
    for (const line of [
      phrase,
      "left 6 long, into right 4",
      "bridge, 30 left 5 tightens 2",
      "ice, rock, don't cut",
      "finish",
    ])
      if (!intercom.say(line)) throw Error("No recording for " + line);
    if (buffers.size !== 1) throw Error("Co-driver switched recordings");
    intercom.cancel();
    const results = [];
    for (const mode of ["voice", "cancel", "engine", "wet", "mixed"]) {
      const ctx = new OfflineAudioContext(1, 48000 * 4, 48000);
      const radio = createRadio(() => ctx);
      if (!(await radio.prepare())) throw Error("Failed bank decode");
      if (mode !== "engine" && mode !== "wet") {
        if (
          !radio.say(phrase) ||
          !radio.playing ||
          radio.duration < timing.duration
        )
          throw Error("Failed to schedule an entire linked call");
        if (mode === "cancel") radio.cancel();
      }
      if (["engine", "mixed", "wet"].includes(mode)) {
        const engine = await makeEngine(ctx, 1);
        for (let i = 0; i < 240; i++)
          engine.update(
            {
              speed: 30,
              drive: 1,
              gear: 3,
              rpm: 6200,
              inside: true,
              surface: 0,
              slip: 0.06,
              rain: mode === "engine" ? 0 : 0.9,
              water: mode !== "engine" && i >= 90 && i < 100,
              wipers: mode !== "engine",
              speaking: i / 60 < timing.duration,
            },
            i / 60,
          );
      }
      const data = (await ctx.startRendering()).getChannelData(0);
      const rms = (a, b) => {
        const x = data.subarray(Math.round(a * 48000), Math.round(b * 48000));
        return Math.sqrt(x.reduce((s, n) => s + n * n, 0) / x.length);
      };
      if (mode === "voice")
        for (const c of timing.clips) {
          if (rms(0.012 + c.at, 0.012 + c.at + c.duration) < 0.1)
            throw Error("Silent " + c.word);
        }
      results.push({
        mode,
        peak: data.reduce((a, x) => Math.max(a, Math.abs(x)), 0),
        call: rms(0.18, timing.duration),
        after: rms(timing.duration + 0.32, 3.98),
      });
    }
    return results;
  });
  const [voice, cancel, engine, wet, mixed] = levels;
  console.table(levels);
  assert.equal(voice.after, 0);
  assert.equal(cancel.peak, 0);
  assert.ok(engine.after > 1.6 * engine.call);
  assert.ok(voice.call > 1.38 * wet.call);
  assert.ok(mixed.peak < 1 && mixed.call > wet.call);
  // No server, no synthesized speech, no engine. Count real Web Audio nodes
  // with offsets to check that the exported bank plays through the game UI.
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined });
    const play = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    window.clips = window.cancelled = 0;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (args.length === 3 && this.buffer.duration > 8) window.clips++;
      return play.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      window.cancelled++;
      return stop.apply(this, args);
    };
  });
  await page.goto(pathToFileURL(resolve("dist/index.html")).href);
  await page.waitForSelector("#menu:not([inert]) #start:enabled");
  await page.click("#settings");
  await page.check("#spoken");
  await page.fill("#noteLead", "5");
  await page.fill("#seatHeight", "3");
  await page.fill("#seatReach", "-4");
  await page.click("#modal button");
  await page.reload();
  await page.waitForSelector("#menu:not([inert]) #start:enabled");
  await page.click("#settings");
  assert.ok(await page.isChecked("#spoken"));
  assert.equal(await page.inputValue("#noteLead"), "5");
  assert.equal(await page.inputValue("#seatHeight"), "3");
  assert.equal(await page.inputValue("#seatReach"), "-4");
  await page.uncheck("#sound");
  if (process.env.SHOTS)
    await page.screenshot({
      path: resolve(process.env.SHOTS, "preferences.jpg"),
    });
  await page.click("#modal button");
  await page.click("#view");
  await page.click("#start");
  await page.keyboard.down("w");
  await page.waitForFunction(
    () => window.clips >= 1 && document.getElementById("noteQueue").textContent,
  );
  if (process.env.SHOTS)
    await page.screenshot({ path: resolve(process.env.SHOTS, "radio.jpg") });
  await page.keyboard.press("Escape");
  assert.ok(await page.evaluate(() => window.cancelled > 0));
  assert.deepEqual(errors, []);
  console.log(
    "Recorded calls, ducking, pause, independent sound controls and cockpit settings passed in Chrome.",
  );
} finally {
  await browser.close();
  await server.close();
}
