import cues from "./sounds/calls.json" with { type: "json" };

// Offsets in the source WAV are sample frames. decodeAudioData resamples
// for the device, so schedule offsets and durations in seconds.
const rate = 24000;
export function callTiming(text) {
  const tokens = text
    .toLowerCase()
    .replaceAll("’", "'")
    .match(/[a-z0-9']+|,/g);
  if (!tokens?.length) return null;
  let at = 0.024;
  const clips = [];
  const pace = tokens.length > 7 ? 1.07 : 1;
  for (const word of tokens) {
    if (word === ",") {
      at += 0.065;
      continue;
    }
    if (!Object.hasOwn(cues, word)) return null;
    const [frame, length] = cues[word];
    const duration = length / rate;
    const speed = pace * (word === "into" || word === "to" ? 1.08 : 1);
    clips.push({ word, at, offset: frame / rate, duration, speed });
    at += duration / speed + 0.009;
  }
  return clips.length ? { clips, duration: at + 0.025 } : null;
}
