import { cars } from "./garage.js";
import { historic } from "./historic.js";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { join } from "node:path";

// Compile each cabin and render the mirror pass with actual stage geometry.
const server = await createServer({
  server: { host: "127.0.0.1", port: 5221, hmr: false, watch: null },
  logLevel: "error",
  plugins: [
    {
      name: "instrument-test",
      resolveId(id) {
        if (id === "/instrument-three.js") return id;
      },
      load(id) {
        if (id === "/instrument-three.js") return 'export * from "three";';
      },
    },
  ],
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 765 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.route("**/instrument-test.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<style>body{margin:0}</style><div id="world"></div>',
    }),
  );
  await page.route("**/favicon.ico", (route) => route.fulfill({ status: 204 }));
  await page.goto(server.resolvedUrls.local[0] + "instrument-test.html");
  const targets = await Promise.all(
    historic.map(async ({ slug }) => {
      const file = new URL(
        "./models/historic/" + slug + ".json",
        import.meta.url,
      );
      const { screen, dials, lamps } = JSON.parse(await readFile(file, "utf8"));
      const primary = screen ?? dials.find(([key]) => key === "rpm").slice(1);
      return { primary, points: [...dials, ...lamps] };
    }),
  );
  await page.evaluate(async (targets) => {
    const [
      T,
      { makeStage },
      { createWeather },
      { detailedCar },
      { resetVehicle },
      { createRaceCamera },
    ] = await Promise.all([
      import("/instrument-three.js"),
      import("/stage.js"),
      import("/weather.js"),
      import("/detailed.js"),
      import("/physics.js"),
      import("/camera.js"),
    ]);
    const renderer = new T.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(1360, 765);
    document.querySelector("#world").append(renderer.domElement);
    const camera = new T.PerspectiveCamera(72, 16 / 9, 0.04, 850);
    const rig = createRaceCamera(camera);
    const course = makeStage(0);
    const { scene, sun } = course;
    const weather = createWeather(course, 0);
    const body = {};
    let car;
    function checkSightlines(index) {
      // Check the actual meshes and camera rig, including gloves, roll cage,
      // instrument hood and steering wheel at the centered driving position.
      const meshes = [];
      car.traverseVisible((part) => {
        // The transparent rain and crack layer covers the entire screen.
        if (part.name === "Windshield effects" && part.material.transparent)
          return;
        if (part.isMesh) meshes.push(part);
      });
      const node = ["Display", "RevNeedle", "Needle", "Display"][index];
      const layout = targets[index - 4];
      const cluster = node
        ? car.getObjectByName(node).getWorldPosition(new T.Vector3())
        : car.localToWorld(new T.Vector3(...layout.primary));
      const ray = new T.Raycaster();
      function check(target, label, height, reach) {
        const direction = target.clone().sub(camera.position);
        // Original mechanical gauge spindles protrude up to 11 mm.
        ray.near = camera.near;
        ray.far = direction.length() - 0.012;
        ray.set(camera.position, direction.normalize());
        const hit = ray.intersectObjects(meshes, false)[0];
        if (hit) {
          const object = hit.object;
          throw new Error(
            `Car ${index} seat ${height}/${reach} cm, ${label} blocked by ${object.parent.name} / ${object.name}`,
          );
        }
      }
      for (const seatHeight of [-5, 0, 5])
        for (const seatReach of [-8, 0, 8]) {
          rig.update(1, { ...body, seatHeight, seatReach }, car, course, 0, 74);
          check(cluster, "instrument", seatHeight, seatReach);
          if (layout && !seatHeight && !seatReach)
            for (const [label, x, y, z] of layout.points)
              check(car.localToWorld(new T.Vector3(x, y, z)), label, 0, 0);
          for (const x of [-0.14, 0, 0.14]) {
            const aim = new T.Vector3(x, 0, -1).applyQuaternion(car.quaternion);
            const target = camera.position.clone().addScaledVector(aim, 5);
            check(target, "road at " + x, seatHeight, seatReach);
          }
        }
    }
    window.inspectInstruments = async (index, night) => {
      if (car) scene.remove(car);
      car = await detailedCar(index, renderer);
      scene.add(car);
      const driver = car.userData.driver;
      driver.update(false, 0, 0);
      weather.configure("Clear", night ? "Night" : "Day");
      const d = 31;
      course.update(d, 0);
      resetVehicle(body, course, car, index, d);
      const point = course.route.point(d);
      car.position.set(point.x, body.height + 0.012, point.z);
      car.rotation.set(body.pitch, body.angle, body.roll, "YXZ");
      const speed = 16;
      Object.assign(body, {
        v: speed,
        night: Number(night),
        lights: night,
        pressure: night ? 0.8 : 0,
        rpm: night ? body.shiftPoint + 110 : 3700,
        gear: 2,
        boost: night ? 0.99 : 0.34,
        damage: night ? 0.67 : 0,
        throttle: 0.9,
      });
      driver.update(
        true,
        0,
        body.v,
        body.rpm,
        body.gear,
        body.boost,
        body,
        0.02,
      );
      car.updateMatrixWorld(true);
      weather.update(0.025, body, car, camera, 1, "race");
      if (index >= 5 && car.userData.lightPod?.visible !== night)
        throw new Error(
          "Missing or incorrectly mounted lamp pod on car " + index,
        );
      const reflectors = new Set();
      car.traverseVisible((o) => {
        if (o.material?.name === "Lamp reflector") reflectors.add(o.material);
      });
      if (
        !reflectors.size ||
        [...reflectors].some((m) => m.emissiveIntensity > 0 !== night)
      )
        throw new Error("Headlight state mismatch on car " + index);
      checkSightlines(index);
      rig.update(1, body, car, course, 0.028, 74);
      camera.updateProjectionMatrix();
      course.dome.position.copy(camera.position);
      course.mountains.position.copy(camera.position);
      sun.position.copy(car.position).add(new T.Vector3(-22, 30, -16));
      sun.target.position.copy(car.position);
      let passes = 0,
        target;
      const render = renderer.render;
      renderer.render = function (...args) {
        passes++;
        target = renderer.getRenderTarget();
        return render.apply(this, args);
      };
      driver.mirror(renderer, scene);
      renderer.render = render;
      const samples = new Uint8Array(4 * target.width);
      renderer.readRenderTargetPixels(
        target,
        0,
        target.height / 2,
        target.width,
        1,
        samples,
      );
      const red = samples.filter((_, i) => i % 4 === 0);
      const contrast = Math.max(...red) - Math.min(...red);
      renderer.render(scene, camera);
      const pane = car.getObjectByName("Rear view");
      const projected = pane.getWorldPosition(new T.Vector3()).project(camera);
      return {
        passes,
        contrast,
        visible: car.visible,
        mirrors: pane.parent.visible,
        projected: projected.toArray(),
        calls: renderer.info.render.calls,
        glError: renderer.getContext().getError(),
      };
    };
  }, targets);
  for (let i = 0; i < cars.length; i++) {
    for (const night of [false, true]) {
      const result = await page.evaluate(
        ([i, night]) => window.inspectInstruments(i, night),
        [i, night],
      );
      const name = `cockpit-${i}-${night ? "night" : "day"}`;
      console.log(
        name,
        result.calls,
        result.projected.map((n) => n.toFixed(2)).join(", "),
      );
      assert.deepEqual(errors, []);
      assert.equal(result.glError, 0);
      assert.equal(result.passes, 1);
      assert.ok(
        result.contrast > 0,
        "mirror target should contain visible scenery",
      );
      assert.ok(result.visible && result.mirrors);
      assert.ok(result.projected.every((n) => Math.abs(n) < 1));
      if (process.env.SHOTS)
        await page.screenshot({
          path: join(process.env.SHOTS, name + ".jpg"),
          quality: 90,
        });
    }
  }
} finally {
  await browser.close();
  await server.close();
}
