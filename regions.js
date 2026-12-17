// Country details are independent of the four physical road surfaces. Keeping
// a biome here lets gravel, asphalt, snow and dust share tyre and sound logic.
export const regions = {
  Greece: {
    biome: 3,
    width: 3.88,
    narrowing: 0.38,
    roughness: 0.024,
    density: 0.54,
    facades: [0xeee7d2, 0xf5ebca, 0xded8c9, 0xc0bbb1],
    roof: 0x9b4c37,
    stone: 0xc2ad91,
    landmarks: [670, 302, 492],
    cliff: true,
    fords: false,
    rhythm: [0.95, 0.84, 1.08],
    passes: [172, 760],
    rises: [0.043, -0.055, 0.084],
    crestGap: 392,
  },
  Portugal: {
    biome: 3,
    width: 3.96,
    narrowing: 0.29,
    roughness: 0.014,
    density: 1.55,
    facades: [0xefe2c4, 0xfaf2d5, 0xdca061, 0xf1d3a6],
    roof: 0xb54b2a,
    stone: 0x9f6844,
    landmarks: [344, 554, 212],
    fords: false,
    rhythm: [0.83, 0.77, 1.01],
    passes: [450, 1350],
    rises: [0.012, -0.034, 0.061],
    crestGap: 292,
  },
  Japan: {
    biome: 1,
    width: 3.25,
    narrowing: 0.21,
    roughness: 0.004,
    density: 2.55,
    facades: [0xded2ba, 0xb19879, 0xd4c9ae, 0x927c63],
    roof: 0x3b4146,
    stone: 0x596354,
    landmarks: [512, 190, 354],
    tunnel: [302, 1320, 30],
    rhythm: [0.78, 0.76, 0.88],
    passes: [192, 852],
    rises: [0.027, -0.042, 0.059],
    crestGap: 492,
  },
  Wales: {
    biome: 0,
    width: 3.87,
    narrowing: 0.32,
    roughness: 0.017,
    density: 1.9,
    facades: [0xaca89a, 0xe6e1d5, 0xded4c1, 0x989589],
    roof: 0x39464d,
    stone: 0x676650,
    landmarks: [562, 312, 764],
    fords: true,
    rhythm: [1.13, 0.97, 1.22],
    passes: [612, 1710],
    rises: [0.013, -0.024, 0.043],
    crestGap: 332,
  },
  Italy: {
    biome: 1,
    width: 3.67,
    narrowing: 0.27,
    roughness: 0.005,
    density: 1.06,
    facades: [0xf6c48c, 0xf2d295, 0xe2a083, 0xffebc6],
    roof: 0xac5534,
    stone: 0x8c8170,
    landmarks: [796, 522, 176],
    cliff: true,
    tunnel: [416, 1420, 24],
    rhythm: [0.87, 0.81, 0.95],
    passes: [294, 704],
    rises: [0.04, -0.05, 0.076],
    crestGap: 482,
  },
  Germany: {
    biome: 1,
    width: 3.7,
    narrowing: 0.25,
    roughness: 0.0035,
    density: 0.34,
    facades: [0xf2dfbd, 0xedd9be, 0xcab693, 0xf4edcf],
    roof: 0x52505b,
    stone: 0x857a63,
    landmarks: [330, 536, 132],
    tunnel: false,
    rhythm: [0.94, 1.19, 1.02],
    passes: [468, 1420],
    rises: [0.008, -0.01, 0.035],
    crestGap: 585,
  },
};

// The short Mosel stage stays in the vines. The long route alternates
// hillside lanes with the slab roads that dominate the training range.
export function isConcrete(character, d) {
  return (
    character.country === "Germany" &&
    (character.concrete ||
      character.variant === 1 ||
      (character.variant === 2 && Math.floor(d / 780) % 3 === 1))
  );
}

// Ease the bends, verge width and hillside slope into the proving ground.
// The road surface still has a crisp joint where the asphalt ends.
export function rangeWeight(character, d) {
  if (character.country !== "Germany") return 0;
  if (character.variant !== 2)
    return Number(character.concrete || character.variant === 1);
  function ease(t) {
    t = Math.min(1, Math.max(0, t));
    return t * t * (3 - 2 * t);
  }
  const section = d % 2340;
  return ease((section - 725) / 110) * ease((1615 - section) / 110);
}
