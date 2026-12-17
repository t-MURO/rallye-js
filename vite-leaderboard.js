// Dev and preview use the same API as the production server. Lazy loading
// keeps the Node-only database driver out of the offline build.
export function leaderboardPlugin() {
  function install(server) {
    let api;
    server.middlewares.use(async (req, res, next) => {
      if (!req.url.startsWith("/api/rallye/")) return next();
      try {
        const { createLeaderboard } = await import("./leaderboard.js");
        api ??= createLeaderboard();
        await api.handle(req, res, next);
      } catch (error) {
        next(error);
      }
    });
    server.httpServer?.once("close", () => api?.close());
  }
  return {
    name: "rallye-leaderboard",
    configureServer: install,
    configurePreviewServer: install,
  };
}
