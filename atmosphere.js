import * as T from "three";

// Shared, tileable value noise for the cloud deck, fog banks, road and dirt.
// Linear filtering interpolates the random grid points in hardware.
function noiseTexture() {
  const data = new Uint8Array(128 * 128);
  let seed = 431;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const map = new T.DataTexture(data, 128, 128, T.RedFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const noise = `
uniform sampler2D rallyNoise;
uniform float windTime, cloudCover;
float windNoise(vec2 p) { return texture2D(rallyNoise, p/128.).r; }
`;

export const skyShader = `
varying vec3 v;
uniform vec3 low, high;
uniform float solar, detailLevel;
uniform sampler2D panorama;
${noise}
void main() {
  vec3 p = normalize(v);
  vec3 sun = normalize(vec3(-.64,.245,-.77));
  float a = distance(p,sun);
  vec3 col = mix(low,high,smoothstep(.01,.46,p.y));
  col += solar * vec3(1.,.72,.47) * (.13/(a+.15) + 2.*(1.-smoothstep(.043,.047,a)));
  if (p.y > 0.) {
    // Two cloud heights drift at different speeds, with a warmer sunward rim.
    vec2 uv = p.xz/(p.y+.09) * 2.25 + vec2(-.055,.019)*windTime;
    mat2 turn = mat2(.8,.6,-.6,.8);
    float n = .54*windNoise(uv) + .27*windNoise(turn*uv*2.15);
    n += .13*windNoise(uv*5.2 + windTime*.013) + .06*windNoise(turn*uv*12.);
    float base = .51 - cloudCover*.29;
    float density = smoothstep(base-.062,base+.14,n);
    float light = clamp(1.02 - 1.8*max(0., n-base),.28,1.);
    vec3 shade = mix(high,low,.57) * (.79 + light*.29);
    vec3 rim = vec3(1.,.94,.85)*(.55 + .22/(a+.13))*solar;
    vec3 cloud = mix(shade, low * 1.04 + rim, light*.79);
    float veil = smoothstep(.57,.84,windNoise(turn*uv*.68 + windTime*.03));
    col = mix(col,low,veil*.19);
    col = mix(col,cloud,density*smoothstep(.005,.15,p.y));
  }
  vec2 domeUV=vec2(atan(p.z,p.x)*.15915494+.5+windTime*.00041,asin(clamp(p.y,-1.,1.))*.31830989+.5);
  vec3 skyPhoto=texture2D(panorama,domeUV).rgb;
  float day = smoothstep(.18,.4,high.b) * (1.-cloudCover*.68);
  col = mix(col,skyPhoto*mix(vec3(1.),low*1.35,.32),step(.99,detailLevel)*day*smoothstep(.018,.19,p.y)*.86);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}
`;

// Integrate three samples between eye and surface. The low layer breaks up
// over valleys and thins above the road, without a transparent screen quad.
const bankShader = `
#include <fog_fragment>
#ifdef USE_FOG
 if (bankDensity > .001) {
   vec3 path = rallyWorld - cameraPosition;
   vec2 drift = vec2(windTime*.23,windTime*.035);
   vec2 start = cameraPosition.xz*.052 + drift;
   vec2 stepXZ = path.xz*.052;
   float haze = .31 * windNoise(start + .21*stepXZ)
              + .36 * windNoise(start + .52*stepXZ)
              + .33 * windNoise(start + .87*stepXZ);
   float valley = 1. - smoothstep(0.,9.,rallyWorld.y-roadLevel);
   float bank = smoothstep(.32,.68,haze) * valley * bankDensity;
   gl_FragColor.rgb = mix(gl_FragColor.rgb,fogColor,bank*(1.-exp(-.027*vFogDepth)));
 }
#endif
`;

const wetShader = `
vec3 underCar = (rallyInverse * vec4(rallyWorld,1.)).xyz;
float shade = 1.-smoothstep(.48,1.25,length(underCar.xz/vec2(1.25,2.52)));
outgoingLight *= 1.-.56*shade*(1.-smoothstep(.07,.58,abs(underCar.y)));
if (detailLevel >= .99) {
  float tuft = windNoise(rallyWorld.xz * 3.8) * .22 + windNoise(rallyWorld.xz * 17.) * .16;
  outgoingLight *= mix(.81+tuft,1.,rallyLane);
}
// Integrate illuminated haze only up to the visible surface.
if (rallyLampOn > .0 && detailLevel >= .99) {
  vec3 ray = rallyWorld - cameraPosition;
  float path = min(45.,length(ray));
  vec3 stride = normalize(ray)*path/7.;
  float haze=0.;
  for(int j=0;j<7;j++){
    vec3 q = cameraPosition - rallyLamp + stride*(float(j)+.5);
    float z = dot(rallyAxis,q);
    float cone = smoothstep(.928,.996,z*inversesqrt(max(.01,dot(q,q))));
    haze+=cone*(1.-smoothstep(7.,44.,z))*smoothstep(0.,2.,z);
  }
  outgoingLight += vec3(1.,.84,.61)*haze*path*(.00024+.00045*bankDensity+.00022*rallyWet);
}
#ifdef USE_COLOR
// The blue-green ford and lake faces in the terrain batch. Wind ripples
// break up the reflection of the bright sky over the water.
if (vColor.g > 1.7*vColor.r && vColor.b > .96*vColor.g) {
  vec2 surface = rallyWorld.xz;
  float wave = windNoise(surface*vec2(.72,4.)+vec2(.4,-1.2)*windTime);
  float flicker = windNoise(surface*vec2(1.7,10.)+windTime*.78);
  float ripple = .65*wave+.35*flicker;
  float sparkle = smoothstep(.71,.84,ripple);
  outgoingLight = outgoingLight*(.59+.42*ripple) + rallyHorizon*(.085+.30*sparkle);
}
#endif
if (rallyWet > .001 && rallyLane > .01) {
  vec2 groundUV = rallyWorld.xz;
  float poolNoise = .59*windNoise(groundUV*.79) + .25*windNoise(groundUV*3.1);
  poolNoise += .16*windNoise(groundUV*vec2(8.,16.));
  float pool = smoothstep(.54,.65,poolNoise);
  vec3 eye = normalize(vViewPosition);
  vec3 reflectedDir = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
  float fresnel = pow(1.-clamp(dot(eye,normal),0.,1.),3.);
  vec2 horizon = reflectedDir.xz / (.23+max(0.,reflectedDir.y));
  float tree = windNoise(horizon*4. + groundUV*.06);
  float skyMask = smoothstep(.02,.23,reflectedDir.y + (tree-.5)*.49);
  vec3 reflection = mix(rallyHorizon*.085, rallyHorizon, skyMask);
  reflection *= .79 + .38 * windNoise(horizon*1.3 + windTime*.05);
  float sheen = (.09+.45*fresnel)*(.31+.69*pool);
  float wet = rallyWet * rallyLane;
  outgoingLight = mix(outgoingLight, outgoingLight*.62 + reflection*sheen, wet);
}
`;

// The road is Lambert shaded by Three's spotlight. Scenery uses baked
// vertex colours, so carry the same cone into that batch. Evaluate it at
// vertices to keep mirrors and low-end GPUs inexpensive.
const beamShader = `
rallyBeam = vec2(0.,max(0.,-rallyLight));
if (rallyLampOn > .0) {
  vec3 ray = rallyWorld - rallyLamp;
  float depth = dot(ray,rallyAxis);
  float distanceSq = max(0.01,dot(ray,ray));
  float cone = smoothstep(.845,.975,depth*inversesqrt(distanceSq));
  float power = mix(.59/(1.+distanceSq*.0015),1.48,max(0.,rallyLight));
  rallyBeam.x = cone*power*(1.-smoothstep(27.,76.,depth));
}
`;
const propLight = `
float evening = 1.-smoothstep(.07,.6,diffuse.b);
diffuseColor.rgb += vec3(1.,.844,.63) * rallyBeam.x;
diffuseColor.rgb += vec3(1.,.87,.64) * (rallyBeam.y * evening);
#include <map_fragment>
`;

function patchStage(material, uniforms, road) {
  material.customProgramCacheKey = () => (road ? "rally-wet" : "rally-mist");
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const lane = road ? "varying float rallyLane;" : "varying vec2 rallyBeam;";
    const varyings = "varying vec3 rallyWorld;" + lane;
    shader.vertexShader =
      varyings +
      (road
        ? "attribute float roadMask;\n"
        : "attribute float rallyLight; uniform vec3 rallyLamp, rallyAxis; uniform float rallyLampOn;\n") +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        #include <project_vertex>
        rallyWorld = (modelMatrix*vec4(transformed,1.)).xyz;
        ${road ? "rallyLane = roadMask;" : beamShader}
      `,
      );
    shader.fragmentShader =
      varyings +
      noise +
      `
      uniform float bankDensity, roadLevel, rallyWet, detailLevel, rallyLampOn;
      uniform vec3 rallyLamp, rallyAxis;
      uniform mat4 rallyInverse;
      uniform vec3 rallyHorizon;
    ` +
      shader.fragmentShader.replace("#include <fog_fragment>", bankShader);
    if (road)
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        wetShader + "\n#include <opaque_fragment>",
      );
    else
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        propLight,
      );
  };
  material.needsUpdate = true;
}

export function createAtmosphere(course, roads, props, lamp) {
  const sky = course.dome.material;
  const map = noiseTexture();
  const uniforms = {
    panorama: { value: null },
    detailLevel: { value: 1 },
    liveReflection: { value: null },
    probeOn: { value: 0 },
    rallyInverse: { value: new T.Matrix4() },
    rallyNoise: { value: map },
    windTime: { value: 0 },
    cloudCover: { value: 0 },
    bankDensity: { value: 0 },
    roadLevel: { value: 0 },
    rallyWet: { value: 0 },
    rallyHorizon: sky.uniforms.low,
    rallyLamp: { value: lamp.position },
    rallyAxis: { value: new T.Vector3() },
    rallyLampOn: { value: 0 },
  };
  Object.assign(sky.uniforms, uniforms);

  for (const mat of roads) patchStage(mat, uniforms, true);
  for (const mat of props) patchStage(mat, uniforms, false);
  if (course.signMaterial) patchStage(course.signMaterial, uniforms, false);
  return {
    uniforms,
    update(elapsed, climate, car, sheltered) {
      uniforms.rallyInverse.value.copy(car.matrixWorld).invert();
      uniforms.rallyLampOn.value = lamp.intensity;
      if (lamp.intensity)
        uniforms.rallyAxis.value
          .subVectors(lamp.target.position, lamp.position)
          .normalize();
      uniforms.windTime.value = elapsed;
      uniforms.cloudCover.value = climate.cloud;
      uniforms.bankDensity.value = sheltered
        ? 0
        : Math.min(0.76, (climate.fog - 0.007) * 28);
      uniforms.roadLevel.value = car.position.y;
      uniforms.rallyWet.value = sheltered
        ? 0
        : (climate.wetness ?? climate.rain);
    },
    dispose() {
      map.dispose();
    },
  };
}

// Dirt is evaluated in car space so it stays stuck to the shell as the car
// moves. Restrict it to body paint, decals, wheels and exposed trim.
const exterior =
  /competition enamel|team accent|team stripe|competition numbers|graphite trim|clearcoat|rally mica|blue pearl|alpine white|vinyl|sunflower|dayglo|555 yellow|signal red|cast alloy|competition tyre|tread blocks|satin black trim|team blue|wing blue|competition blue|mica shadow/i;
const deposits = `
float coating = 0.;
if (dirtLoad > .001) {
  vec2 panel = vec2(bodyPosition.x+bodyPosition.z*.83,bodyPosition.y);
  float large = windNoise(panel*vec2(4.,6.));
  float grain = windNoise(panel*vec2(46.,68.));
  float speck = windNoise(panel*vec2(130.,166.));
  float skirt = .73 - bodyPosition.y + (large-.5)*.49;
  float rear = smoothstep(1.38,2.1,bodyPosition.z);
  float outside = smoothstep(.49,.82,abs(bodyPosition.x));
  float coverage = max(outside,max(rear,smoothstep(1.4,1.9,-bodyPosition.z)));
  float dust = clamp(skirt+.21*rear+.26,0.,1.);
  float flecks = smoothstep(.82,.92, .57*grain + .43*speck + .46*skirt + .27*dirtLoad);
  coating = dirtLoad*coverage*clamp(.42*dust + .85*flecks,0.,.92);
  diffuseColor.rgb = mix(diffuseColor.rgb, dirtColor*(.46+.76*grain),coating);
}
`;
const clearcoat = `
vec3 bodyView = normalize(vViewPosition);
vec3 bodyReflect = inverseTransformDirection(reflect(-bodyView,normal),viewMatrix);
float grazing = pow(1.-clamp(dot(normal,bodyView),0.,1.),3.);
float strip = smoothstep(-.02,.08,bodyReflect.y)* (1.-.6*smoothstep(.22,.74,bodyReflect.y));
vec2 panoUV=vec2(atan(bodyReflect.z,bodyReflect.x)*.15915494+.5,asin(clamp(bodyReflect.y,-1.,1.))*.31830989+.5);
vec3 environment=texture2D(panorama,panoUV).rgb*rallyHorizon;
if(probeOn>.5) environment=textureCube(liveReflection,bodyReflect).rgb;
outgoingLight += environment*(.045+grazing*.36)*(1.-coating);
outgoingLight += rallyHorizon*strip*(.018+.25*grazing)*(.42+rallyWet)*(1.-coating);
`;

// Detailed cars are cached across stage changes. The renderer can also
// reuse each compiled material program, so keep its uniform handles stable.
const finishes = new WeakMap();
export function carFinish(car, atmosphere, biome, country) {
  const materials = new Map();
  const uniforms = finishes.get(car) ?? {
    rallyNoise: { value: null },
    rallyWet: { value: 0 },
    rallyHorizon: { value: null },
    dirtColor: { value: new T.Color() },
    dirtLoad: { value: 0 },
    carInverse: { value: new T.Matrix4() },
    crush: { value: new T.Vector3() },
    panorama: { value: null },
    liveReflection: { value: null },
    probeOn: { value: 0 },
  };
  finishes.set(car, uniforms);
  uniforms.dirtLoad.value = 0;
  const soil = { Greece: 0xad936d, Portugal: 0xad5d32, Wales: 0x56391e };
  uniforms.dirtColor.value.set(
    soil[country] ?? [0x96643a, 0x6b6660, 0xd4e1e9, 0xac5627][biome],
  );
  uniforms.rallyNoise.value = atmosphere.uniforms.rallyNoise.value;
  uniforms.rallyHorizon.value = atmosphere.uniforms.rallyHorizon.value;
  car.traverse((o) => {
    const mat = o.material;
    if (!mat?.isMeshStandardMaterial || materials.has(mat)) return;
    if (
      car.userData.detailed
        ? !exterior.test(mat.name) || mat.name.includes(".00")
        : !mat.vertexColors
    )
      return;
    const compile = mat.onBeforeCompile,
      key = mat.customProgramCacheKey;
    materials.set(mat, { compile, key });
    const panel =
      /enamel|team stripe|vinyl|clearcoat|rally mica|blue pearl|alpine white|sunflower|dayglo|signal red|team blue|wing blue|competition blue/i.test(
        mat.name,
      );
    const program = key.call(mat) + "-rally-finish-" + panel;
    mat.customProgramCacheKey = () => program;
    mat.onBeforeCompile = (shader) => {
      compile.call(mat, shader);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader =
        "varying vec3 bodyPosition; uniform mat4 carInverse; uniform vec3 crush;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `
          mat4 localModel=carInverse*modelMatrix;
          bodyPosition = (localModel*vec4(transformed,1.)).xyz;
          ${
            panel
              ? `
          vec3 q=bodyPosition;
          float crumple = smoothstep(1.32,2.03,abs(q.z))*(q.z<0.?crush.x:crush.y);
          float crease = sin(q.x*18.+q.y*25.)*cos(q.z*11.);
          vec3 dent = vec3(-sign(q.x)*crush.z*smoothstep(.69,.95,abs(q.x))*.13,
            (.048+.07*crease)*crumple, -sign(q.z)*crumple*(.21+.04*crease));
          transformed+=inverse(mat3(localModel))*dent;
          `
              : ""
          }
          #include <project_vertex>
        `,
        );
      shader.fragmentShader =
        noise +
        `
        varying vec3 bodyPosition;
        uniform vec3 dirtColor, rallyHorizon;
        uniform float dirtLoad, rallyWet, probeOn;
        uniform sampler2D panorama;
        uniform samplerCube liveReflection;
      ` +
        shader.fragmentShader
          .replace(
            "#include <color_fragment>",
            "#include <color_fragment>\n" + deposits,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            `
          #include <roughnessmap_fragment>
          roughnessFactor = mix(max(.12,roughnessFactor*(1.-rallyWet*.48)), .94,coating);
        `,
          )
          .replace(
            "#include <opaque_fragment>",
            clearcoat + "\n#include <opaque_fragment>",
          );
    };
    mat.needsUpdate = true;
  });
  return {
    update(dt, body, wet, water) {
      for (const k of ["panorama", "liveReflection", "probeOn"])
        uniforms[k].value =
          atmosphere.uniforms[k]?.value ?? (k === "probeOn" ? 0 : null);
      const damage = body.damage ?? 0;
      const end = body.dentedEnd;
      uniforms.crush.value.set(
        !end || end === "front" ? damage : 0,
        end === "rear" ? damage : 0,
        end === "side" ? damage : 0,
      );
      uniforms.carInverse.value.copy(car.matrixWorld).invert();
      uniforms.rallyWet.value = wet;
      const distance = Math.abs(body.v) * dt;
      if (body.airborne || !distance) return;
      const dust = biome === 1 ? 0.000025 : biome === 3 ? 0.0013 : 0.00083;
      const rate = water
        ? 0.022
        : dust * (1 + wet * 2.7 + Math.abs(body.slip) * 1.6);
      uniforms.dirtLoad.value = Math.min(
        1,
        uniforms.dirtLoad.value + distance * rate,
      );
    },
    reset() {
      uniforms.dirtLoad.value = 0;
    },
    dispose() {
      uniforms.rallyNoise.value = null;
      for (const [mat, { compile, key }] of materials) {
        mat.onBeforeCompile = compile;
        mat.customProgramCacheKey = key;
        mat.needsUpdate = true;
      }
    },
  };
}
