import * as T from "three";
import { engineBay } from "./workshop-engine.js";

// Panel stations measured from the Blender bodies in metres. The nose is -Z.
// First/last door edge, waist, upper frame, glass rake, engine-lid hinge,
// outer lip, half-width at hinge and outer lip, height of the leading edge.
const stations = [
  [0.72, 0.38, 0.95, 1.39, 0.15, 0.86, 2.095, 0.69, 0.635, 0.77],
  [0.66, 0.52, 0.87, 1.316, 0.27, 0.805, 1.984, 0.7, 0.685, 0.79],
  [0.759, 0.208, 0.94, 1.393, 0.16, 0.908, 2.074, 0.656, 0.54, 0.784],
  [0.756, 0.208, 0.946, 1.37, 0.114, 0.868, 1.888, 0.716, 0.66, 0.773],
  [0.607, 0.548, 0.745, 1.043, 0.16, 0.627, 1.772, 0.749, 0.76, 0.806],
  [0.617, 0.55, 0.817, 1.16, 0.22, 0.657, 1.838, 0.75, 0.73, 0.836],
  [0.617, 0.493, 0.875, 1.272, 0.174, 0.652, 1.824, 0.745, 0.735, 0.91],
  [0.618, 0.495, 0.846, 1.218, 0.218, 0.731, 1.908, 0.756, 0.746, 0.877],
  [0.617, 0.495, 0.9, 1.309, 0.212, 0.654, 1.926, 0.788, 0.781, 0.952],
  [0.618, 0.279, 0.865, 1.286, 0.166, 0.842, 1.931, 0.724, 0.709, 0.799],
  [0.606, 0.55, 0.837, 1.2, 0.06, 0.858, 2.018, 0.737, 0.682, 0.698],
  [0.617, 0.551, 0.902, 1.303, 0.092, 0.872, 1.958, 0.734, 0.702, 0.768],
  [0.617, 0.55, 0.894, 1.251, 0.048, 1.003, 1.827, 0.737, 0.686, 0.711],
  [0.618, 0.548, 0.916, 1.315, 0.026, 0.992, 1.888, 0.738, 0.677, 0.748],
  [0.615, 0.551, 0.9, 1.27, 0.048, 0.921, 1.85, 0.739, 0.692, 0.727],
];

export function panelLayout(index) {
  const [front, back, waist, roof, header, hinge, lip, width, endWidth, nose] =
    stations[index];
  const mid = index >= 4 && index <= 8;
  return {
    front,
    back,
    waist,
    roof,
    header,
    hinge,
    lip,
    width,
    endWidth,
    nose,
    mid,
    pivot: mid ? roof + 0.03 : waist + 0.012,
    side: index === 4 ? 0.784 : index === 1 ? 0.818 : 0.822,
    sign: mid ? 1 : -1,
  };
}

// The original GLBs batch paint, glass and vinyl separately. Evaluate the
// same cut on every layer in the closed car's coordinate system so decals
// cross a shut line cleanly. The race meshes and materials are never edited.
const panelMask = `
varying vec3 factoryPosition;
uniform vec4 doorCuts, lidCuts, section;
uniform float partID;
float workshopPanel(vec3 p) {
 float x = abs(p.x);
 float height = clamp((p.y-doorCuts.z)/(doorCuts.w-doorCuts.z),0.,1.);
 float front = mix(doorCuts.x, section.x, height);
 float trailing = doorCuts.y + height * section.y;
 float inner = mix(.634, .498, height);
 if (p.y>.237 && p.y<doorCuts.w && x>inner && p.z< trailing &&
          (p.z > -front || (x>.82 && p.z>-.78 && p.y>.78))) {
   return p.x < 0. ? 1. : 2.;
 }
 float d = p.z*section.z;
 float progress = (d-lidCuts.x)/(lidCuts.y-lidCuts.x);
 if (section.z > 0.) {
   if (d>lidCuts.x && p.y>.68 && (x<.715 || p.y>.815)) return 3.;
 } else if (progress>=0. && progress<1. && x < mix(lidCuts.z,lidCuts.w,progress)) {
   float line = mix(doorCuts.z, section.w,progress);
   if(p.y > line-.062) return 3.;
   // The original cars include a solid placeholder under the bonnet.
   if(p.y>.355 && x<lidCuts.w-.013 && p.z< -lidCuts.x-.015) return 4.;
 }
 return 0.;
}
`;

