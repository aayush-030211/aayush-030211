import sharp from 'sharp';

export async function samplePortraitGrid(imagePath, cols = 120, rows = 160, shadeSteps = 12) {
  const interW = cols * 3;
  const interH = rows * 3;

  const { data, info } = await sharp(imagePath)
    .resize(interW, interH, { fit: 'contain', background: { r: 128, g: 128, b: 128 } })
    .removeAlpha()
    .recomb([
      [0.58, 0.32, 0.10],
      [0.58, 0.32, 0.10],
      [0.58, 0.32, 0.10]
    ])
    .grayscale()
    .clahe({ width: 40, height: 40, maxSlope: 3 })
    .sharpen({ sigma: 1.3, m1: 1.4, m2: 2.4 })
    .resize(cols, rows, { kernel: 'lanczos3' })
    .sharpen({ sigma: 0.55, m1: 0.9, m2: 1.5 })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = new Uint8Array(data);
  const sorted = [...pixels].sort((a, b) => a - b);
  const pLow = sorted[Math.floor(sorted.length * 0.02)] ?? 0;
  const pHigh = sorted[Math.floor(sorted.length * 0.96)] ?? 255;
  const span = Math.max(1, pHigh - pLow);
  const maxIdx = shadeSteps - 1;

  const shades = [];
  for (let r = 0; r < info.height; r += 1) {
    for (let c = 0; c < info.width; c += 1) {
      const lum = pixels[r * info.width + c];
      const norm = Math.max(0, Math.min(1, (lum - pLow) / span));
      // Lift facial skin tones cleanly while keeping hair/eyes/brows dark and sharp
      const lifted = Math.pow(norm, 0.68);
      const darkIndex = Math.min(maxIdx, Math.max(0, Math.round(lifted * maxIdx)));
      const lightIndex = maxIdx - darkIndex;
      shades.push({ r, c, darkIndex, lightIndex });
    }
  }

  return { cols: info.width, rows: info.height, shades };
}
