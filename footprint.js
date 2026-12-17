import { Vector3 } from "three";

// Fit the contact area at bumper height. This excludes mirrors, aerials and
// spoilers, but accounts for a short wheelbase and unequal overhangs.
export function measureBody(scene) {
  scene.updateMatrixWorld(true);
  const p = new Vector3();
  let width = 0,
    front = 0,
    rear = 0;
  const pod = scene.getObjectByName("LightPod");
  scene.traverse((part) => {
    if (!part.isMesh) return;
    if (pod) {
      // Detachable lighting equipment does not change the chassis dimensions.
      for (let node = part; node; node = node.parent) if (node === pod) return;
    }
    const attr = part.geometry.attributes.position;
    for (let i = 0; i < attr.count; i++) {
      p.fromBufferAttribute(attr, i).applyMatrix4(part.matrixWorld);
      if (p.y < 0.18 || p.y > 0.74) continue;
      width = Math.max(width, Math.abs(p.x));
      front = Math.max(front, -p.z);
      rear = Math.max(rear, p.z);
    }
  });
  const start = width - rear,
    end = front - width;
  // Five small steps along the longitudinal axis keep a flatter contact
  // surface at the doors than a pair of discs on the axle centres.
  const arms = Array.from(
    { length: 5 },
    (_, i) => start + ((end - start) * i) / 4,
  );
  return { arms, radius: width, front, rear };
}
