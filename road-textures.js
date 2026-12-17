import { CanvasTexture, RepeatWrapping } from "three";

// One repeating strip covers the entire 18 m verge-to-verge cross section.
// Keep the texture neutral so the road, rock and grass vertex colors still
// respond to the stage palette, weather and light.
export function createRoadTexture(stage, character = {}, detail = 1) {
  const size = 1024 * detail,
    length = 1536 * detail;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = length;
  const ctx = canvas.getContext("2d");
  let seed = 1985 + stage;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const image = ctx.createImageData(size, length);
  const tarmac = stage === 1;
  const snow = stage === 2;
  const grain = tarmac ? 29 : snow ? 23 : 52;
  for (let row = 0, i = 0; row < length; row++) {
    const t = (row / length) * Math.PI * 2;
    const drift = 0.095 * Math.sin(t * 3) + 0.055 * Math.sin(t * 5 + 2);
    const wear = 0.75 + 0.19 * Math.sin(t * 2) + 0.06 * Math.sin(t * 11);
    for (let x = 0; x < size; x++, i += 4) {
      const lane = 18 * (x / size - 0.5);
      const rut = Math.abs(Math.abs(lane + drift) - 0.89);
      let value = 222 + grain * (random() + random() - 0.9);
      if (Math.abs(lane) < 4.8) {
        value -= Math.max(0, 1 - rut * 2.2) * wear * (tarmac ? 24 : 47);
        value += Math.sin(lane * 13 + Math.sin(t * 3)) * 4;
        if (Math.abs(lane) > 3.8) value -= random() * 20;
      }
      image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  ctx.scale(detail, detail);
  // Localized patches of stones, loose gravel, salt or snow ripples.
  for (let i = 0; i < 430; i++) {
    const x = random() * 1024;
    const edge = Math.abs(x / 1024 - 0.5) * 18;
    const y = random() * 1536;
    for (let j = 0; j < (edge > 3.4 ? 55 : 18); j++) {
      const u = x + (random() - 0.5) * 65,
        v = y + (random() - 0.5) * 102;
      const r = 0.7 + random() ** 3 * (edge > 4 ? 4 : tarmac ? 0.8 : 2);
      ctx.fillStyle = snow ? "#52607530" : "#291f1745";
      ctx.fillRect(u, v, r * 1.32, r);
      ctx.fillStyle = "#ffffff9c";
      ctx.fillRect(u, v - 0.6, r, r * 0.48);
    }
  }
  // Old braking marks and broken tread blocks run in both directions. The
  // ends taper out before the texture seam, independent of the racing line.
  for (let i = 0; i < 17; i++) {
    const center = 512 + (random() - 0.5) * 200;
    const y = 12 + random() * 1010,
      span = 130 + random() * 350;
    const slope = (random() - 0.5) * 48;
    for (const side of [-1, 1]) {
      for (let j = 0; j < span; j += 5) {
        const f = j / span;
        const alpha = Math.sin(Math.PI * f) * (tarmac ? 0.18 : 0.115);
        const x = center + side * 49 + slope * f * f;
        ctx.fillStyle = `rgba(30,26,26,${alpha})`;
        ctx.fillRect(x - 6, y + j, 12, 5);
        for (const offset of [-6, 1]) {
          ctx.fillRect(x + offset, y + j, 5, 2.4);
          ctx.fillRect(x + offset + 2, y + j + 2, 2, 2);
        }
      }
    }
  }
  if (tarmac) {
    ctx.strokeStyle = "#302a2a80";
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 36; i++) {
      let x = 265 + 480 * random(),
        y = random() * 1536;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 11; j++)
        ctx.lineTo((x += 9 * (random() - 0.54)), (y += random() * 8));
      ctx.stroke();
    }
  }
  if (character.country === "Wales") {
    ctx.fillStyle = "#321e1666";
    for (let i = 0; i < 45; i++) {
      const side = i % 2 ? 1 : -1;
      ctx.fillRect(
        1024 / 2 + side * (42 + random() * 21),
        random() * 1536,
        3 + random() * 4,
        45 + random() * 115,
      );
    }
  }
  // Distant terrain clamps to the edge of the strip. A quiet edge avoids
  // stretching a single stone into a dark line across a hillside.
  ctx.fillStyle = "#e1e1e1";
  ctx.fillRect(0, 0, 6, 1536);
  ctx.fillRect(1024 - 6, 0, 6, 1536);
  const map = new CanvasTexture(canvas);
  map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}
