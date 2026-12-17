import words from "./sounds/calls.json" with { type: "json" };
import phrases from "./sounds/rally-calls.json" with { type: "json" };

// Use the longest continuous reading. A corner and its preceding "into"
// are a single take. If a cue is missing, use the other voice for the
// whole line instead of switching speakers halfway through a combination.
function schedule(tokens, sheet, maxWords) {
  let at = 0.024;
  const clips = [];
  const pace = tokens.length > 7 ? 1.07 : 1;
  for (let i = 0; i < tokens.length;) {
    if (tokens[i] === ",") {
      at += 0.065;
      i++;
      continue;
    }
    let count = Math.min(maxWords, tokens.length - i);
    let word;
    for (; count > 0; count--) {
      word = tokens.slice(i, i + count).join(" ");
      if (Object.hasOwn(sheet, word)) break;
    }
    if (!count) return null;
    const [frame, length] = sheet[word];
    const duration = length / 24000;
    const speed = pace * (word === "into" || word === "to" ? 1.08 : 1);
    clips.push({ word, at, offset: frame / 24000, duration, speed });
    at += duration / speed + 0.009;
    i += count;
  }
  return clips.length
    ? { clips, duration: at + 0.025, performance: sheet === phrases }
    : null;
}

export function callTiming(text, usePerformance = true) {
  const tokens = text
    .toLowerCase()
    .replaceAll("’", "'")
    .match(/[a-z0-9']+|,/g);
  if (!tokens?.length) return null;
  return (
    (usePerformance && schedule(tokens, phrases, 3)) ||
    schedule(tokens, words, 1)
  );
}
