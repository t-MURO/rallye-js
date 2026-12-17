import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { leaderboardPlugin } from "./vite-leaderboard.js";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// The standalone HTML has no HTTP content encoding. Compress each car separately
// so selecting one vehicle doesn't require inflating the entire garage.
const inlineCars = {
  name: "inline-rally-cars",
  enforce: "pre",
  apply: "build",
  async load(id) {
    if (!id.endsWith(".glb?url&inline")) return;
    const file = id.split("?")[0];
    this.addWatchFile(file);
    const bytes = gzipSync(await readFile(file));
    return (
      'export default "data:application/gzip;base64,' +
      bytes.toString("base64") +
      '"'
    );
  },
};
export default defineConfig({
  plugins: [inlineCars, viteSingleFile(), leaderboardPlugin()],
});
