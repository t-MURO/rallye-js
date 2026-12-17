import { surveys } from "./world-surveys.js";
import { regions } from "./regions.js";

// The index selects a palette as well as a country. The two Pacific stages
// occupy slots 2 and 3 only in the world catalog, leaving every old ID intact.
const worlds = [
  ["Ouninpohja", { width: 3.85, sites: [["bridge", 5174, 22]] }],
  ["Col de Turini", { width: 3.55, sites: [["village", 4856, 68]] }],
  [
    "Whaanga Coast",
    {
      country: "New Zealand",
      biome: 0,
      flag: 10,
      width: 3.63,
      density: 0.46,
      coastal: true,
      roughness: 0.011,
      palette: [
        "Gravel",
        0.79,
        0xc0ad8e,
        0x829453,
        0x34634a,
        0xc0e1e9,
        0x629cd6,
      ],
    },
  ],
  [
    "Mineshaft",
    {
      country: "Australia",
      biome: 0,
      flag: 11,
      width: 3.95,
      density: 1.75,
      roughness: 0.016,
      jump: 3896,
      palette: [
        "Gravel",
        0.76,
        0xb4764a,
        0xaaa260,
        0x586840,
        0xffd5a5,
        0x749fc9,
      ],
    },
  ],
  ["Tarzan", { density: 1.48 }],
  ["Fafe", { jump: 3855 }],
  ["Isegami’s Tunnel", { tunnel: [2019, 10000, 154] }],
  ["Sweet Lamb", { density: 0.49 }],
  [
    "Monte Lerno",
    {
      biome: 3,
      jump: 5639,
      roughness: 0.019,
      density: 0.67,
      palette: [
        "Gravel",
        0.74,
        0xc39872,
        0xaca164,
        0x626e43,
        0xfce6be,
        0x6ba0cb,
      ],
    },
  ],
  ["Panzerplatte", { concrete: true }],
];
const spacing = 4;
export function worldStage(index, base, reverse = false) {
  const [name, { country = base[0], flag = index, palette, ...detail }] =
    worlds[index];
  const [surface, grip, road, grass, leaf, haze, sky] = palette ?? [
    base[2],
    ...base.slice(4),
  ];
  const survey = surveys[index];
  const len = spacing * (survey.heading.length - 1);
  const seed = 3061 + index * 73;
  const character = {
    ...regions[country],
    country,
    flag,
    seed,
    variant: 3,
    tunnel: false,
    fords: false,
    sites: [],
    seaLevel: survey.elevation,
    ...detail,
  };
  return {
    index,
    country,
    name,
    surface,
    grip,
    road,
    grass,
    leaf,
    haze,
    sky,
    biome: character.biome ?? index,
    seed,
    character,
    variant: 3,
    reverse,
    id: [index, 3, reverse ? "r" : "f"].join("-"),
    len,
    km: len / 1000,
    survey,
  };
}

export function measuredProfile(survey) {
  const { heading, grade } = survey;
  const crests = [],
    hairpins = [];
  const sample = (values, d) => {
    const x = Math.max(0, Math.min(values.length - 1, d / spacing));
    const i = Math.min(Math.floor(x), values.length - 2);
    return (values[i] + (values[i + 1] - values[i]) * (x - i)) / 10000;
  };
  // Find the apex of a sustained change in bearing. Unwrapped headings
  // preserve a turn across north and allow a single unpaired hairpin.
  let start = 0,
    sign = 0;
  for (let i = 1; i < heading.length; i++) {
    const turn = Math.sign(heading[i] - heading[i - 1]);
    if ((turn && turn !== sign) || i === heading.length - 1) {
      const end = i - 1;
      if (Math.abs(heading[end] - heading[start]) > 24400) {
        const half = (heading[start] + heading[end]) / 2;
        let apex = start;
        while (apex < end && sign * (heading[apex] - half) < 0) apex++;
        hairpins.push(apex * spacing);
      }
      start = end;
      sign = turn;
    }
    if (grade[i - 1] > 0 && grade[i] <= 0 && grade[i - 8] - grade[i + 8] > 385)
      crests.push(i * spacing);
  }
  return {
    heading: (d) => sample(heading, d),
    slope: (d) => sample(grade, d),
    hairpins,
    crests,
  };
}
