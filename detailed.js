import { createHands } from "./hands.js";
import { quattroDriver } from "./quattro";
import { makeDriver } from "./driver";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import impreza from "./models/impreza-rally.glb?url&inline";
import quattro from "./models/quattro.glb?url&inline";
import evo from "./models/evo-rally.glb?url&inline";
import wrx from "./models/wrx-rally.glb?url&inline";

const assets = [impreza, quattro, evo, wrx];
const cache = new Map();
let reflection;
export function detailedCar(index, renderer) {
  if (!cache.has(index)) cache.set(index, load(index, renderer));
  return cache.get(index);
}
async function load(index, renderer) {
  if (!reflection) {
    const pmrem = new T.PMREMGenerator(renderer);
    const studio = new RoomEnvironment();
    reflection = pmrem.fromScene(studio, 0.04).texture;
    studio.dispose();
    pmrem.dispose();
  }
  const response = await fetch(assets[index]);
  const buffer = assets[index].startsWith("data:application/gzip;")
    ? await new Response(
        response.body.pipeThrough(new DecompressionStream("gzip")),
      ).arrayBuffer()
    : await response.arrayBuffer();
  const { scene } = await new GLTFLoader().parseAsync(buffer, "");
  const car = new T.Group();
  car.add(scene);
  const wheels = ["FL", "FR", "RL", "RR"].map((id) => {
    const wheel = scene.getObjectByName("Tire" + id);
    wheel.userData.radius = wheel.position.y;
    return wheel;
  });
  const windows = [];
  let brakeLight;
  scene.traverse((part) => {
    if (!part.isMesh) return;
    const mat = part.material;
    mat.envMap = reflection;
    mat.envMapIntensity = 0.32;
    if (mat.name === "Glazing") {
      windows.push(part);
      mat.depthWrite = false;
    } else {
      part.castShadow = true;
    }
    if (mat.name === "BrakeLens") brakeLight = mat;
  });
  if (!brakeLight || !windows.length)
    throw Error("Missing glass or brake lenses on " + index);
  const controls =
    index === 1 ? quattroDriver(car, scene) : makeDriver(scene, index);
  const hands = createHands(car, scene, index);
  const driver = {
    ...controls,
    update(inside, steer, v, rpm, gear, boost, body, dt = 0) {
      for (const pane of windows) pane.visible = !inside;
      controls.update(inside, steer, v, rpm, gear, boost, body, dt);
      hands.update(inside, body, dt, body?.showHands);
    },
  };
  car.userData = { wheels, driver, brakeLight, detailed: true, index };
  return car;
}
