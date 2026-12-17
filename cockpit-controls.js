import { BufferGeometry, Group, Vector3 } from "three";

// Surveyed in metres from the cockpit source meshes. glTF converts Blender's
// +Y forward and +Z up to -Z forward and +Y up. Each box encloses a moving
// component, excluding its mount, boot and the surrounding console.
export const handAnchors = [
  {
    radius: 0.164,
    rake: 0.28,
    suit: 0x133972,
    panel: 0x2454a8,
    trim: 0xfed653,
    shifter: {
      part: "Gearshift",
      pivot: [0, 0.499, -0.173],
      grip: [0, 0.662, -0.173],
      pattern: "gate",
      bounds: [-0.034, 0.49, -0.206, 0.034, 0.696, -0.139],
      exclude: "Vent moulding",
    },
    brake: {
      part: "Gearshift",
      pivot: [0.064, 0.413, 0.19],
      grip: [0.064, 0.503, -0.001],
      bounds: [0.042, 0.396, -0.049, 0.085, 0.543, 0.198],
      pull: 0.31,
    },
  },
  {
    radius: 0.165,
    rake: 0.338,
    suit: 0x2d3034,
    panel: 0xb12f28,
    trim: 0xf8e7c2,
    shifter: {
      part: "03_Safety_cell",
      pivot: [0, 0.483, -0.127],
      grip: [0, 0.72, -0.047],
      pattern: "gate",
      bounds: [-0.033, 0.394, -0.162, 0.033, 0.755, -0.014],
    },
    brake: {
      part: "03_Safety_cell",
      pivot: [-0.08, 0.41, -0.257],
      grip: [-0.091, 0.718, -0.13],
      bounds: [-0.114, 0.401, -0.273, -0.064, 0.78, -0.094],
      pull: 0.21,
      materials: ["Jet black", "Gunmetal"],
      fixedBand: [0.426, 0.445],
    },
  },
  {
    radius: 0.165,
    rake: 0.28,
    suit: 0x9c2025,
    panel: 0xd32932,
    trim: 0xf1eddd,
    shifter: {
      part: "Shift_tower",
      pivot: [-0.039, 0.476, -0.176],
      grip: [-0.079, 0.746, -0.208],
      pattern: "sequential",
      bounds: [-0.108, 0.466, -0.238, -0.025, 0.79, -0.156],
      materials: ["Aluminium", "Alpine white"],
    },
    brake: {
      part: "Shift_tower",
      pivot: [0.077, 0.424, 0.128],
      grip: [0.081, 0.541, -0.093],
      bounds: [0.056, 0.408, -0.164, 0.104, 0.595, 0.14],
      pull: 0.29,
    },
  },
  {
    radius: 0.161,
    rake: 0.28,
    suit: 0x1d3f85,
    panel: 0x2459bd,
    trim: 0xe8ecf7,
    shifter: {
      part: "Column_and_paddle",
      pivot: [-0.393, 0.764, -0.376],
      grip: [-0.259, 0.794, -0.377],
      pattern: "paddle",
      bounds: [-0.4, 0.69, -0.403, -0.246, 0.85, -0.34],
      materials: ["Gunmetal", "Sparco suede"],
    },
    brake: {
      part: "Handbrake",
      pivot: [-0.081, 0.501, -0.139],
      grip: [-0.081, 0.79, -0.105],
      bounds: [-0.103, 0.488, -0.16, -0.058, 0.875, -0.063],
      pull: 0.22,
      exclude: "Turned alloy",
    },
  },
];

function partition(part, { bounds, exclude, materials, fixedBand }, pivot) {
  const [x0, y0, z0, x1, y1, z1] = bounds;
  const meshes = [];
  part.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const material = mesh.material.name.split(".")[0];
    if (material !== exclude && (!materials || materials.includes(material)))
      meshes.push(mesh);
  });
  for (const mesh of meshes) {
    const { index, attributes } = mesh.geometry;
    const points = attributes.position;
    const inside = (i) =>
      points.getX(i) >= x0 &&
      points.getX(i) <= x1 &&
      points.getY(i) >= y0 &&
      points.getY(i) <= y1 &&
      points.getZ(i) >= z0 &&
      points.getZ(i) <= z1 &&
      (!fixedBand ||
        points.getY(i) < fixedBand[0] ||
        points.getY(i) > fixedBand[1]);
    const moving = [],
      fixed = [];
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i),
        b = index.getX(i + 1),
        c = index.getX(i + 2);
      (inside(a) && inside(b) && inside(c) ? moving : fixed).push(a, b, c);
    }
    if (!moving.length) continue;
    let piece = mesh;
    if (fixed.length) {
      // Only split the index buffers. Positions, UVs and shading stay exactly
      // as exported, including when one material spans both levers.
      piece = mesh.clone(false);
      piece.geometry = new BufferGeometry();
      for (const name in attributes)
        piece.geometry.setAttribute(name, attributes[name]);
      piece.geometry.setIndex(moving);
      mesh.geometry.setIndex(fixed);
    }
    piece.position.sub(pivot.position);
    pivot.add(piece);
  }
}

export function movingControl(scene, config, name) {
  const part = scene.getObjectByName(config.part);
  // Newer exports keep each control and its origin in a dedicated group.
  // Legacy cabins share one material batch, so extract only the moving faces.
  const pivot = !config.bounds && part ? part : new Group();
  if (pivot !== part) {
    pivot.position.fromArray(config.pivot);
    if (part) partition(part, config, pivot);
    scene.add(pivot);
  }
  pivot.name = name;
  const grip = new Vector3().fromArray(config.grip).sub(pivot.position);
  return {
    pivot,
    target(out) {
      return out
        .copy(grip)
        .applyQuaternion(pivot.quaternion)
        .add(pivot.position);
    },
  };
}
