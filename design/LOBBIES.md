# Live rallies

Open the same served copy of Rallye JS in each browser. On the host machine, run `npm run build` then `npm run serve`. The default address [127.0.0.1:4173](http://127.0.0.1:4173/) works for two tabs or browser profiles on that machine. Other devices need a reachable server address, as described in [hosting](COMPETITION.md). The standalone HTML needs the served game for this mode.

1. Choose a car, stage, direction, time of day and weather on the host. Open **Events → Live lobby**, enter a driver name and choose 5, 10, 15 or 30 seconds between starts. Select **Create room**.
2. Share the six-character invite code with the other drivers. Each opens **Live lobby** on the same server, enters a unique name and the code, and selects **Join room**.
3. Two to eight drivers must mark themselves ready. Only the host can select **Start rally**. The first start is eight seconds later. Each driver follows in joining order, separated by the selected interval.
4. The room fixes the car and stage, uses factory tuning, automatically fits tires and enables damage. Gearbox and camera remain personal preferences. The time display in the car shows local driving time. The race caption reports another driver's progress. The results list updates until each driver finishes or retires.

## Timing and privacy

The server measures the time from each driver's assigned start until it receives that driver's finish. It adds three seconds per reset. Pauses, slow loading beyond the assigned start and network latency count toward the official time. You cannot restart during a live rally. Closing or leaving a race retires your entry. On the start list, if the host leaves, the next driver becomes host. A driver with no update for 35 seconds is disconnected.

A room is an invitation-only time trial for friends. Cars do not collide or appear on the same road. The server checks stage settings, start order, identity and a minimum duration. Progress and reset counts come from the client. The server does not simulate or adjudicate driving.

The room code, alias, stage setup, readiness, progress, penalties and times live in server memory. Room members can see one another's aliases and status. An individual token authorizes actions and stays in that tab. A race never posts a score to the public leaderboard. Inactive rooms and rooms older than 90 minutes expire. A server restart clears all rooms.

## Verification

Run `node --test lobby.test.js` for HTTP tests of two drivers, disconnects, capacity, credentials and staggered timing. Run `node lobby-smoke.mjs` for a Chrome host and guest on an isolated local server. The browser test uses real countdowns, drives both cars with the existing test pilot in accelerated simulation and verifies live progress and results in both profiles.
