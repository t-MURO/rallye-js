# Rallye JS championships

Each round is one original timed stage. The calendars draw on the events and ordering of four rally seasons. They mix model years and use fictional drivers, service rules and points. Every car is available from the start in its garage class.

| Cup                          | Rounds | Distance | Calendar inspiration                                                                                                                |
| ---------------------------- | -----: | -------: | ----------------------------------------------------------------------------------------------------------------------------------- |
| Group 4 · 1975               |      6 | 24.41 km | [1975](https://www.motorsport.com/category/rally/schedule/1975/past/) · Monte Carlo, Sweden, Safari, Acropolis, Finland and Sanremo |
| Group B · 1983–86            |      7 | 42.18 km | [1985](https://www.motorsport.com/wrc/schedule/1985/) · Portugal and a forest finale in Wales                                       |
| Group A · 1992–99            |      8 | 49.86 km | [1993](https://www.motorsport.com/wrc/schedule/1993/) · Kenya, Greece and a long Finnish round                                      |
| World Rally Cars · 1997–2004 |     10 | 55.77 km | [2004](https://www.tntsports.co.uk/wrc/_sto481793/story.shtml) · Germany and Japan join a tour of all ten countries                 |

## Scoring and saves

The eight drivers earn 10, 8, 6, 5, 4, 3, 2 and 1 point in finishing order. Most stage wins break a championship tie, then the lowest cumulative time. Recovery penalties count once. Drivers have 20 workshop minutes between stages. Repairs consume that budget without adding race time.

Finishing a stage saves the results, wear and career profile together. A draft service order persists while you look at the standings or exit the game. Confirming service saves the next start-line condition. You can change gearbox and tires on the briefing screen or in the service park. Only the Tires repair restores tire condition. Leaving mid-stage restores that start. Ten achievements and the best result per cup and difficulty carry over to new seasons.

## Rival calibration

The baseline comes from 900 automated runs in daylight and dynamic weather. To repeat the measurement, run `MATRIX=1 GARAGE=1 npm run roads > /tmp/pace.log` and then `node design/rival-pace.mjs /tmp/pace.log`. For each of the 60 route directions take the median across 15 cars. For each car average its time divided by the corresponding route median. These values form the route and car tables in `rivals.js`.

Seven named drivers per cup have individual pace, surface preferences and incident risks. A seed fixes their form and delays for each stage. The player's speed never influences their times. Longer stages and rain raise the chance of a spin, overshoot or puncture.

Across 1,000 seeds per cup and difficulty, the fastest rival on each stage averaged 45–46 km/h on Easy, 56–58 on Club and 65–67 on Expert over a full calendar. Roughly 8–9% of rival runs incurred a delay. These are in-game targets. Run `node design/rival-pace.mjs` to reproduce the measurements. Run `node --test career.test.js` to check the pace bands, scoring and save behavior.

## Timing controls

Each stage has four equal-distance sectors. The game allocates the fastest rival’s stage time across them using corner curvature, braking, acceleration, ice, villages and the weather. The HUD shows the cumulative gap at each control. Open **Sector times** at the finish to see the individual gains and losses. The season keeps these details with the stage result. Ghost races use the downloaded driver’s first recorded passage through each control instead.
