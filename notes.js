import { readEntries, amendCalls } from "./roadbook.js";
import { survey } from "./pace-survey.js";

const distances = [30, 50, 80, 100, 150, 200];
function distanceWord(metres) {
  return distances.reduce((best, n) =>
    Math.abs(n - metres) < Math.abs(best - metres) ? n : best,
  );
}

function warningDistance(call, speed, lead, grip) {
  // A late setting still gives the driver room to brake for a serious hazard.
  const brake = call.danger
    ? (speed * speed - 12 * 12) / (20 * Math.max(0.35, grip)) + 0.55 * speed
    : 0;
  const seconds = call.kind === "finish" ? Math.min(lead, 2.5) : lead;
  return Math.min(260, Math.max(20, speed * seconds, brake));
}

function details(call, here) {
  return {
    label: call.label,
    kind: call.kind,
    side: call.side,
    grade: call.grade,
    metres: Math.max(0, Math.round(call.at - here)),
    danger: !!call.danger,
  };
}

// Rock positions are part of streamed scenery. Check only a corner the
// driver is approaching, so surveying a 16 km route doesn't build every chunk.
function checkInside(course, calls, index) {
  const call = calls[index];
  if (
    call.checked ||
    !call.side ||
    call.grade > 3 ||
    call.combined ||
    call.toFinish
  )
    return;
  call.checked = true;
  // A continuous bank of rocks is one hazard, even through linked turns.
  for (let i = index - 1; i >= 0 && call.at - calls[i].at < 130; i--) {
    if (calls[i].insideRock) return;
  }
  const side = call.side === "left" ? -1 : 1;
  const rocks = course.obstacles?.near(call.apex);
  if (
    !rocks?.some(
      (o) =>
        o.kind === "rock" &&
        side * o.x > 0 &&
        Math.abs(o.d - call.apex) < 7 &&
        Math.abs(o.x) - o.radius < 6.1,
    )
  )
    return;
  const snow = course.surface === "Snow";
  call.danger = true;
  call.insideRock = true;
  call.label += snow ? " · DON'T CUT" : " · ROCK";
  call.voice += snow ? ", don't cut" : ", rock, don't cut";
}

function speech(voice) {
  let speaking,
    clips = false;
  function stopBrowser() {
    if (!speaking) return;
    speaking = null;
    globalThis.speechSynthesis?.cancel?.();
  }
  function stop() {
    if (clips) {
      voice.cancel?.();
      clips = false;
    }
    stopBrowser();
  }
  function say(text) {
    if (voice?.say) {
      try {
        clips = voice.say(text) === true;
      } catch {
        clips = false;
      }
      if (clips) {
        // A voice pack can finish loading while browser speech is still active.
        stopBrowser();
        return voice.duration;
      }
    }
    const synth = globalThis.speechSynthesis;
    if (!synth || !globalThis.SpeechSynthesisUtterance) return;
    if (synth.pending) stopBrowser();
    try {
      const line = new SpeechSynthesisUtterance(text);
      line.lang = "en-GB";
      line.rate = 1.15;
      line.onend = line.onerror = () => {
        if (speaking === line) speaking = null;
      };
      speaking = line;
      synth.speak(line);
    } catch {
      speaking = null;
    }
  }
  return { say, stop };
}

export function createNotes(course, voice) {
  const { calls, distance } = survey(course);
  amendCalls(calls, readEntries(course));
  const radio = speech(voice);
  const notes = { update, cancel, current: null, queue: [], upcoming: [] };
  let index = 0,
    active,
    announced = -1,
    previous = 0;
  let timeLeft = 0,
    lastSample = 0,
    previousSpeed = 0;

  function clear() {
    notes.current = null;
    notes.queue.length = notes.upcoming.length = 0;
    active = null;
  }
  function cancel() {
    radio.stop();
    clear();
    announced = -1;
    timeLeft = 0;
  }

  function announce(first, here, speed, lead) {
    if (first >= calls.length || timeLeft > 0) return;
    const call = calls[first];
    const remaining = call.at - here;
    if (
      !call.voice ||
      remaining > warningDistance(call, speed, lead, course.grip ?? 1)
    )
      return;
    checkInside(course, calls, first);
    const next = calls[first + 1];
    let phrase = call.voice;
    announced = first;
    // Read a short combination as one line. Each visual call still gets its
    // own distance countdown and a linked call isn't repeated at the apex.
    if (
      next &&
      next.kind !== "finish" &&
      next.at - call.at <= Math.min(110, Math.max(35, speed * 3.2))
    ) {
      checkInside(course, calls, first + 1);
      const gap = next.at - call.end;
      const link = gap < 20 ? "into" : distanceWord(gap);
      const joined = phrase + ", " + link + " " + next.voice;
      if (joined.split(" ").length <= 10) {
        phrase = joined;
        announced++;
      }
    }
    const urgent =
      call.danger &&
      (speed > 30 || ["ice", "water", "village"].includes(call.kind));
    if (urgent && remaining > speed * 2 && phrase.split(" ").length < 8)
      phrase = "caution, " + phrase;
    // On a distinct straight, give the distance to the braking point. Don't
    // recite the same distance at every bend on a flowing section.
    const straight = call.at - (calls[first - 1]?.end ?? 0);
    if (straight >= 120 && remaining >= 75 && phrase.split(" ").length < 9)
      phrase = distanceWord(remaining) + ", " + phrase;
    const duration = radio.say(phrase);
    // An unusually long clip must not silence the rest of the stage.
    timeLeft =
      Number.isFinite(duration) && duration > 0
        ? Math.min(duration, 5)
        : 0.28 * phrase.split(" ").length + 0.16;
  }

  function update(d, speed, spoken = false, leadSeconds = 3.5, crewBonus = 0) {
    const here = distance(d);
    if (speed < 0 || here < previous - 1) cancel();
    // Countdown in seconds so slowing for a hairpin cannot postpone the
    // next call by a whole straight. Real time also elapses at a standstill.
    const now = performance.now() / 1000;
    const travelSeconds =
      (here - previous) / Math.max(1, (speed + previousSpeed) / 2);
    timeLeft = Math.max(
      0,
      timeLeft - Math.max(now - lastSample, travelSeconds),
    );
    previous = here;
    previousSpeed = speed;
    lastSample = now;
    if (speed < 0) return "";
    if (!spoken) {
      radio.stop();
      timeLeft = 0;
    }
    while (index > 0 && calls[index - 1].at >= here) index--;
    while (index < calls.length && calls[index].at < here) index++;
    const call = calls[index];
    // The privateer co-driver can add 0.6 s to the maximum 5.5 s preference.
    const lead = Math.max(1.5, Math.min(5.5, leadSeconds)) + crewBonus;
    if (
      !call ||
      (call !== active &&
        call.at - here > warningDistance(call, speed, lead, course.grip ?? 1))
    ) {
      clear();
      return "";
    }
    active = call;
    checkInside(course, calls, index);
    if (spoken && speed > 1)
      announce(Math.max(index, announced + 1), here, speed, lead);
    notes.current = details(call, here);
    notes.queue.length = notes.upcoming.length = 0;
    for (let i = index + 1; i <= index + 2 && i < calls.length; i++) {
      if (calls[i - 1].toFinish) break;
      notes.upcoming.push(details(calls[i], here));
      notes.queue.push(calls[i].label);
    }
    const remaining = call.at - here;
    return (
      call.label +
      (!call.toFinish && remaining >= 15
        ? " · " + Math.round(remaining / 10) * 10 + " m"
        : "")
    );
  }
  return notes;
}
