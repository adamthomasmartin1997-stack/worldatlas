// Measures the colours of every flag by area: each flag-icons SVG is drawn at 160×120 in
// headless Chromium and its pixels are sorted into colour families. A family counts when it
// covers at least 2% of the flag, so a coat of arms doesn't decide a flag's colours
// (Mexico is green, white and red, not the colours of its eagle).
// Writes data/flag-colours.json, which build-data.mjs reads. Run: npm run data:flag-colours
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

const require = createRequire(import.meta.url);
// Playwright isn't a project dependency: this uses the copy installed alongside Chromium.
const { chromium } = require('playwright');
const FLAG_DIR = dirname(require.resolve('flag-icons/package.json')) + '/flags/4x3';
const MIN_SHARE = 0.02;

// Same families as build-data.mjs had for fills, applied per pixel (HSL hue bands).
const FAMILY_JS = `(r, g, b) => {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d < 0.12) return l > 0.75 ? 'white' : l < 0.25 ? 'black' : 'grey';
  let hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue = (hue * 60 + 360) % 360;
  if (hue < 15 || hue >= 330) return 'red';
  if (hue < 40) return 'orange';
  if (hue < 70) return 'yellow';
  if (hue < 170) return 'green';
  if (hue < 260) return 'blue';
  return 'purple';
}`;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<canvas width="160" height="120"></canvas>');
const out = {};
for (const file of readdirSync(FLAG_DIR).filter((f) => f.endsWith('.svg')).sort()) {
  const svg = readFileSync(`${FLAG_DIR}/${file}`, 'utf8');
  out[file.replace('.svg', '').toUpperCase()] = await page.evaluate(async ({ svg, familySrc, minShare }) => {
    const family = new Function(`return ${familySrc}`)();
    const img = new globalThis.Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const ctx = globalThis.document.querySelector('canvas').getContext('2d');
    ctx.clearRect(0, 0, 160, 120);
    ctx.drawImage(img, 0, 0, 160, 120);
    const px = ctx.getImageData(0, 0, 160, 120).data;
    const counts = {};
    let total = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 128) continue;
      const f = family(px[i], px[i + 1], px[i + 2]);
      counts[f] = (counts[f] ?? 0) + 1;
      total++;
    }
    return Object.entries(counts).filter(([f, n]) => f !== 'grey' && n / total >= minShare).sort((a, b) => b[1] - a[1]).map(([f]) => f);
  }, { svg, familySrc: FAMILY_JS, minShare: MIN_SHARE });
}
await browser.close();
writeFileSync('data/flag-colours.json', JSON.stringify({ note: 'Colour families covering at least 2% of each flag, largest first, keyed by ISO alpha-2. Made by scripts/flag-colours.mjs from flag-icons (MIT).', flags: out }, null, 1) + '\n');
console.log(`Wrote colours for ${Object.keys(out).length} flags`);
