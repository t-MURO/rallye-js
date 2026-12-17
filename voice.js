import { outputFor } from "./audio-output.js";
import recording from "./sounds/codriver.wav?inline";
import { callTiming } from "./call-timing.js";

export function createRadio(getContext) {
  let ctx,
    bus,
    loading,
    bank,
    activeUntil = 0,
    duration = 0;
  const sources = new Set();
  async function prepare() {
    try {
      ctx ??= getContext();
      if (!ctx) return false;
      if (!bus) {
        bus = ctx.createGain();
        bus.gain.value = 0.86;
        bus.connect(outputFor(ctx));
      }
      if (ctx.state === "suspended" && !ctx.startRendering) await ctx.resume();
      loading ??= fetch(recording)
        .then((r) => r.arrayBuffer())
        .then((raw) => ctx.decodeAudioData(raw));
      bank = await loading;
      return true;
    } catch {
      loading = null;
      return false;
    }
  }

  function cancel() {
    for (const node of sources) node.stop();
    sources.clear();
    activeUntil = duration = 0;
  }

  function say(text) {
    if (!bank || (ctx.state !== "running" && !ctx.startRendering)) return false;
    const phrase = callTiming(text);
    if (!phrase) return false;
    const now = ctx.currentTime;
    // A long rendering hitch can leave an obsolete queued phrase. Never
    // stack it in front of the current corner or play two calls at once.
    if (activeUntil > now + 0.4) cancel();
    const start = Math.max(now + 0.012, activeUntil);
    for (const { at, offset, duration, speed } of phrase.clips) {
      const node = ctx.createBufferSource();
      node.buffer = bank;
      node.playbackRate.value = speed;
      node.connect(bus);
      sources.add(node);
      node.onended = () => {
        sources.delete(node);
        node.disconnect();
      };
      node.start(start + at, offset, duration);
    }
    activeUntil = start + phrase.duration;
    duration = activeUntil - now;
    return true;
  }
  return {
    say,
    prepare,
    cancel,
    get playing() {
      return !!ctx && ctx.currentTime < activeUntil;
    },
    get duration() {
      return duration;
    },
  };
}
