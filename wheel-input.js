const key = "rallye-wheel-1";
const defaults = {
  id: "",
  steer: 0,
  gas: 1,
  brake: 2,
  gasMode: "down",
  brakeMode: "down",
  invert: false,
  center: 0,
  range: 100,
  zone: 2,
  hand: -1,
  up: -1,
  down: -1,
  rumble: false,
};
const unit = (value) => Math.min(1, Math.max(0, value));
const modes = {
  down: "1 to −1",
  up: "−1 to 1",
  positive: "0 to 1",
  negative: "0 to −1",
};

export function wheelSettings() {
  const config = { ...defaults };
  try {
    const data = JSON.parse(localStorage.getItem(key));
    for (const [k, v] of Object.entries(defaults)) {
      if (typeof data?.[k] !== typeof v) continue;
      if (k.endsWith("Mode") && !Object.hasOwn(modes, data[k])) continue;
      if (
        typeof v === "number" &&
        (!Number.isInteger(data[k]) || Math.abs(data[k]) > 128)
      )
        continue;
      config[k] = data[k];
    }
  } catch {}
  return config;
}

export function sampleWheel(pad, previous, cfg, deadZone) {
  const buttons = pad.buttons.map((b) => b.pressed);
  const pedal = (index, mode) => {
    const raw = pad.axes[index];
    if (!Number.isFinite(raw)) return 0;
    const value =
      mode === "down"
        ? (1 - raw) / 2
        : mode === "up"
          ? (1 + raw) / 2
          : mode === "positive"
            ? raw
            : -raw;
    return unit((value - deadZone) / (1 - deadZone));
  };
  const raw = pad.axes[cfg.steer];
  const turn = Number.isFinite(raw)
    ? (raw - cfg.center / 100) * (cfg.invert ? 1 : -1)
    : 0;
  const zone = cfg.zone / 100;
  const axis =
    Math.sign(turn) *
    unit((Math.abs(turn) - zone) / Math.max(0.01, cfg.range / 100 - zone));
  return {
    buttons,
    axis,
    throttle: pedal(cfg.gas, cfg.gasMode),
    brake: pedal(cfg.brake, cfg.brakeMode),
    hand: !!buttons[cfg.hand],
    pressed: (i) => {
      const index = i === 12 ? cfg.up : i === 13 ? cfg.down : -1;
      return !!buttons[index] && !previous[index];
    },
  };
}

export const wheelPanel = `<details class="wheelSetup"><summary>Steering wheel</summary>
  <p>Press a button on your wheel, then select it here. Check that both pedals read zero when released. For a shared pedal axis, select opposite halves of the same axis.</p>
  <label>Input device<select id="wheelDevice"><option value="">Standard controller</option></select></label>
  <div id="wheelBindings" hidden>
    <output id="wheelPreview"></output>
    <div class="wheelGrid">
    ${[
      ["steer", "Steering"],
      ["gas", "Throttle"],
      ["brake", "Brake"],
      ["hand", "Handbrake"],
      ["up", "Shift up"],
      ["down", "Shift down"],
    ]
      .map(
        ([id, name]) =>
          `<label>${name}<select data-wheel="${id}"></select></label>`,
      )
      .join("")}
    ${["gas", "brake"]
      .map(
        (id) =>
          `<label>${id === "gas" ? "Throttle" : "Brake"} travel<select data-wheel="${id}Mode">${Object.entries(
            modes,
          )
            .map(([v, name]) => `<option value="${v}">${name}</option>`)
            .join("")}</select></label>`,
      )
      .join("")}
    ${[
      ["center", "Center", -25, 25],
      ["range", "Full lock", 30, 100],
      ["zone", "Dead zone", 0, 15],
    ]
      .map(
        ([id, name, min, max]) =>
          `<label>${name}<output></output><input type="range" min="${min}" max="${max}" data-wheel="${id}"></label>`,
      )
      .join("")}
    <label>Reverse steering<input type="checkbox" data-wheel="invert"></label>
    <label>Vibration (experimental)<input type="checkbox" data-wheel="rumble"></label>
    </div>
    <p id="wheelHaptics"></p>
  </div></details>`;

