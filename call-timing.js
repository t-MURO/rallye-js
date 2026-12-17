import phrases from "./sounds/rally-calls.json" with { type: "json" };

// Keep the full instruction on the HUD. Use only this performer's vocabulary
// over the intercom, without inventing a corner grade or a hazard name.
function spokenLine(text) {
  return text
    .toLowerCase()
    .replaceAll("’", "'")
    .replace(/\b(left|right) 6\b/g, "6 $1")
    .replace(/\b30\b/g, "into")
    .replace(/\b(?:rock, )?don't cut\b/g, "don't cut")
    .replace(
      /\b(?:water|ice|crossing|bridge|village|tunnel|rock)\b/g,
      "caution",
    )
    .replace(/\b(?:long|flat|keep left|keep right)\b/g, "")
    .replace(/\bcaution(?:,? (?:into )?caution)+\b/g, "caution")
    .replace(/\binto caution\b/g, "caution")
    .replace(/\b(?:to )?finish\b/g, "to finish");
}

export function callTiming(text) {
  const tokens = spokenLine(text).match(/[a-z0-9']+|,/g);
  if (!tokens?.length) return null;
  let at = 0.024;
  const clips = [];
  for (let i = 0; i < tokens.length;) {
    if (tokens[i] === ",") {
      at += 0.065;
      i++;
      continue;
    }
    // Prefer a complete reading like "into four left" over separate clips.
    let count = Math.min(3, tokens.length - i);
    let word;
    for (; count > 0; count--) {
      word = tokens.slice(i, i + count).join(" ");
      if (Object.hasOwn(phrases, word)) break;
    }
    if (!count) return null;
    const [frame, length] = phrases[word];
    const duration = length / 24000;
    clips.push({ word, at, offset: frame / 24000, duration });
    at += duration + 0.009;
    i += count;
  }
  return clips.length ? { clips, duration: at + 0.025 } : null;
}
