import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.resolve(__dirname, '..', 'fonts');

let regularBuf;
let boldBuf;

async function ensureFontsLoaded() {
  if (!regularBuf) {
    regularBuf = await readFile(path.join(FONTS_DIR, 'JetBrainsMono-Regular.ttf'));
  }
  if (!boldBuf) {
    boldBuf = await readFile(path.join(FONTS_DIR, 'JetBrainsMono-Bold.ttf'));
  }
}

export async function buildSubsetFontCss(textContent) {
  await ensureFontsLoaded();
  const uniqueChars = [...new Set((' 0123456789.-:()' + textContent).split(''))].join('');

  const [regSubset, boldSubset] = await Promise.all([
    subsetFont(regularBuf, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(boldBuf, uniqueChars, { targetFormat: 'woff2' })
  ]);

  const regB64 = Buffer.from(regSubset).toString('base64');
  const boldB64 = Buffer.from(boldSubset).toString('base64');

  return `
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400;
  src: url(data:font/woff2;base64,${regB64}) format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url(data:font/woff2;base64,${boldB64}) format('woff2');
}`;
}
