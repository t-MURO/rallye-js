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
// A file opened through a macOS symlink can be decoded as Windows-1252 by
// WebKit despite the early meta tag. Mark UTF-8 before parsing any text.
await writeFile("dist/Rallye.html", "\uFEFF" + standalone);
await rename("dist/Rallye.html", "dist/index.html");
