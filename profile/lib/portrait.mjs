import sharp from 'sharp';

export async function samplePortraitGrid(imagePath, cols = 72, rows = 96, shadeSteps = 10) {
  const { data, info } = await sharp(imagePath)
    .median(3)
    .resize(cols * 3, rows * 3, { fit: 'contain', background: { r: 128, g: 128, b: 128 } })
    .grayscale()
    .sharpen({ sigma: 1.15 })
    .resize(cols, rows, { kernel: 'lanczos3' })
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
      const lifted = Math.pow(norm, 0.76);
      const darkIndex = Math.min(maxIdx, Math.max(0, Math.round(lifted * maxIdx)));
      const lightIndex = maxIdx - darkIndex;
      shades.push({ r, c, darkIndex, lightIndex });
    }
  }

  return { cols: info.width, rows: info.height, shades };
}
