import { readFile, writeFile, rename } from "node:fs/promises";

// Parse the loading screen before the inline module containing the car assets.
const html = await readFile("dist/index.html", "utf8");
const module = html.match(/<script type="module"[^>]*>[\s\S]*?<\/script>/)?.[0];
if (!module || !html.includes("data:application/gzip;base64,")) {
  throw new Error("Expected a single-file build with embedded models");
}
const standalone = html
  .replace(module, "")
  .replace("</body>", () => module + "\n</body>");
await writeFile("dist/Rallye.html", standalone);
await rename("dist/Rallye.html", "dist/index.html");
