import * as T from "three";
import { batch } from "./stage-mesh.js";
import { skyShader } from "./atmosphere.js";

export function createSky(scene, haze, sky, rand, info) {
  scene.fog = new T.FogExp2(haze, 0.007);
  scene.add(new T.HemisphereLight(0xfffaff, 0xd2c6c2, 1.64));
  const sun = new T.DirectionalLight(0xffefd2, 2.25);
  sun.position.set(-6, 8, -3);
  scene.add(sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -24,
    right: 24,
    top: 24,
    bottom: -24,
    near: 0.1,
    far: 90,
  });
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.023;
  const dome = new T.Mesh(
    new T.SphereGeometry(680, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        solar: { value: 1 },
        low: { value: new T.Color(haze) },
        high: { value: new T.Color(sky) },
      },
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: skyShader,
    }),
  );
  scene.add(dome);
  const mountains = panorama(scene, rand, info, dome.material.uniforms.low);
  return { sun, dome, mountains };
}

// Three nested slopes. Heights are ratios of rise to distance from the eye.
// The horizon is a closed loop, so the first and last facets share vertices.
const profiles = {
  Finland: {
    rise: [0.055, 0.084, 0.116],
    ruggedness: 0.18,
    colors: [0x587362, 0x829584, 0xb7bbb0],
  },
  Monaco: {
    rise: [0.09, 0.165, 0.258],
    ruggedness: 0.41,
    colors: [0x4c6461, 0x7d8a95, 0xa0abb9],
    snow: 0.228,
  },
  Sweden: {
    rise: [0.072, 0.125, 0.18],
    ruggedness: 0.23,
    colors: [0x556c78, 0x839bb1, 0xb0c3d5],
    snow: 0.1,
  },
  Kenya: {
    rise: [0.068, 0.124, 0.198],
    ruggedness: 0.24,
    colors: [0x927250, 0xa38369, 0xb39687],
    cone: 0.3,
  },
  Greece: {
    rise: [0.1, 0.21, 0.31],
    ruggedness: 0.45,
    colors: [0x887b62, 0x98958c, 0xa9abb0],
  },
  Portugal: {
    rise: [0.085, 0.15, 0.23],
    ruggedness: 0.31,
    colors: [0x697450, 0x948667, 0xb7ae9d],
  },
  Japan: {
    rise: [0.085, 0.15, 0.21],
    ruggedness: 0.3,
    colors: [0x485f4a, 0x697e83, 0x8e9db1],
    snow: 0.29,
    cone: 0.41,
  },
  Wales: {
    rise: [0.1, 0.17, 0.24],
    ruggedness: 0.23,
    colors: [0x53704c, 0x68816b, 0x889da0],
  },
  Italy: {
    rise: [0.086, 0.16, 0.25],
    ruggedness: 0.38,
    colors: [0x6a744b, 0x977e6a, 0xafaaa0],
  },
  Germany: {
    rise: [0.064, 0.105, 0.15],
    ruggedness: 0.19,
    colors: [0x485f41, 0x688065, 0x9ca99e],
  },
};
function panorama(scene, rand, { biome = 0, character } = {}, horizon) {
  const profile =
    profiles[character?.country] ??
    profiles[["Finland", "Monaco", "Sweden", "Kenya"][biome]];
  const mountain = batch(scene);
  const count = 112;
  const phase = rand() * Math.PI * 2;
  for (let layer = 2; layer >= 0; layer--) {
    const radius = 382 + layer * 88;
    const columns = [];
    const color = profile.colors[layer];
    const off = phase + layer * 2.7;
    for (let i = 0; i < count; i++) {
      const t = (i * Math.PI * 2) / count;
      const wave =
        0.62 * Math.sin(4 * t + off) +
        0.34 * Math.sin(9 * t - off) +
        0.18 * Math.cos(15 * t + 0.3 * off);
      const broken = (rand() - 0.5) * 0.4;
      let rise =
        profile.rise[layer] * (1 + profile.ruggedness * (wave + broken));
      if (profile.cone && layer === 2) {
        const angle = Math.abs(t - Math.PI + 0.34);
        const slope = Math.max(0, angle - 0.04);
        rise = Math.max(rise, profile.cone - 0.52 * slope + 0.009 * broken);
      }
      const crest = rise * radius;
      const snowline = (profile.snow || 1) * radius * (0.86 + 0.25 * rand());
      const shoulder = Math.max(0.31 * crest, Math.min(crest, snowline));
      const at = (height, scale, shift = 0) => [
        radius * scale * Math.sin(t + shift),
        height,
        radius * scale * Math.cos(t + shift),
      ];
      // Offset the lower contours along the ridge so the snowfields and
      // gullies spread out below each crest instead of forming vertical strips.
      const turn =
        0.095 * Math.sin(4 * t + off) + 0.038 * Math.sin(8 * t - off);
      columns.push({
        foot: at(-0.36 * radius, 0.88, turn * 1.25),
        slope: at(crest * (0.18 + 0.18 * rand()), 0.92, turn),
        shoulder: at(
          shoulder,
          0.978 + (0.022 * shoulder) / crest,
          turn * (1 - shoulder / crest),
        ),
        peak: at(crest, 1),
        light: 0.9 + 0.11 * Math.cos(t + 2.25) + 0.07 * rand(),
      });
    }
    for (let i = 0; i < count; i++) {
      const a = columns[i],
        b = columns[(i + 1) % count];
      const slope = Math.max(
        -0.23,
        Math.min(0.23, (a.peak[1] - b.peak[1]) / (radius * 0.058)),
      );
      const sunlight = a.light + slope;
      mountain.quad(a.foot, b.foot, b.slope, a.slope, color, sunlight * 0.82);
      mountain.tri(a.slope, b.slope, b.shoulder, color, sunlight * 0.93);
      mountain.tri(a.slope, b.shoulder, a.shoulder, color, sunlight * 1.07);
      if (a.shoulder[1] < a.peak[1] || b.shoulder[1] < b.peak[1]) {
        mountain.tri(a.shoulder, b.shoulder, b.peak, 0xd4e3ec, sunlight * 0.92);
        mountain.tri(a.shoulder, b.peak, a.peak, 0xf4f9ff, sunlight);
      }
    }
  }
  const material = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    fog: false,
    transparent: true,
    depthWrite: false,
  });
  // The valley meets the same haze as the streamed road and treeline.
  // Atmospheric perspective is angular here, so the distant summits remain
  // visible even when the camera sits high above a downhill hairpin.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.horizonTint = horizon;
    shader.vertexShader =
      "varying float valley;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
      valley = 1.-smoothstep(-.015,.105,position.y/length(position.xz));`,
      );
    shader.fragmentShader =
      "varying float valley; uniform vec3 horizonTint;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, horizonTint, .08+.8*valley);`,
      );
  };
  material.forceSinglePass = true;
  const mountainMesh = mountain.finish(material);
  mountainMesh.renderOrder = -5;
  return mountainMesh;
}
