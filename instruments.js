import * as T from "three";

const unit = (value) => Math.max(0, Math.min(1, value));

// Engine wear drives the warning lamps. Legacy events use crash damage.
// These secondary readings are estimates for the original instrument faces.
export function readInstruments(spec, rpm, gear, body = {}) {
  const damage = unit(body.wear?.engine ?? body.damage ?? 0);
  const load = unit((rpm - spec.idle) / (spec.redline - spec.idle));
  const oil = (1.65 + 3.65 * unit(load * 2.7)) * (1 - 0.87 * damage);
  const throttle = unit(body.throttle ?? 0);
  const water = 84 + 6 * load + 29 * damage;
  const oilTemp = 86 + 15 * load + 24 * damage;
  const volts = 13.8 - Number(!!body.lights) * 0.2 - 2 * damage;
  const oilWarning = damage > 0.45 && oil < 3.2;
  const hot = water > 104 || oilTemp > 119;
  const brake = (body.pressure ?? 0) > 0.05 || (body.rearLock ?? 0) > 0.25;
  const lights = !!body.lights;
  const illuminate = Math.max(body.night ?? 0, lights ? 0.56 : 0);
  const shift =
    gear > 0 && gear < spec.gears.length && !(body.shiftTimer > 0)
      ? Math.max(0, Math.min(5, 5 + Math.floor((rpm - spec.shiftPoint) / 380)))
      : 0;
  const limiter = !!body.limiter;
  const warning = oilWarning
    ? "OIL PRESS"
    : hot
      ? "WATER TEMP"
      : brake
        ? "BRAKE"
        : limiter
          ? "RPM"
          : "";
  return {
    throttle,
    oil,
    water,
    oilTemp,
    volts,
    oilWarning,
    hot,
    brake,
    lights,
    night: body.night,
    illuminate,
    shift,
    limiter,
    warning,
    wipers: !!body.wipers,
    damage,
  };
}

// The exported GLBs group multiple switch lenses into a single primitive.
// Lay illuminated faces on their original bezels in one instanced draw.
const red = 0xff2914,
  amber = 0xffb52b,
  green = 0x5feb88;
const panels = [
  [
    // The GC8's ALT / FUEL / M BEAM tell-tales are on the right switch wing.
    // Leave fuel warnings unlit while stage fuel consumption is unmodelled.
    [-0.25, 0.813, -0.448, 0.006, red, (s) => s.volts < 12.5],
    [-0.219, 0.813, -0.448, 0.006, red, () => false],
    [-0.188, 0.813, -0.448, 0.006, amber, (s) => s.lights],
  ],
  [
    // Six unlabeled jewels on the S1's lower electrical panel.
    [-0.053, 0.631, -0.379, 0.0119, red, (s) => s.brake],
    [-0.016, 0.631, -0.379, 0.0119, amber, (s) => s.wipers],
    [0.021, 0.631, -0.379, 0.0119, amber, (s) => s.shift === 5],
    [0.058, 0.631, -0.379, 0.0119, red, (s) => s.hot || s.limiter],
    [0.095, 0.631, -0.379, 0.0119, red, (s) => s.oilWarning],
    [0.132, 0.631, -0.379, 0.0119, green, (s) => s.lights],
  ],
  [
    // Evo OIL / TEMP / FUEL, the five switch tell-tales and upper trio.
    [-0.548, 0.895, -0.491, 0.006, red, (s) => s.oilWarning],
    [-0.548, 0.853, -0.491, 0.006, amber, (s) => s.hot],
    [-0.548, 0.811, -0.491, 0.006, green, () => false],
    [-0.099, 0.78, -0.474, 0.006, red, () => true],
    [-0.056, 0.78, -0.474, 0.006, green, () => true],
    [-0.013, 0.78, -0.474, 0.006, amber, (s) => s.water > 93],
    [0.03, 0.78, -0.474, 0.006, red, (s) => s.lights],
    [0.073, 0.78, -0.474, 0.006, amber, (s) => s.wipers],
    [-0.023, 0.856, -0.475, 0.006, green, (s) => s.shift >= 3],
    [0.008, 0.856, -0.475, 0.006, amber, (s) => s.shift >= 4],
    [
      0.039,
      0.856,
      -0.475,
      0.006,
      red,
      (s) => s.shift === 5 || s.limiter || s.brake,
    ],
  ],
  [],
];

