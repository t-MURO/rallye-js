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
  await page.evaluate(async () => {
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
      rig.update(1, body, car, course, 0.028, 74);
      camera.updateProjectionMatrix();
      course.dome.position.copy(camera.position);
      course.mountains.position.copy(camera.position);
      sun.position.copy(car.position).add(new T.Vector3(-22, 30, -16));
      sun.target.position.copy(car.position);
      weather.update(0.025, body, car, camera, 1, "race");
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
  });
  for (let i = 0; i < 4; i++) {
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
