# Racing on the same server

For shared times, players need to open the game on the same host. Each server has its own rankings. The standalone HTML, development server and release server all use the same game code.

## Play locally

Use Node.js with the built-in `node:sqlite` module. This release was tested with Node 26.8. From the repository root, run

```sh
npm ci
npm run build
npm run serve
```

Open [the game](http://127.0.0.1:4173/). The server reads the built page on startup, sends gzip to supported browsers and handles timing requests on the same origin. Restart it after rebuilding. For development, `npm run dev` and `npm run preview` expose the same API. Use only one server on a given port.

To play without a server, open `dist/index.html`. Career, repairs, daily and weekly presets, timing and file exchange work offline. The served game also keeps working if the timing service drops out after the page loads.

## Pick an event

- **Time trial** uses the route and car in the main menu. Each server board separates country, route, direction, car, weather, light and road layout. You can choose your tires, gearbox and damage preference. The regular personal-best ghost compares across conditions for the same route direction and car.
- **Daily** changes at 00:00 UTC. **Weekly** starts each Monday at 00:00 UTC and uses an endurance route. Everyone gets the same car, route direction, weather, lighting and automatic tire choice. Wear is on. Gearbox and camera are up to you. Each dated challenge has its own best and ranking. Submit before it closes. An expired ghost remains available for practice.
- **Championship** and **Historic career** have their own scoring. See [career rules and calibration](SEASONS.md). These modes keep their results on your device.

Select **Events → Leaderboard** for the selected time trial, or use the leaderboard inside a challenge. The top 30 appear first, with your own best shown even if it falls outside the top 30. Tied times receive the same rank.

## Share a run

1. Finish a time trial or challenge. Choose **Leaderboard & ghost**.
2. Choose **Post time**, enter an alias and confirm the post. Nothing is submitted automatically. Only the fastest time per browser key and board remains. A recovery adds three seconds to the recorded time.
3. Choose **Race** beside a result to follow the same recorded line, or **Save file** to download a ghost. Use **Events → Load ghost file** on another device. Selecting a ghost loads its car, road and conditions. Your usual gearbox stays selected. Returning to the main menu restores the earlier menu setup.
4. During the run, green means ahead and red means behind at that control. The finish shows individual sector gains and losses. The two cars can pass through each other.

The server checks the event window, car and conditions, layout signature, time, recoveries, sample count, terrain contact and movement. A recording can be up to one hour and 1.1 MB. Positions come from the client. These plausibility checks are for friendly time trials and cannot guarantee a cheat-free result.

## Saves and privacy

Browser storage is scoped to an origin. Opening a local file, moving to a different hostname or changing port can give you a separate save. Use **Events → Driver record → Save backup** to transfer the active career, wear, repair queue, results and achievements. Use **Restore backup** in the other browser. Review the distance and season before confirming. Restore replaces that browser’s career and driver record. Ghost files and leaderboard access are separate.

A post shares your alias, stage setup, time, penalties and recorded trajectory with anyone who can reach that server. A random key is stored in this browser when you first post. The server stores its SHA-256 digest alongside the score. No email or account is required. **Events → My posted times** lets you find and remove your posts, including closed events. Removing a post removes its downloadable ghost from this server. Copies already saved by other players remain on their devices.

Keep the same browser profile and URL to manage your posts. Clearing site data removes the key. A career backup never contains that key. Use **Remove** before clearing site data if you want your times taken down.

## Host configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Release server listen address |
| `PORT` | `4173` | Release server port |
| `RALLYE_DATABASE` | `~/.rallye-js/leaderboard.sqlite` | SQLite path, also used by Vite. Use `:memory:` for disposable tests |

The database is created on first use. Put it outside the served files on a persistent disk. Shut the service down before making a file copy, or use SQLite’s backup facilities. Allow the SQLite WAL and shared-memory files to live next to the database.

For a trusted local network you can bind the release server to a LAN address. Use HTTPS for any untrusted network. When hosting publicly, put the release server behind a TLS reverse proxy, preserve the original Host header and forward both the game and `/api/rallye/v1/` on the same origin. Keep the public request body limit at least 1,100,000 bytes for ghosts. Apply IP rate limits at the network edge. The built-in limiter allows 180 reads and 25 writes per minute per connecting address and ignores forwarded IP headers, so a proxy can share this allowance across users. Avoid logging `X-Rallye-Key`. A static file host alone supports offline features.

## Check the release

`npm run hosted` starts the production server twice on temporary ports with a disposable database. It checks compression, caching, persistence and play after an outage. `npm run competition` drives two browser profiles through posting, downloading, racing, ranking and deletion on an in-memory server. `npm run backup` moves a pending service stop from the offline build into a fresh browser on the preview server.
