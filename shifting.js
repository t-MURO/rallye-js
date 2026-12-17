import { gearLabel } from "./drivetrain.js";

function write(node, value) {
  const text = String(value);
  if (node.textContent !== text) node.textContent = text;
}

export function createShifter(shift) {
  const get = (id) => document.getElementById(id);
  const speed = get("speed");
  const mode = get("gearMode");
  const gear = get("gear");
  const revs = get("revs");
  const rpm = get("rpm");
  const boost = get("boost");
  const lamp = get("shiftLamp");
  const touch = get("touch");
  const padHint = get("padShift");
  let manual, boostPercent;

  addEventListener("keydown", (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code === "KeyQ") shift(-1);
    if (event.code === "KeyE") shift(1);
  });
  for (const button of touch.querySelectorAll("[data-shift]")) {
    const direction = Number(button.dataset.shift);
    button.onpointerdown = (event) => {
      event.preventDefault();
      shift(direction);
    };
    // Keyboard or assistive activation has no corresponding pointerdown.
    button.onclick = (event) => {
      if (!event.detail) shift(direction);
    };
  }

  function update(body, spec) {
    write(speed, Math.round(Math.abs(body.v) * 3.6));
    if (manual !== body.manual) {
      manual = body.manual;
      write(mode, manual ? "MAN" : "AUTO");
      touch.classList.toggle("manual", manual);
      padHint.hidden = !manual;
    }
    write(gear, gearLabel(body.gear));
    write(rpm, Math.round(body.rpm / 50) * 50);
    const rev = Math.min(1, body.rpm / body.redline);
    revs.style.clipPath = `inset(0 ${100 - Math.round(100 * rev)}% 0 0)`;
    const percent = spec.offBoost === 1 ? null : Math.round(body.boost * 100);
    if (percent !== boostPercent) {
      boostPercent = percent;
      boost.hidden = percent === null;
      if (!boost.hidden) {
        boost.style.setProperty("--boost", percent + "%");
        boost.setAttribute("aria-valuenow", percent);
      }
    }
    const upshift =
      body.manual &&
      body.gear > 0 &&
      body.gear < body.topGear &&
      body.rpm >= body.shiftPoint &&
      body.shiftTimer <= 0;
    if (lamp.hidden === upshift) lamp.hidden = !upshift;
  }

  return { shift, update };
}
