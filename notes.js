// The simulation advances along -Z. Measure the actual road distance so that
// the same warning time works on diagonal and straight stretches.
function survey({ x, yaw, len }) {
  const count = Math.ceil(len / 2);
  const step = len / count;
  const metres = new Float64Array(count + 1);
  const calls = [];
  let previousX = x(0),
    previousYaw = yaw(0);
  let turn = 0,
    weightedPosition = 0,
    peak = 0;
  function endBend() {
    // Ignore gentle meanders. Grade using the tightest local radius, with 1
    // reserved for the tightest turns and 6 for fast, open bends.
    if (Math.abs(turn) >= 0.21 && peak >= 1 / 140) {
      const apex = weightedPosition / turn;
      const grade =
        1 + [18, 26, 36, 52, 80].filter((radius) => 1 / peak > radius).length;
      const side = turn > 0 ? "left" : "right";
      calls.push({
        at: apex,
        label: (turn > 0 ? "↰ LEFT " : "RIGHT ↱ ") + grade,
        voice: side + " " + grade,
      });
    }
    turn = weightedPosition = peak = 0;
  }
  for (let i = 1; i <= count; i++) {
    const d = step * i;
    const lateral = x(d),
      heading = yaw(d);
    const length = Math.hypot(step, lateral - previousX);
    metres[i] = metres[i - 1] + length;
    const change = heading - previousYaw;
    if (turn && change * turn <= 0) endBend();
    turn += change;
    weightedPosition += change * (metres[i] - length / 2);
    peak = Math.max(peak, Math.abs(change) / length);
    previousX = lateral;
    previousYaw = heading;
  }
  if (turn) endBend();
  // A separate finish call would cut off the last corner mid-sentence.
  const last = calls.at(-1);
  if (last && metres[count] - last.at < 35) {
    last.voice += " to finish";
    last.label += " · FINISH";
    last.toFinish = true;
  }
  calls.push({
    at: metres[count],
    label: "FINISH",
    voice: last?.toFinish ? "" : "finish",
  });

  function distance(d) {
    const sample = Math.max(0, Math.min(d / step, count));
    const i = Math.min(count - 1, Math.floor(sample));
    return metres[i] + (sample - i) * (metres[i + 1] - metres[i]);
  }
  return { calls, distance };
}

export function createNotes(course) {
  const { calls, distance } = survey(course);
  let active, announced, speaking;

  function stopVoice() {
    if (speaking) {
      speaking = null;
      globalThis.speechSynthesis.cancel();
    }
  }
  function announce(call) {
    const synth = globalThis.speechSynthesis;
    if (!synth || !globalThis.SpeechSynthesisUtterance) return;
    stopVoice();
    const line = new SpeechSynthesisUtterance(call.voice);
    line.lang = "en-GB";
    line.rate = 1.15;
    line.onend = line.onerror = () => {
      if (speaking === line) speaking = null;
    };
    speaking = line;
    try {
      synth.speak(line);
    } catch {
      // Some browser shells expose speech synthesis without an enabled voice.
      speaking = null;
    }
  }
  function cancel() {
    stopVoice();
    active = announced = null;
  }

  function update(d, v, spoken) {
    if (v < 0) {
      cancel();
      return "";
    }
    if (!spoken) stopVoice();
    const here = distance(d);
    const next = calls.find((call) => call.at >= here);
    if (!next) return "";
    const remaining = next.at - here;
    // Keep an announced call visible if the driver brakes on approach.
    if (next !== active && remaining > Math.max(28, Math.min(110, v * 2.5))) {
      return "";
    }
    active = next;
    if (spoken && next.voice && v > 1 && announced !== next) {
      announced = next;
      announce(next);
    }
    if (next.toFinish) return next.label;
    return (
      next.label +
      (remaining >= 15 ? " · " + Math.round(remaining / 10) * 10 + " m" : "")
    );
  }
  return { update, cancel };
}