function skin(original, matrix, layout, partID) {
  const m = original.clone();
  const {
    front,
    back,
    waist,
    roof,
    header,
    hinge,
    lip,
    width,
    endWidth,
    sign,
    nose,
  } = layout;
  m.side = T.DoubleSide;
  m.customProgramCacheKey = () => "workshop-cut-1";
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      factoryMatrix: { value: matrix },
      doorCuts: { value: new T.Vector4(front, back, waist, roof) },
      lidCuts: { value: new T.Vector4(hinge, lip, width, endWidth) },
      section: {
        value: new T.Vector4(header, back < 0.3 ? 0.065 : 0, sign, nose),
      },
      partID: { value: partID },
    });
    shader.vertexShader =
      "uniform mat4 factoryMatrix; varying vec3 factoryPosition;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n factoryPosition = (factoryMatrix*vec4(position,1.)).xyz;",
      );
    shader.fragmentShader =
      panelMask +
      shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\n if (workshopPanel(factoryPosition)!=partID) discard;",
      );
  };
  return m;
}

export function inspectionModel(car, vehicle) {
  const model = new T.Group();
  const layout = panelLayout(vehicle);
  const { side, front, hinge, pivot, sign, mid } = layout;
  const pivots = [
    new T.Vector3(),
    new T.Vector3(-side, 0, -front),
    new T.Vector3(side, 0, -front),
    new T.Vector3(0, pivot, hinge * sign),
  ];
  const pieces = pivots.map((p) => {
    const pivot = new T.Group();
    pivot.position.copy(p);
    const inner = new T.Group();
    inner.position.copy(p).negate();
    pivot.add(inner);
    model.add(pivot);
    return inner;
  });
  const owned = new Set();
  const inverse = car.matrixWorld.clone().invert();
  const source = car.userData.detailed ? car.children[0] : car;
  source.traverseVisible((mesh) => {
    if (
      !mesh.isMesh ||
      mesh.isInstancedMesh ||
      mesh.isSkinnedMesh ||
      !mesh.material?.isMaterial
    )
      return;
    let group = mesh;
    while (group.parent !== source && group.parent !== car && group.parent)
      group = group.parent;
    if (
      /LightPod|Driver_gloves|Windshield.effects|Live.instruments/.test(
        group.name,
      )
    )
      return;
    const matrix = inverse.clone().multiply(mesh.matrixWorld);
    const shell =
      /Coachwork|Body|Greenhouse|bodyshell|Monocoque|Aero_and_lighting|Fascia|Nose|Tail|New_Zealand|Portugal|Side_graphics|Intercooler|Glass_decals|Safety_cell|Interior_structure|Rear_cell|Mirror_housing/.test(
        group.name,
      );
    const bounds = new T.Box3();
    if (shell)
      bounds
        .setFromBufferAttribute(mesh.geometry.attributes.position)
        .applyMatrix4(matrix);
    for (let id = 0; id < (shell ? 4 : 1); id++) {
      if (id === 1 && bounds.min.x > -0.49) continue;
      if (id === 2 && bounds.max.x < 0.49) continue;
      if (id === 3 && (mid ? bounds.max.z < hinge : bounds.min.z > -hinge))
        continue;
      const material = shell
        ? skin(mesh.material, matrix, layout, id)
        : mesh.material.clone();
      if (material.envMap) material.envMapIntensity = 0.7;
      const copy = new T.Mesh(mesh.geometry, material);
      copy.matrix.copy(matrix);
      copy.matrixAutoUpdate = false;
      copy.name = group.name;
      pieces[id].add(copy);
      owned.add(material);
    }
  });
  const bay = engineBay(vehicle, layout);
  model.add(bay);
  function animate(left, right, lid) {
    pieces[1].parent.rotation.y = -left * 1.07;
    pieces[2].parent.rotation.y = right * 1.07;
    pieces[3].parent.rotation.x = -sign * lid * (mid ? 1.35 : 1.19);
    bay.visible = lid > 0.006;
  }
  animate(0, 0, 0);
  return {
    model,
    layout,
    animate,
    dispose() {
      for (const mat of owned) mat.dispose();
      bay.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
    },
  };
}
