import { historic } from "./historic.js";
// The order is part of the save format. Append new entries to keep personal
// bests and garage selections associated with their original vehicle.
export const cars = [
  ["Subaru Impreza WRC", "1997", 300, 1230, 0x1052f4, 0xffdb14, "WRC"],
  ["Audi Sport quattro S1", "1985", 476, 1090, 0xf5f2e7, 0xfabb12, "GROUP B"],
  [
    "Mitsubishi Lancer Evo VI",
    "1999",
    310,
    1260,
    0xd71621,
    0xffffff,
    "GROUP A",
  ],
  ["Subaru Impreza WRX STI", "2004", 320, 1230, 0x075dd9, 0xffdb14, "WRC"],
  ...historic.map((entry) => entry.car),
];