export function bindWheel(cfg) {
  const select = document.getElementById("wheelDevice");
  const fields = document.querySelectorAll("[data-wheel]");
  const save = () => {
    try {
      localStorage.setItem(key, JSON.stringify(cfg));
    } catch {}
  };
  let signature;
  select.onchange = () => {
    cfg.id = select.value;
    signature = undefined;
    save();
  };
  for (const field of fields) {
    const k = field.dataset.wheel;
    field.oninput = () => {
      cfg[k] =
        field.type === "checkbox"
          ? field.checked
          : typeof defaults[k] === "number"
            ? Number(field.value)
            : field.value;
      if (field.type === "range")
        field.previousElementSibling.textContent = cfg[k] + "%";
      save();
    };
  }
  return (devices, pedalZone) => {
    const pad = devices.find((p) => p.id === cfg.id);
    const next = JSON.stringify(
      devices.map((p) => [p.id, p.axes.length, p.buttons.length]),
    );
    if (signature !== next) {
      signature = next;
      select.length = 1;
      for (const device of devices)
        select.add(new Option(device.id, device.id));
      if (cfg.id && !pad)
        select.add(new Option("Disconnected · " + cfg.id, cfg.id));
      select.value = cfg.id;
      document.getElementById("wheelBindings").hidden = !pad;
      if (!pad) return;
      for (const field of fields) {
        const k = field.dataset.wheel;
        if (field.tagName === "SELECT" && !k.endsWith("Mode")) {
          const axis = ["steer", "gas", "brake"].includes(k);
          field.length = 0;
          field.add(new Option("None", "-1"));
          const count = axis ? pad.axes.length : pad.buttons.length;
          for (let i = 0; i < count; i++)
            field.add(new Option((axis ? "Axis " : "Button ") + i, String(i)));
          if (cfg[k] >= count)
            field.add(new Option("Unavailable", String(cfg[k])));
        }
        if (field.type === "checkbox") field.checked = cfg[k];
        else field.value = cfg[k];
        if (field.type === "range")
          field.previousElementSibling.textContent = field.value + "%";
      }
      const supported = !!pad.vibrationActuator?.playEffect;
      document.querySelector('[data-wheel="rumble"]').disabled = !supported;
      document.getElementById("wheelHaptics").textContent = supported
        ? "Vibration signals slip, bumps and impacts. Directional steering torque is unavailable."
        : "This device has no browser vibration support.";
    }
    if (!pad) return;
    const { axis, throttle, brake, buttons } = sampleWheel(
      pad,
      [],
      cfg,
      pedalZone,
    );
    const pct = (n) => Math.round(n * 100) + "%";
    const active = buttons.flatMap((pressed, i) => (pressed ? [i] : []));
    const preview = document.getElementById("wheelPreview");
    const text = `Steer ${pct(-axis)} · Throttle ${pct(throttle)} · Brake ${pct(brake)} · Buttons ${active.join(", ") || "—"}`;
    if (preview.textContent !== text) preview.textContent = text;
  };
}

export function createWheelFeedback() {
  let active,
    next = 0;
  function stop() {
    if (!active) return;
    try {
      active.reset?.()?.catch(() => {});
    } catch {}
    active = undefined;
    next = 0;
  }
  function update(pad, body, now) {
    const actuator = pad?.vibrationActuator;
    if (!actuator?.playEffect) return stop();
    if (now < next) return;
    const skid = Math.max(
      ...body.corners.map((w) => w.contact * Math.abs(w.slipRatio)),
    );
    const strongMagnitude = unit(body.impact + Math.abs(body.heave) * 0.09);
    const weakMagnitude = unit(skid * 0.42 + Math.abs(body.slip) * 0.45);
    if (Math.max(strongMagnitude, weakMagnitude) < 0.04) return stop();
    active = actuator;
    next = now + 55;
    try {
      actuator
        .playEffect("dual-rumble", {
          duration: 65,
          strongMagnitude,
          weakMagnitude,
        })
        ?.catch(() => {});
    } catch {
      stop();
    }
  }
  return { update, stop };
}
