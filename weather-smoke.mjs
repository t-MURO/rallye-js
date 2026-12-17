import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { join } from "node:path";

// Render the actual stage materials from a fixed camera so the graphics
// driver compiles wet, dry, detailed-body and tyre-mark shader variants.
const server = await createServer({
  server: { host: "127.0.0.1", port: 5216, hmr: false, watch: null },
  logLevel: "error",
  plugins: [
    {
      name: "weather-test",
      resolveId(id) {
        if (id === "/weather-three.js") return id;
      },
      load(id) {
        if (id === "/weather-three.js") return 'export * from "three";';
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
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.route("**/weather-test.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<style>body{margin:0}</style><div id="world"></div>',
    }),
  );
  await page.route("**/favicon.ico", (route) => route.fulfill({ status: 204 }));
  await page.goto(server.resolvedUrls.local[0] + "weather-test.html");
  await page.evaluate(async () => {
    const [
      T,
      { makeStage },
      { createWeather },
      { detailedCar },
      { resetVehicle },
      { createRaceCamera },
    ] = await Promise.all([
      import("/weather-three.js"),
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
    const camera = new T.PerspectiveCamera(54, 16 / 9, 0.06, 850);
    renderer.setSize(960, 540);
    document.querySelector("#world").append(renderer.domElement);
    const car = await detailedCar(0, renderer);
    let weather, course;
    window.inspectWeather = (biome, progress, mode, time, reverse, view) => {
      if (!course || course.biome !== biome || reverse !== course.reverse) {
        weather?.dispose();
        course = makeStage(biome, 0, reverse);
        weather = createWeather(course, biome);
        course.scene.add(car);
      }
      weather.configure(mode, time);
      const d = progress < 1 ? course.len * progress : progress;
      course.update(d, 0);
      const body = {};
      const { route, scene, sun } = course;
      const rig = createRaceCamera(camera);
      // Include a longer run to check grime and cloud drift.
      const distance = progress === 0.38 ? 680 : 40;
      for (let j = distance; j >= 0; j--) {
        const lane = d - j * 0.62;
        resetVehicle(body, course, car, 0, lane);
        Object.assign(body, { v: 22, slip: 0.18, rearLock: 0.6 });
        const point = route.point(lane);
        car.position.set(point.x, body.height + 0.012, point.z);
        car.rotation.set(body.pitch, body.angle, body.roll, "YXZ");
        car.updateMatrixWorld(true);
        car.userData.driver.update(view === 1, 0, body.v, 4900, 2, 0.63);
        rig.update(view, body, car, course, 0.028, 72);
        camera.updateProjectionMatrix();
        weather.update(0.028, body, car, camera, view, "race");
      }
      course.dome.position.copy(camera.position);
      course.mountains.position.copy(camera.position);
      sun.position.copy(car.position).add(new T.Vector3(-22, 30, -16));
      sun.target.position.copy(car.position);
      renderer.render(scene, camera);
      const tracks = scene.getObjectByName("Tyre marks");
      return {
        weather: weather.current,
        grip: weather.grip,
        calls: renderer.info.render.calls,
        tracks: tracks.geometry.drawRange.count,
        glError: renderer.getContext().getError(),
      };
    };
  });
  const samples = [
    [0, 31, "Clear", "Day", false, "Clear"],
    [0, 0.38, "Dynamic", "Day", false, "Rain"],
    [0, 0.67, "Dynamic", "Dusk", false, "Fog"],
    [1, 38, "Rain", "Day", true, "Rain"],
    [2, 0.33, "Dynamic", "Day", false, "Snow"],
    [3, 163, "Clear", "Day", false, "Clear"],
    [1, 21, "Clear", "Day", false, "Clear"],
    [1, 21, "Rain", "Night", false, "Rain", 1],
  ];
  for (const [biome, d, mode, time, reverse, expected, view = 0] of samples) {
    const sample = await page.evaluate(
      (args) => window.inspectWeather(...args),
      [biome, d, mode, time, reverse, view],
    );
    console.log(biome, mode, d, sample);
    assert.deepEqual(errors, []);
    assert.equal(sample.weather, expected);
    assert.equal(sample.glError, 0);
    assert.ok(sample.tracks > 0);
    if (process.env.SHOTS)
      await page.screenshot({
        path: join(
          process.env.SHOTS,
          `weather-${biome}-${expected}${view ? "-cockpit" : ""}.jpg`,
        ),
      });
  }
} finally {
  await browser.close();
  await server.close();
}
