/**
 * Outils de mesure de la « grille top 10 » : serveur du jeu construit, tailles des cibles tactiles,
 * contraste réel des textes (couleur du texte, alpha et opacités composés, comparée aux pixels
 * réellement peints derrière lui).
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import sharp from 'sharp';

const RACINE = new URL('../../dist/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json' };

/** Sert dist/ sur un port libre. */
export async function servir() {
  const serveur = createServer((req, res) => {
    const chemin = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    let f = join(RACINE, chemin);
    if (!f.startsWith(RACINE) || !existsSync(f) || statSync(f).isDirectory()) f = join(RACINE, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  await new Promise((r) => serveur.listen(0, r));
  return { url: `http://127.0.0.1:${serveur.address().port}/`, fermer: () => serveur.close() };
}

const lin = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
export const luminance = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
/** Rapport de contraste WCAG entre deux couleurs opaques. */
export function contraste(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Cibles tactiles visibles : boutons, onglets, bascules. */
export function cibles(page) {
  return page.evaluate(() => {
    const vus = [];
    for (const e of document.querySelectorAll('#jeu button, #jeu a, #jeu label.bascule')) {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      if (r.width === 0 || r.height === 0 || s.visibility === 'hidden' || s.display === 'none') continue;
      if (r.bottom < 0 || r.top > innerHeight) continue;
      const nom = e.getAttribute('data-action') ?? e.getAttribute('aria-label') ?? e.textContent.trim().slice(0, 24);
      vus.push({ nom, classe: e.className, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 });
    }
    return vus;
  });
}

/**
 * Contraste de chaque texte visible. On relève la couleur calculée (alpha × opacités des parents),
 * puis on photographie l'écran sans les textes : chaque texte est comparé aux pixels qu'il recouvre.
 * `ratio` : contre la couleur moyenne du fond ; `pire` : contre le dixième des pixels le moins favorable.
 */
export async function contrastes(page, { ignorer = '' } = {}) {
  const textes = await page.evaluate((ignorer) => {
    const out = [];
    const rgba = (s) => {
      const m = s.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 1];
      return [m[0], m[1], m[2], m[3] ?? 1];
    };
    for (const e of document.querySelectorAll('#jeu *')) {
      if (e.closest('svg') || (ignorer && e.closest(ignorer))) continue;
      const noeuds = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
      if (!noeuds.length) continue;
      const s = getComputedStyle(e);
      if (s.visibility === 'hidden') continue;
      const plage = document.createRange();
      plage.setStartBefore(noeuds[0]);
      plage.setEndAfter(noeuds[noeuds.length - 1]);
      const b = plage.getBoundingClientRect();
      const r = { left: b.left, right: b.right, top: b.top, bottom: b.bottom };
      if (b.width < 2 || b.height < 2 || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue;
      let opacite = 1;
      let cache = false;
      for (let p = e; p && p.id !== 'jeu'; p = p.parentElement) {
        const ps = getComputedStyle(p);
        opacite *= Number(ps.opacity);
        if (ps.display === 'none') cache = true;
        // Un panneau qui défile ne montre que ce qui tient dans son cadre.
        if (/auto|scroll|hidden/.test(ps.overflowY) && p !== e) {
          const pr = p.getBoundingClientRect();
          r.top = Math.max(r.top, pr.top);
          r.bottom = Math.min(r.bottom, pr.bottom);
          if (r.bottom - r.top < 2) cache = true;
        }
      }
      if (cache || opacite < 0.05) continue;
      const c = rgba(s.color);
      out.push({
        texte: noeuds.map((n) => n.textContent.trim()).join(' ').slice(0, 40),
        classe: `${e.tagName.toLowerCase()}.${e.className || e.parentElement.className}`,
        taille: parseFloat(s.fontSize),
        couleur: c.slice(0, 3),
        alpha: c[3] * opacite,
        degrade: c[3] === 0 || s.webkitTextFillColor === 'rgba(0, 0, 0, 0)',
        // Arrondi vers l'intérieur : aucun pixel du voisinage ne se glisse dans la mesure.
        x: Math.max(0, Math.ceil(r.left)), y: Math.max(0, Math.ceil(r.top)),
        w: Math.floor(Math.min(innerWidth, r.right)) - Math.max(0, Math.ceil(r.left)), h: Math.floor(Math.min(innerHeight, r.bottom)) - Math.max(0, Math.ceil(r.top)),
      });
    }
    return out;
  }, ignorer);
  const style = await page.addStyleTag({ content: '#jeu *{transition:none!important;color:transparent!important;text-shadow:none!important;-webkit-text-stroke:0!important;caret-color:transparent!important}#jeu *::placeholder{color:transparent!important}' });
  const png = await page.screenshot({ scale: 'css' });
  await style.evaluate((e) => e.remove());
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const mesures = [];
  for (const t of textes) {
    if (t.degrade) continue;
    const ratios = [];
    const somme = [0, 0, 0];
    let n = 0;
    for (let y = t.y; y < Math.min(info.height, t.y + t.h); y += 2) {
      for (let x = t.x; x < Math.min(info.width, t.x + t.w); x += 2) {
        const i = (y * info.width + x) * 3;
        const fond = [data[i], data[i + 1], data[i + 2]];
        const encre = t.couleur.map((v, k) => v * t.alpha + fond[k] * (1 - t.alpha));
        ratios.push(contraste(encre, fond));
        for (let k = 0; k < 3; k++) somme[k] += fond[k];
        n++;
      }
    }
    if (!n) continue;
    const moyen = somme.map((v) => v / n);
    const encre = t.couleur.map((v, k) => v * t.alpha + moyen[k] * (1 - t.alpha));
    ratios.sort((a, b) => a - b);
    mesures.push({ texte: t.texte, classe: t.classe, taille: t.taille, ratio: contraste(encre, moyen), pire: ratios[Math.floor(ratios.length * 0.1)] });
  }
  return mesures;
}
