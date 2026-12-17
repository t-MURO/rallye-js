import { chromium } from "playwright";
import { createServer } from "vite";
import { writeFile, mkdir } from "node:fs/promises";
import { cars } from "../garage.js";
import { stages } from "../locations.js";

// Render thumbnails from the same GLBs and world geometry used for racing.
// Keep the browser open across the set to reuse the reflection probes.
const server = await createServer({
  server: { host: "127.0.0.1", hmr: false, watch: null, port: 5241 },
  logLevel: "error",
  plugins: [
    {
      name: "gallery",
      resolveId(id) {
        if (id === "/gallery-three.js") return id;
      },
      load(id) {
        if (id === "/gallery-three.js") return 'export * from "three";';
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
  const page = await browser.newPage();
  await page.route("**/gallery.html", (route) =>
    route.fulfill({ contentType: "text/html", body: '<div id="world"></div>' }),
  );
  await page.goto(server.resolvedUrls.local[0] + "gallery.html");
  await page.evaluate(async () => {
    const [T, { detailedCar }, { makeStage }] = await Promise.all([
      import("/gallery-three.js"),
      import("/detailed.js"),
      import("/stage.js"),
    ]);
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    const studio = new T.Scene();
    studio.add(new T.HemisphereLight(0xfffaf5, 0xaec1df, 2));
    const key = new T.DirectionalLight(0xfff3e5, 2.1);
    key.position.set(-5, 7, -4);
    studio.add(key);
    const rim = new T.DirectionalLight(0xe4efff, 1.3);
    rim.position.set(2, 3, 7);
    studio.add(rim);
    function save(width, height) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(renderer.domElement, 0, 0, width, height);
      return canvas.toDataURL("image/webp", 0.89).split(",")[1];
    }
    window.vehicle = async (index) => {
      const car = await detailedCar(index, renderer);
      car.userData.driver.update(false, 0, 0);
      studio.add(car);
      const camera = new T.PerspectiveCamera(18, 440 / 202, 0.04, 140);
      renderer.setSize(880, 404);
      camera.position.set(-9.5, 2.57, -6.8);
      camera.lookAt(0, 0.64, 0);
      camera.updateMatrixWorld(true);
      car.updateMatrixWorld(true);
      // Fit the painted silhouette, excluding hidden first-person parts.
      const bounds = new T.Box3();
      const p = new T.Vector3();
      car.traverseVisible((o) => {
        if (!o.isMesh || o.isInstancedMesh) return;
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++)
          bounds.expandByPoint(
            p
              .fromBufferAttribute(pos, i)
              .applyMatrix4(o.matrixWorld)
              .project(camera),
          );
      });
      camera.zoom = Math.min(
        1.9 / (bounds.max.x - bounds.min.x),
        1.85 / (bounds.max.y - bounds.min.y),
      );
      camera.updateProjectionMatrix();
      const w = renderer.domElement.width,
        h = renderer.domElement.height;
      camera.setViewOffset(
        w,
        h,
        ((bounds.max.x + bounds.min.x) * w * camera.zoom) / 4,
        (-(bounds.max.y + bounds.min.y) * h * camera.zoom) / 4,
        w,
        h,
      );
      renderer.render(studio, camera);
      studio.remove(car);
      return save(440, 202);
    };
    window.country = (index) => {
      const course = makeStage(index, 0, false);
      const { scene, route, sun, dome, mountains } = course;
      // Frame a specific landmark on each opening route. Distances and
      // lateral camera offsets are in metres, relative to the road.
      const [d, offset, height, ahead, lane, aim] = [
        [17, 1, 3, 25, -2, 2.4], // Finland
        [115, 3, 3.8, 29, 2, 2.3], // Monaco
        [19, 1.5, 2.5, 29, -1, 2.8], // Sweden
        [151, 1, 2.8, 25, 3, 1.8], // Kenya
        [32, -1, 3.8, 28, 2, 2.3], // Greece
        [17, 0, 2.5, 35, -3, 2.3], // Portugal
        [38, 1, 2.7, 23, 4, 2.3], // Japan
        [50, -1, 3.6, 27, 3, 1.6], // Wales
        [34, -1, 3.1, 28, 3, 2.3], // Italy
        [418, -1, 4, 28, 3, 1.5], // Germany
      ][index];
      course.update(d, 1);
      const camera = new T.PerspectiveCamera(49, 440 / 234, 0.04, 850);
      renderer.setSize(880, 468);
      const start = route.point(d, offset),
        end = route.point(d + ahead, lane);
      camera.position.set(start.x, course.y(d) + height, start.z);
      camera.lookAt(end.x, course.y(d + ahead) + aim, end.z);
      dome.position.copy(camera.position);
      mountains.position.copy(camera.position);
      sun.position.copy(camera.position).add(new T.Vector3(-22, 30, -16));
      sun.target.position.copy(camera.position);
      renderer.render(scene, camera);
      const result = save(440, 234);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      sun.shadow.dispose();
      return result;
    };
  });
  const dir = process.env.PREVIEW_DIR ?? "previews";
  await mkdir(dir, { recursive: true });
  for (const [type, items] of [
    ["vehicle", cars],
    ["country", stages],
  ]) {
    if (process.env.TYPE && process.env.TYPE !== type) continue;
    for (const [index, [name]] of items.entries()) {
      const data = await page.evaluate(
        ([type, i]) => window[type](i),
        [type, index],
      );
      const buf = Buffer.from(data, "base64");
      if (buf.length < 1800 || buf.toString("ascii", 8, 12) !== "WEBP")
        throw Error("Invalid preview for " + name);
      await writeFile(dir + "/" + type + "-" + index + ".webp", buf);
      console.log(index, name, buf.length);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
