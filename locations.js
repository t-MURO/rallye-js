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
];

export function stageChoices(index) {
  const [, name, , km] = stages[index];
  return [[name, km], ...alternatives[index]];
}

export function stageInfo(index, variant = 0, reverse = false) {
  const [country, , surface, , grip, road, grass, leaf, haze, sky] =
    stages[index];
  const [name, km] = stageChoices(index)[variant];
  const len = Math.round(km * 1000);
  const biome = index;
  const seed = 987 + index * 71 + variant * 151;
  const character = { country, seed, variant };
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
