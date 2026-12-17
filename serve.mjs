import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { createLeaderboard } from "./leaderboard.js";

const html = await readFile(new URL("./dist/index.html", import.meta.url));
const packed = gzipSync(html, { level: 5 });
const etag =
  'W/"' + createHash("sha256").update(html).digest("base64url") + '"';
const api = createLeaderboard();
const server = createServer((req, res) => {
  api.handle(req, res, () => {
    const path = req.url.split("?", 1)[0];
    if (path === "/favicon.ico") return res.writeHead(204).end();
    if (path !== "/" && path !== "/index.html") return res.writeHead(404).end();
    if (req.method !== "GET" && req.method !== "HEAD")
      return res.writeHead(405, { Allow: "GET, HEAD" }).end();
    res.setHeader("ETag", etag);
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Vary", "Accept-Encoding");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.headers["if-none-match"] === etag) return res.writeHead(304).end();
    const gzip = (req.headers["accept-encoding"] ?? "")
      .split(",")
      .some((s) => s.trim() === "gzip");
    if (gzip) res.setHeader("Content-Encoding", "gzip");
    const page = gzip ? packed : html;
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": page.length,
    });
    res.end(req.method === "HEAD" ? undefined : page);
  });
});
const host = process.env.HOST || "127.0.0.1";
server.listen(Number(process.env.PORT ?? 4173), host, () => {
  console.log(
    "Rallye JS and timing service at http://" +
      host +
      ":" +
      server.address().port +
      "/",
  );
});
server.on("close", () => api.close());
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => server.close());