function annunciators(cockpit, layout) {
  if (!layout.length) return () => {};
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      varying vec2 pane;
      varying vec3 tint;
      void main(){
        pane=position.xy*100.;
        tint=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 pane;
      varying vec3 tint;
      void main(){
        float r=length(pane);
        float face=1.-smoothstep(.475,.515,r);
        float glow=pow(max(0.,1.-r),2.);
        float power=max(max(tint.r,tint.g),tint.b);
        vec3 col=tint*(.62+1.35*glow);
        col+=vec3(.36*power*(1.-smoothstep(.0,.32,r)));
        gl_FragColor=vec4(col,max(face,glow*min(power,1.)));
        #include <colorspace_fragment>
      }
    `,
  });
  const bulbs = new T.InstancedMesh(
    new T.PlaneGeometry(0.02, 0.02),
    material,
    layout.length,
  );
  bulbs.name = "Instrument tell-tales";
  const matrix = new T.Matrix4(),
    tint = new T.Color();
  layout.forEach(([x, y, z, radius], i) => {
    bulbs.setMatrixAt(
      i,
      matrix.makeScale(radius * 200, radius * 200, 1).setPosition(x, y, z),
    );
    bulbs.setColorAt(i, tint.set(0));
  });
  bulbs.renderOrder = 3;
  bulbs.visible = false;
  cockpit.add(bulbs);
  return (state, visible) => {
    bulbs.visible = visible;
    if (!visible) return;
    layout.forEach(([, , , , color, lit], i) => {
      const level = lit(state) ? 1.5 : 0.085;
      bulbs.setColorAt(i, tint.setHex(color).multiplyScalar(level));
    });
    bulbs.instanceColor.needsUpdate = true;
  };
}

export function createPanel(cockpit, index, layout = panels[index] ?? []) {
  const lamps = annunciators(cockpit, layout);
  const materials = [];
  const reflections = new Map();
  let previousNight;
  cockpit.traverse((part) => {
    const mat = part.material;
    if (!mat?.isMeshStandardMaterial) return;
    if (mat.envMap) reflections.set(mat, mat.envMapIntensity);
    if (
      !/^(Dial printing|Tachometer printing|Tachometer hand|Needle paint|Gauge ink|Screen print)(\.\d+)?$/.test(
        mat.name,
      )
    )
      return;
    if (materials.includes(mat)) return;
    materials.push(mat);
  });
  return (state, visible) => {
    // Scale the baked studio reflections with daylight. The cached car may
    // be seen from outside before the cockpit is selected, or vice versa.
    if (state.night !== undefined && previousNight !== state.night) {
      previousNight = state.night;
      for (const [mat, level] of reflections)
        mat.envMapIntensity = level * (1 - 0.88 * state.night);
    }
    lamps(state, visible);
    if (!visible) return;
    for (const mat of materials) {
      const needle = /hand|Needle/.test(mat.name);
      mat.emissive.copy(mat.color);
      if (!needle && index === 1) {
        mat.emissive.g *= 1 - 0.15 * state.illuminate;
        mat.emissive.b *= 1 - 0.41 * state.illuminate;
      }
      mat.emissiveIntensity =
        (needle ? 0.44 : 0.16) + state.illuminate * (needle ? 0.98 : 0.89);
      // The Audi's existing yellow pointer and the Evo's red needle act
      // as the driver's shift cue without adding a modern LED strip.
      if (needle && (state.shift === 5 || state.limiter)) {
        mat.emissive.set(0xff3511);
        mat.emissiveIntensity = 2.1;
      }
    }
  };
}
