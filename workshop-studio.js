import * as T from "three";

function canvasTexture(size, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  context.translate(size / 2, size / 2);
  draw(context);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function platform() {
  return canvasTexture(2048, (c) => {
    const base = c.createRadialGradient(0, -95, 5, 0, 0, 1024);
    base.addColorStop(0, "#89909a");
    base.addColorStop(0.38, "#686f78");
    base.addColorStop(0.71, "#484f59");
    base.addColorStop(1, "#303742");
    c.fillStyle = base;
    c.fillRect(-1024, -1024, 2048, 2048);
    const img = c.getImageData(0, 0, 2048, 2048);
    let seed = 488;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const n = (seed >>> 28) - 8;
      for (let k = 0; k < 3; k++) img.data[i + k] += n;
    }
    c.putImageData(img, 0, 0);
    const tau = 2 * Math.PI;
    function ring(r, color, width, start = 0, end = tau) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.arc(0, 0, r, start, end);
      c.stroke();
    }
    for (let i = 0; i < 36; i++) {
      c.rotate(tau / 36);
      c.fillStyle = "#151c254a";
      c.fillRect(838, 0, 188, 2);
      c.fillStyle = "#0a111c";
      c.beginPath();
      c.arc(947, 12, 4, 0, tau);
      c.fill();
    }
    ring(838, "#252b34", 6);
    ring(847, "#a3afbf", 2);
    ring(967, "#252a31", 4);
    ring(993, "#697988", 2);
    for (let i = 0; i < 360; i++) {
      c.rotate(tau / 360);
      c.fillStyle = i % 10 === 0 ? "#abb4be" : "#7c8692";
      c.fillRect(855, 0, i % 10 === 0 ? 38 : i % 5 === 0 ? 22 : 9, 2);
    }
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      ring(819, "#ec5232", 9, -0.32, 0.32);
      for (const side of [-1, 1]) {
        c.fillStyle = "#c6ced5a8";
        c.fillRect(712, side * 306, 45, 4);
        c.fillRect(753, side * 306, 4, -side * 43);
      }
    }
    // Contact and diffuse shadows stay attached to the tires as the view rotates.
    function shadow(x, z, w, h, alpha) {
      c.save();
      c.translate(x, z);
      c.scale(w, h);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(4,8,13,${alpha})`);
      g.addColorStop(0.57, `rgba(6,10,14,${alpha * 0.82})`);
      g.addColorStop(1, "rgba(6,10,14,0)");
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    shadow(0, 0, 495, 932, 0.79);
    shadow(0, 0, 354, 762, 0.76);
    for (const x of [-229, 229])
      for (const z of [-375, 375]) shadow(x, z, 88, 138, 0.92);
  });
}

export function inspectionStudio() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x151b26);
  scene.fog = new T.FogExp2(0x17202b, 0.027);
  const basic = (color) => new T.MeshBasicMaterial({ color });
  function place(geometry, m, x, y, z) {
    const o = new T.Mesh(geometry, m);
    o.position.set(x, y, z);
    scene.add(o);
    return o;
  }
  const floor = place(
    new T.PlaneGeometry(90, 90),
    new T.MeshStandardMaterial({
      color: 0x242b33,
      roughness: 0.43,
      metalness: 0.2,
    }),
    0,
    -0.055,
    0,
  );
  floor.rotation.x = -Math.PI * 0.5;
  const platformMap = platform();
  const drum = place(
    new T.CylinderGeometry(3.37, 3.38, 0.05, 160),
    basic(0x101419),
    0,
    -0.03,
    0,
  );
  drum.name = "Turntable";
  place(
    new T.CircleGeometry(3.37, 160),
    new T.MeshBasicMaterial({ map: platformMap }),
    0,
    -0.003,
    0,
  ).rotation.x = -Math.PI * 0.5;
  const wall = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    vertexShader:
      "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `
    varying vec3 p;
    void main() {
      float y=p.y+4.;
      float a=atan(p.x,p.z);
      float strip=abs(fract(a*7.6394)-.5);
      float ribs=1.-.25*smoothstep(.485,.5,strip);
      vec3 tint=mix(vec3(.105,.142,.197),vec3(.008,.015,.025),smoothstep(.15,4.2,y));
      float wash=.68+.33*cos(a*12.);
      tint*=wash*ribs;
      tint+=vec3(.013,.013,.014)*exp(-abs(y-1.6)*6.);
      tint+=vec3(.24,.27,.3)*exp(-abs(y-.15)*5.);
      gl_FragColor=vec4(tint,1.);
      #include <colorspace_fragment>
    }`,
  });
  place(new T.CylinderGeometry(8, 8, 8, 128, 1, true), wall, 0, 4, 0);
  scene.userData.gantry = [];
  const rail = basic(0x232e3b),
    lamp = basic(0xe4f5ff),
    orange = basic(0xff5634);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    function panel(angle, r, y, w, h, depth, m) {
      const x = Math.sin(angle) * r,
        z = Math.cos(angle) * r;
      const fixture = place(new T.BoxGeometry(w, h, depth), m, x, y, z);
      fixture.rotation.y = angle;
      scene.userData.gantry.push(fixture);
    }
    panel(a, 7.88, 2.4, 0.136, 4.86, 0.19, rail);
    panel(a, 7.77, 2.87, 0.044, 2.78, 0.019, lamp);
    panel(a, 7.765, 0.51, 0.061, 0.16, 0.02, orange);
    panel(a + Math.PI / 12, 7.58, 0.12, 3.93, 0.038, 0.035, lamp);
    panel(a + Math.PI / 12, 7.635, 3.48, 3.79, 0.075, 0.09, rail);
  }
  scene.add(new T.HemisphereLight(0xfffaff, 0x959caa, 1.68));
  for (const [color, power, position] of [
    [0xfff6df, 2.37, [-4, 7, -4]],
    [0xb7d7ff, 1.78, [5, 3, 4]],
    [0xffffff, 1.03, [-2, 2, 5]],
  ]) {
    const light = new T.DirectionalLight(color, power);
    light.position.set(...position);
    scene.add(light);
  }
  return scene;
}
