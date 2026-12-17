// A moving front follows stage progress. Driving the same split again, or
// viewing a replay, reproduces the grip and light at the same point.
const climates = {
  Clear: { grip: 1, fog: 0.007, cloud: 0, rain: 0, snow: 0 },
  Rain: { grip: 0.78, fog: 0.016, cloud: 0.84, rain: 1, snow: 0 },
  Snow: { grip: 0.67, fog: 0.021, cloud: 0.8, rain: 0, snow: 1 },
  Fog: { grip: 0.94, fog: 0.035, cloud: 0.96, rain: 0, snow: 0 },
};

function rise(start, end, progress) {
  const x = Math.max(0, Math.min(1, (progress - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

export function sampleClimate(mode, biome, progress, result = {}) {
  if (mode !== "Dynamic")
    return Object.assign(result, climates[mode], { current: mode });
  const snow = biome === 2;
  const storm = snow ? climates.Snow : climates.Rain;
  const front = rise(0.025, 0.24, progress) - rise(0.56, 0.85, progress);
  const precipitation = rise(0.1, 0.31, progress) - rise(0.43, 0.64, progress);
  const mist = rise(0.47, 0.67, progress) - rise(0.67, 0.87, progress);
  result.cloud = Math.min(1, front * storm.cloud + 0.17 * mist);
  result.rain = snow ? 0 : precipitation;
  result.snow = snow ? precipitation : 0;
  result.grip = 1 - (1 - storm.grip) * precipitation - 0.06 * mist;
  result.fog = 0.007 + (storm.fog - 0.007) * precipitation + 0.023 * mist;
  result.current =
    precipitation > 0.25
      ? snow
        ? "Snow"
        : "Rain"
      : mist > 0.3
        ? "Fog"
        : "Clear";
  return result;
}

// Surface water lingers in the shaded Welsh forest even after the sky
// clears. Dry weather must still turn off precipitation, wipers and rain audio.
export function roadWetness(country, rain, snow) {
  return country === "Wales" ? rain + (1 - rain) * (1 - snow) * 0.32 : rain;
}
