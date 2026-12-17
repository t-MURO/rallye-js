import { worldStage } from "./world-profile.js";
import { regions } from "./regions.js";
import { createRoute } from "./routes.js";

// Stable country indices keep existing saved selections and records separate.
export const stages = [
  [
    "Finland",
    "Ouninpohja",
    "Gravel",
    3.24,
    0.82,
    0xe9c69e,
    0x899450,
    0x254d3f,
    0xffdeb0,
    0x74add1,
  ],
  [
    "Monaco",
    "Col de Turini",
    "Tarmac",
    3.82,
    1,
    0x777983,
    0x888c57,
    0x2d594f,
    0xffd3aa,
    0x86b9dc,
  ],
  [
    "Sweden",
    "Värmland",
    "Snow",
    2.96,
    0.6,
    0xc0cede,
    0xf5f8ff,
    0x405e6d,
    0xe2edff,
    0x729bd0,
  ],
  [
    "Kenya",
    "Lake Naivasha",
    "Gravel",
    4.15,
    0.76,
    0xd58450,
    0xcca34b,
    0x817631,
    0xffcd93,
    0x80b6c1,
  ],
  [
    "Greece",
    "Bauxites",
    "Gravel",
    4.36,
    0.71,
    0xcfa975,
    0xb2a469,
    0x607041,
    0xffe6be,
    0x69a4ce,
  ],
  [
    "Portugal",
    "Fafe",
    "Gravel",
    3.92,
    0.79,
    0xc98755,
    0xa0a24d,
    0x496541,
    0xffd69f,
    0x6da8cb,
  ],
  [
    "Japan",
    "Isegami",
    "Tarmac",
    3.78,
    0.96,
    0x55595a,
    0x577243,
    0x204533,
    0xd4dfcd,
    0x7d9da2,
  ],
  [
    "Wales",
    "Dyfi",
    "Gravel",
    4.08,
    0.72,
    0x896848,
    0x687d3b,
    0x294838,
    0xc3cfcd,
    0x759299,
  ],
  [
    "Italy",
    "Sanremo",
    "Tarmac",
    4.24,
    0.98,
    0x787777,
    0x989751,
    0x52603c,
    0xffdaa8,
    0x72a3cc,
  ],
  [
    "Germany",
    "Mosel",
    "Tarmac",
    3.86,
    0.97,
    0x868581,
    0x91a152,
    0x486136,
    0xf5e2bd,
    0x81a8c0,
  ],
];

const alternatives = [
  [
    ["Päijälä", 4.88],
    ["Lake District", 13.6],
  ],
  [
    ["Peïra Cava", 5.46],
    ["Alpine Traverse", 11.52],
  ],
  [
    ["Finnskogen", 4.28],
    ["Icebound Lakes", 10.8],
  ],
  [
    ["Sleeping Warrior", 5.98],
    ["Rift Valley", 16.4],
  ],
  [
    ["Elatia", 6.14],
    ["Parnassus", 14.72],
  ],
  [
    ["Arganil", 5.86],
    ["Serra da Lousã", 13.94],
  ],
  [
    ["Ena", 5.26],
    ["Mikawa Highlands", 12.64],
  ],
  [
    ["Hafren", 5.62],
    ["Clocaenog Forest", 15.18],
  ],
  [
    ["Colle d’Oggia", 5.74],
    ["Ligurian Alps", 13.88],
  ],
  [
    ["Baumholder", 5.46],
    ["Saar Valley", 14.26],
  ],
];

export function stageChoices(index) {
  const [, name, , km] = stages[index];
  return [[name, km], ...alternatives[index]];
}

export const worldStages = stages.map((base, index) => worldStage(index, base));

export function stageInfo(index, variant = 0, reverse = false) {
  if (variant === 3) return worldStage(index, stages[index], reverse);
  const [country, , surface, , grip, road, grass, leaf, haze, sky] =
    stages[index];
  const [name, km] = stageChoices(index)[variant];
  const len = Math.round(km * 1000);
  const region = regions[country];
  const biome = region?.biome ?? index;
  const seed = 987 + index * 71 + variant * 151;
  const character = { ...region, country, seed, variant, flag: index };
  return {
    index,
    country,
    name,
    surface,
    km,
    len,
    grip,
    road,
    grass,
    leaf,
    haze,
    sky,
    biome,
    seed,
    character,
    variant,
    reverse,
    id: [index, variant, reverse ? "r" : "f"].join("-"),
  };
}

export function previewRoute(index, variant, reverse) {
  const info = stageInfo(index, variant, reverse);
  return { ...info, route: createRoute(info) };
}
