// Génère les icônes PNG à partir de public/icone.svg (Chromium de Playwright).
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const svg = readFileSync('public/icone.svg', 'utf8');
const nav = await chromium.launch();
for (const taille of [192, 512]) {
  const page = await nav.newPage({ viewport: { width: taille, height: taille } });
  await page.setContent(`<html><body style="margin:0">${svg.replace('<svg ', `<svg width="${taille}" height="${taille}" `)}</body></html>`);
  writeFileSync(`public/icone-${taille}.png`, await page.screenshot({ omitBackground: true }));
}
await nav.close();
