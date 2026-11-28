import { Rng } from '../core/rng';
import { css, mixRGB, rgb } from './colors';
import type { Palette } from './palettes';

/**
 * Ciel peint d'un quartier : dégradé, astre et halo, étoiles, nuages,
 * puis trois plans de silhouettes de la ville (pré-rendus une fois, hors de la boucle).
 */
export function paintSky(p: Palette, index: number, w: number, h: number, horizon: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext('2d');
  if (!g) return c;
  const rng = new Rng(1000 + index * 77);

  const grad = g.createLinearGradient(0, 0, 0, horizon);
  grad.addColorStop(0, p.ciel[0]);
  grad.addColorStop(0.55, p.ciel[1]);
  grad.addColorStop(1, p.ciel[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  // Étoiles (sauf à l'aube).
  if (index !== 3) {
    for (let i = 0; i < 140; i++) {
      const y = rng.next() ** 1.8 * horizon * 0.75;
      const a = (1 - y / (horizon * 0.8)) * rng.range(0.25, 0.9);
      g.fillStyle = `rgba(255,248,230,${a.toFixed(2)})`;
      const r = rng.chance(0.08) ? 1.6 : rng.range(0.4, 1);
      g.beginPath();
      g.arc(rng.next() * w, y, r * (w / 400), 0, Math.PI * 2);
      g.fill();
    }
  }

  // Astre et halo.
  const ax = w * [0.72, 0.25, 0.68, 0.5][index]!;
  const ay = horizon * [0.62, 0.3, 0.35, 0.86][index]!;
  const ar = Math.min(w, h) * [0.13, 0.07, 0.06, 0.12][index]!;
  const halo = g.createRadialGradient(ax, ay, ar * 0.5, ax, ay, ar * 5);
  halo.addColorStop(0, css(rgb(p.halo), 0.55));
  halo.addColorStop(1, css(rgb(p.halo), 0));
  g.fillStyle = halo;
  g.fillRect(0, 0, w, h);
  const disc = g.createRadialGradient(ax - ar * 0.3, ay - ar * 0.3, ar * 0.1, ax, ay, ar);
  disc.addColorStop(0, '#ffffff');
  disc.addColorStop(1, p.astre);
  g.fillStyle = disc;
  g.beginPath();
  g.arc(ax, ay, ar, 0, Math.PI * 2);
  g.fill();
  if (index === 0 || index === 1) {
    // Mers lunaires, très douces.
    g.fillStyle = css(rgb(p.halo), 0.18);
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(ax + rng.range(-0.5, 0.5) * ar, ay + rng.range(-0.5, 0.5) * ar, ar * rng.range(0.12, 0.28), 0, Math.PI * 2);
      g.fill();
    }
  }

  // Nuages peints : bandes douces superposées.
  for (let i = 0; i < 9; i++) {
    const cy = horizon * rng.range(0.15, 0.8);
    const cx = rng.next() * w;
    const cw = w * rng.range(0.35, 0.8);
    const ch = horizon * rng.range(0.025, 0.06);
    const col = mixRGB(rgb(p.ciel[1]), rgb(p.halo), rng.range(0.1, 0.6));
    g.fillStyle = css(col, rng.range(0.18, 0.4));
    g.beginPath();
    g.ellipse(cx, cy, cw / 2, ch, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css(rgb(p.halo), 0.12);
    g.beginPath();
    g.ellipse(cx - cw * 0.05, cy - ch * 0.35, cw * 0.38, ch * 0.45, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Lanternes célestes du marché.
  if (index === 1) {
    for (let i = 0; i < 40; i++) {
      const x = rng.next() * w;
      const y = horizon * rng.range(0.25, 0.95);
      const s = (w / 400) * rng.range(1.2, 3.2) * (y / horizon);
      const lg = g.createRadialGradient(x, y, 0, x, y, s * 5);
      lg.addColorStop(0, 'rgba(255,170,80,0.5)');
      lg.addColorStop(1, 'rgba(255,120,60,0)');
      g.fillStyle = lg;
      g.fillRect(x - s * 5, y - s * 5, s * 10, s * 10);
      g.fillStyle = '#ffc56a';
      g.fillRect(x - s * 0.6, y - s, s * 1.2, s * 1.6);
    }
  }

  // Silhouettes de la ville.
  const plans: Array<[string, number, number]> = [
    [p.loin, 0.2, 0.55],
    [p.milieu, 0.13, 0.75],
    [p.pres, 0.07, 1],
  ];
  plans.forEach(([couleur, hauteur, detail], k) => {
    const brume = mixRGB(rgb(couleur), rgb(p.brume), 0.35 - k * 0.12);
    skyline(g, rng, w, horizon, hauteur * h, detail, css(brume), p, index, k);
    // Voile de brume au pied de chaque plan.
    const v = g.createLinearGradient(0, horizon - hauteur * h * 0.4, 0, horizon);
    v.addColorStop(0, css(rgb(p.brume), 0));
    v.addColorStop(1, css(rgb(p.brume), 0.35 - k * 0.08));
    g.fillStyle = v;
    g.fillRect(0, horizon - hauteur * h * 0.4, w, hauteur * h * 0.4);
  });

  // Sous l'horizon : la ville en contrebas, dans la brume.
  const bas = g.createLinearGradient(0, horizon, 0, h);
  bas.addColorStop(0, css(rgb(p.brume), 0.95));
  bas.addColorStop(1, css(mixRGB(rgb(p.pres), rgb(p.brume), 0.3)));
  g.fillStyle = bas;
  g.fillRect(0, horizon, w, h - horizon);
  return c;
}

function skyline(g: CanvasRenderingContext2D, rng: Rng, w: number, horizon: number, hmax: number, detail: number, couleur: string, p: Palette, index: number, plan: number): void {
  g.fillStyle = couleur;
  const fen: Array<[number, number, number]> = [];
  let x = -10;
  g.beginPath();
  g.moveTo(-10, horizon + 2);
  while (x < w + 10) {
    const bw = w * rng.range(0.03, 0.08) * (1.4 - detail * 0.5);
    let bh = hmax * rng.range(0.35, 1);
    const style = rng.next();
    g.lineTo(x, horizon - bh);
    if (index === 2 && style < 0.18) {
      // Tour d'horloge.
      const tw = bw * 0.6;
      const tx = x + (bw - tw) / 2;
      bh *= 1.5;
      g.lineTo(tx, horizon - bh * 0.66);
      g.lineTo(tx, horizon - bh);
      g.lineTo(tx + tw / 2, horizon - bh - tw * 0.8);
      g.lineTo(tx + tw, horizon - bh);
      g.lineTo(tx + tw, horizon - bh * 0.66);
      if (plan === 2) fen.push([tx + tw / 2, horizon - bh * 0.83, tw * 0.32]);
      g.lineTo(x + bw, horizon - bh * 0.66);
    } else if ((index === 3 || index === 1) && style < 0.25) {
      // Dôme (serre ou pagode).
      g.lineTo(x, horizon - bh);
      g.quadraticCurveTo(x + bw / 2, horizon - bh - bw * 0.9, x + bw, horizon - bh);
    } else if (style < 0.55) {
      // Toit pointu.
      g.lineTo(x + bw / 2, horizon - bh - bw * 0.5);
      g.lineTo(x + bw, horizon - bh);
    } else {
      // Toit plat et cheminées.
      g.lineTo(x + bw * 0.2, horizon - bh);
      g.lineTo(x + bw * 0.2, horizon - bh - bw * 0.25);
      g.lineTo(x + bw * 0.3, horizon - bh - bw * 0.25);
      g.lineTo(x + bw * 0.3, horizon - bh);
      g.lineTo(x + bw, horizon - bh);
    }
    g.lineTo(x + bw, horizon - bh * rng.range(0.4, 0.9));
    if (plan >= 1) {
      const n = rng.int(0, 4);
      for (let i = 0; i < n; i++) fen.push([x + rng.range(0.15, 0.85) * bw, horizon - rng.range(0.15, 0.85) * bh, 0]);
    }
    x += bw;
  }
  g.lineTo(w + 10, horizon + 2);
  g.closePath();
  g.fill();
  // Fenêtres allumées et cadrans.
  const s = w / 400;
  for (const [fx, fy, cadran] of fen) {
    if (cadran > 0) {
      g.fillStyle = css(rgb(p.fenetre), 0.85);
      g.beginPath();
      g.arc(fx, fy, cadran, 0, Math.PI * 2);
      g.fill();
      continue;
    }
    g.fillStyle = css(rgb(p.fenetre), plan === 2 ? 0.8 : 0.45);
    g.fillRect(fx, fy, 1.6 * s, 2.2 * s);
  }
}
