import type { Look } from '../core/characters';
import { css, rgb, shade } from './colors';

export type PoseMode = 'course' | 'saut' | 'glisse' | 'vol' | 'chute';

export interface Pose {
  phase: number;
  mode: PoseMode;
  lean: number;
  t: number;
}

const CONTOUR = 'rgba(22,16,36,0.85)';

function limb(g: CanvasRenderingContext2D, pts: number[], w: number, couleur: string): void {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
  g.strokeStyle = CONTOUR;
  g.lineWidth = w + 2.2;
  g.stroke();
  g.strokeStyle = couleur;
  g.lineWidth = w;
  g.stroke();
}

function blob(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, couleur: string | CanvasGradient, contour = true): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (contour) {
    g.strokeStyle = CONTOUR;
    g.lineWidth = 2.2;
    g.stroke();
  }
  g.fillStyle = couleur;
  g.fill();
}

/**
 * Le coureur vu de dos, dessiné à la main en vectoriel.
 * (cx, footY) : position des pieds à l'écran ; px : pixels par mètre.
 */
export function drawRunnerBack(g: CanvasRenderingContext2D, cx: number, footY: number, px: number, look: Look, pose: Pose): void {
  const u = (1.7 * px * look.taille) / 100;
  if (u < 0.15) return;
  g.save();
  g.translate(cx, footY);
  g.rotate(pose.lean * 0.16);
  if (pose.mode === 'glisse') g.scale(1.08, 0.52);
  g.scale(u, u);
  // Les traits sont dessinés en unités : on compense l'épaisseur du contour.
  const ph = pose.phase;
  const enAir = pose.mode === 'saut' || pose.mode === 'vol' || pose.mode === 'chute';
  const liftA = enAir ? 14 : Math.max(0, Math.sin(ph)) * 16;
  const liftB = enAir ? 10 : Math.max(0, Math.sin(ph + Math.PI)) * 16;
  const bob = enAir ? 0 : Math.abs(Math.cos(ph)) * 2.5;
  const hipY = -47 - bob;
  const peau = look.peau;
  const haut = rgb(look.haut);

  // Écharpe : flotte derrière, vers la caméra.
  const sc = rgb(look.echarpe);
  g.save();
  g.beginPath();
  const n = 9;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const onde = Math.sin(pose.t * 14 - k * 5) * 5 * k;
    pts.push([4 + k * 22 + onde, -82 - bob + k * 26 + Math.cos(pose.t * 11 - k * 4) * 3 * k]);
  }
  g.moveTo(pts[0]![0] - 4, pts[0]![1] - 2);
  for (const [x, y] of pts) g.lineTo(x, y - 3);
  for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i]![0] - 1, pts[i]![1] + 4 - i * 0.3);
  g.closePath();
  g.strokeStyle = CONTOUR;
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = css(sc);
  g.fill();
  g.restore();

  // Jambes.
  const bas = css(rgb(look.bas));
  const basOmbre = css(shade(rgb(look.bas), -0.25));
  const chaussure = '#2a2230';
  const jambe = (sx: number, lift: number, couleur: string): void => {
    const footY = -lift;
    const kneeY = hipY * 0.5 - lift * 0.6;
    limb(g, [sx, hipY + 4, sx + sx * 0.25, kneeY, sx * 0.9, footY - 4], 10, couleur);
    blob(g, sx * 0.9, footY - 2, 6.5, 4.5 + lift * 0.08, chaussure);
  };
  if (pose.mode === 'saut') {
    jambe(-7, liftB, basOmbre);
    jambe(7, liftA, bas);
  } else if (Math.sin(ph) > 0) {
    jambe(-7, liftB, bas);
    jambe(7, liftA, basOmbre);
  } else {
    jambe(7, liftA, bas);
    jambe(-7, liftB, basOmbre);
  }

  // Bras.
  const swing = enAir ? -1 : Math.cos(ph);
  const brasY = pose.mode === 'vol' ? -112 : enAir ? -96 : -56;
  const bras = (sx: number, s: number): void => {
    const hy = brasY + s * 9;
    limb(g, [sx * 12, -76 - bob, sx * 17, -66 - bob + s * 4, sx * 18, hy - bob], 8, css(shade(haut, -0.1)));
    blob(g, sx * 18, hy - bob + 1, 4, 4, peau);
  };
  bras(-1, swing);
  bras(1, -swing);

  // Torse avec volume.
  const tg = g.createLinearGradient(-14, 0, 14, 0);
  tg.addColorStop(0, css(shade(haut, 0.12)));
  tg.addColorStop(0.6, css(haut));
  tg.addColorStop(1, css(shade(haut, -0.3)));
  g.beginPath();
  g.roundRect(-14, -84 - bob, 28, 40, 8);
  g.strokeStyle = CONTOUR;
  g.lineWidth = 2.2;
  g.stroke();
  g.fillStyle = tg;
  g.fill();
  // Couture et sangle de sacoche.
  g.strokeStyle = css(shade(haut, -0.35));
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(0, -82 - bob);
  g.lineTo(0, -46 - bob);
  g.stroke();
  g.strokeStyle = css(rgb(look.accent));
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(-12, -80 - bob);
  g.lineTo(11, -50 - bob);
  g.stroke();
  const sacBob = enAir ? -4 : Math.sin(ph * 2) * 2;
  g.beginPath();
  g.roundRect(6, -56 - bob + sacBob, 14, 12, 3);
  g.strokeStyle = CONTOUR;
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = css(shade(rgb(look.accent), -0.1));
  g.fill();
  g.fillStyle = css(shade(rgb(look.accent), 0.25));
  g.fillRect(6, -56 - bob + sacBob, 14, 3);

  // Tête de dos.
  const hy = -95 - bob;
  blob(g, -11, hy + 2, 2.5, 3.5, peau);
  blob(g, 11, hy + 2, 2.5, 3.5, peau);
  const chev = rgb(look.cheveux);
  const hg = g.createRadialGradient(-4, hy - 6, 2, 0, hy, 13);
  hg.addColorStop(0, css(shade(chev, 0.25)));
  hg.addColorStop(1, css(chev));
  switch (look.coiffe) {
    case 'carre':
      blob(g, 0, hy, 12, 12, hg);
      g.fillStyle = css(chev);
      g.beginPath();
      g.roundRect(-12.5, hy - 2, 25, 13, 5);
      g.fill();
      break;
    case 'casquette':
      blob(g, 0, hy, 11.5, 11.5, hg);
      blob(g, 0, hy - 5, 12.5, 8, css(rgb(look.echarpe)));
      g.fillStyle = css(shade(rgb(look.echarpe), -0.3));
      g.fillRect(-6, hy + 1, 12, 2);
      break;
    case 'lunettes':
      blob(g, 0, hy, 12, 12, hg);
      blob(g, -14, hy + 4, 5, 6, css(chev));
      blob(g, 14, hy + 4, 5, 6, css(chev));
      g.fillStyle = '#5a4630';
      g.fillRect(-12, hy - 4, 24, 4);
      break;
    case 'capuche':
      blob(g, 0, hy - 1, 13.5, 13.5, css(rgb(look.haut)));
      g.strokeStyle = css(shade(rgb(look.haut), -0.3));
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, hy - 14);
      g.lineTo(0, hy + 10);
      g.stroke();
      break;
    case 'tresse': {
      blob(g, 0, hy, 12, 12, hg);
      const sw = enAir ? 0 : Math.sin(ph) * 6;
      for (let i = 0; i < 5; i++) blob(g, sw * (i / 5), hy + 10 + i * 6, 4 - i * 0.3, 4, css(i % 2 ? shade(chev, 0.15) : chev));
      blob(g, sw, hy + 40, 3, 2, css(rgb(look.accent)));
      break;
    }
    case 'kepi':
      blob(g, 0, hy, 12, 12, hg);
      blob(g, 0, hy - 6, 12.5, 6.5, css(rgb(look.haut)));
      g.fillStyle = css(rgb(look.accent));
      g.fillRect(-12, hy - 3, 24, 2.2);
      break;
    case 'haut-de-forme':
      blob(g, 0, hy, 12, 12, hg);
      g.fillStyle = '#16141c';
      g.strokeStyle = CONTOUR;
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(-14, hy - 9, 28, 4, 2);
      g.roundRect(-9, hy - 27, 18, 19, 2);
      g.stroke();
      g.fill();
      g.fillStyle = css(rgb(look.accent));
      g.fillRect(-9, hy - 12, 18, 3);
      break;
  }

  // Cerf-volant.
  if (pose.mode === 'vol') {
    const kx = 34 + Math.sin(pose.t * 2) * 6;
    const ky = -170 + Math.cos(pose.t * 2.6) * 6;
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(18, -112);
    g.quadraticCurveTo(30, -150, kx, ky + 14);
    g.stroke();
    g.beginPath();
    g.moveTo(kx, ky - 16);
    g.lineTo(kx + 13, ky);
    g.lineTo(kx, ky + 16);
    g.lineTo(kx - 13, ky);
    g.closePath();
    g.strokeStyle = CONTOUR;
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = css(rgb(look.echarpe));
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.moveTo(kx, ky - 16);
    g.lineTo(kx + 13, ky);
    g.lineTo(kx, ky);
    g.closePath();
    g.fill();
    for (let i = 0; i < 4; i++) blob(g, kx + Math.sin(pose.t * 6 + i) * 4, ky + 22 + i * 8, 2.5, 1.5, css(rgb(look.accent)), false);
  }
  g.restore();
}

/** Portrait de face pour la boutique et l'accueil. */
export function drawPortrait(g: CanvasRenderingContext2D, w: number, h: number, look: Look, fond: [string, string]): void {
  g.save();
  const bg = g.createRadialGradient(w * 0.5, h * 0.42, w * 0.05, w * 0.5, h * 0.5, w * 0.75);
  bg.addColorStop(0, fond[0]);
  bg.addColorStop(1, fond[1]);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  // Lanternes floues derrière.
  for (let i = 0; i < 7; i++) {
    const x = ((i * 0.37 + 0.11) % 1) * w;
    const y = h * (0.12 + ((i * 0.53) % 0.5));
    const r = w * (0.04 + (i % 3) * 0.02);
    const lg = g.createRadialGradient(x, y, 0, x, y, r * 2.5);
    lg.addColorStop(0, 'rgba(255,200,120,0.45)');
    lg.addColorStop(1, 'rgba(255,160,90,0)');
    g.fillStyle = lg;
    g.fillRect(x - r * 2.5, y - r * 2.5, r * 5, r * 5);
  }
  const u = w / 100;
  g.translate(w / 2, h * 0.98);
  g.scale(u, u);
  const haut = rgb(look.haut);
  const peau = rgb(look.peau);
  const chev = rgb(look.cheveux);
  const accent = rgb(look.accent);

  // Tresse de Noor derrière l'épaule.
  // Épaules et veste.
  const vg = g.createLinearGradient(-45, 0, 45, 0);
  vg.addColorStop(0, css(shade(haut, 0.15)));
  vg.addColorStop(0.55, css(haut));
  vg.addColorStop(1, css(shade(haut, -0.35)));
  g.beginPath();
  g.moveTo(-46, 0);
  g.bezierCurveTo(-46, -34, -30, -44, -14, -46);
  g.lineTo(14, -46);
  g.bezierCurveTo(30, -44, 46, -34, 46, 0);
  g.closePath();
  g.strokeStyle = CONTOUR;
  g.lineWidth = 1.6;
  g.stroke();
  g.fillStyle = vg;
  g.fill();
  // Revers.
  g.fillStyle = css(shade(haut, -0.2));
  g.beginPath();
  g.moveTo(-14, -46);
  g.lineTo(-4, -18);
  g.lineTo(-18, -40);
  g.closePath();
  g.moveTo(14, -46);
  g.lineTo(4, -18);
  g.lineTo(18, -40);
  g.closePath();
  g.fill();
  // Sangle de sacoche.
  g.strokeStyle = css(accent);
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-28, -40);
  g.lineTo(30, 0);
  g.stroke();
  g.fillStyle = css(shade(accent, 0.35));
  g.beginPath();
  g.arc(-20, -34, 2.2, 0, Math.PI * 2);
  g.fill();

  // Cou.
  g.fillStyle = css(shade(peau, -0.15));
  g.fillRect(-7, -56, 14, 14);

  // Écharpe autour du cou.
  const sc = rgb(look.echarpe);
  g.beginPath();
  g.ellipse(0, -46, 19, 7, 0, 0, Math.PI * 2);
  g.strokeStyle = CONTOUR;
  g.lineWidth = 1.4;
  g.stroke();
  g.fillStyle = css(sc);
  g.fill();
  g.beginPath();
  g.moveTo(6, -44);
  g.quadraticCurveTo(14, -30, 10, -14);
  g.lineTo(18, -16);
  g.quadraticCurveTo(20, -32, 14, -44);
  g.closePath();
  g.stroke();
  g.fill();
  g.strokeStyle = css(shade(sc, -0.25));
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(-15, -47);
  g.quadraticCurveTo(0, -42, 15, -47);
  g.stroke();

  // Cheveux arrière.
  const hy = -76;
  const cheveuxArriere = (): void => {
    g.fillStyle = css(chev);
    g.beginPath();
    if (look.coiffe === 'carre') g.roundRect(-21, hy - 18, 42, 38, 14);
    else if (look.coiffe === 'lunettes') {
      g.ellipse(-22, hy + 8, 9, 12, 0.3, 0, Math.PI * 2);
      g.ellipse(22, hy + 8, 9, 12, -0.3, 0, Math.PI * 2);
    } else g.ellipse(0, hy - 3, 19, 20, 0, 0, Math.PI * 2);
    g.fill();
  };
  if (look.coiffe === 'capuche') {
    g.beginPath();
    g.ellipse(0, hy - 2, 25, 27, 0, 0, Math.PI * 2);
    g.strokeStyle = CONTOUR;
    g.lineWidth = 1.6;
    g.stroke();
    g.fillStyle = css(shade(haut, -0.1));
    g.fill();
  } else cheveuxArriere();
  if (look.coiffe === 'tresse') {
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.ellipse(-20 - i * 0.5, hy + 8 + i * 7, 5 - i * 0.3, 4.5, 0.2, 0, Math.PI * 2);
      g.fillStyle = css(i % 2 ? shade(chev, 0.18) : chev);
      g.fill();
    }
    g.fillStyle = css(accent);
    g.fillRect(-25, hy + 56, 8, 3);
  }

  // Visage.
  const fg = g.createRadialGradient(-5, hy - 6, 3, 0, hy, 20);
  fg.addColorStop(0, css(shade(peau, 0.12)));
  fg.addColorStop(1, css(shade(peau, -0.06)));
  g.beginPath();
  g.ellipse(0, hy, 16, 18, 0, 0, Math.PI * 2);
  g.strokeStyle = CONTOUR;
  g.lineWidth = 1.4;
  g.stroke();
  g.fillStyle = fg;
  g.fill();
  // Oreilles.
  g.fillStyle = css(shade(peau, -0.05));
  g.beginPath();
  g.ellipse(-16, hy + 2, 3, 4.5, 0, 0, Math.PI * 2);
  g.ellipse(16, hy + 2, 3, 4.5, 0, 0, Math.PI * 2);
  g.fill();
  // Joues.
  g.fillStyle = 'rgba(232,110,100,0.35)';
  g.beginPath();
  g.ellipse(-9, hy + 6, 4, 2.6, 0, 0, Math.PI * 2);
  g.ellipse(9, hy + 6, 4, 2.6, 0, 0, Math.PI * 2);
  g.fill();
  // Yeux.
  const oeil = (x: number): void => {
    g.fillStyle = '#fffaf2';
    g.beginPath();
    g.ellipse(x, hy, 3.6, 4.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2b1d1a';
    g.beginPath();
    g.ellipse(x + 0.4, hy + 0.6, 2.4, 3, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x + 1.2, hy - 0.8, 0.9, 0, Math.PI * 2);
    g.fill();
  };
  oeil(-6.5);
  oeil(6.5);
  // Sourcils.
  g.strokeStyle = css(shade(chev, -0.2));
  g.lineWidth = 1.6;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-10, hy - 7);
  g.quadraticCurveTo(-6.5, hy - 9, -3, hy - 7.5);
  g.moveTo(10, hy - 7);
  g.quadraticCurveTo(6.5, hy - 9, 3, hy - 7.5);
  g.stroke();
  // Nez et sourire.
  g.strokeStyle = css(shade(peau, -0.3));
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(0, hy + 2);
  g.quadraticCurveTo(1.5, hy + 5, -0.5, hy + 5.5);
  g.stroke();
  g.strokeStyle = '#7a3a34';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(-5, hy + 9);
  g.quadraticCurveTo(0, hy + 13, 5, hy + 9);
  g.stroke();

  // Détails par personnage.
  g.fillStyle = css(chev);
  switch (look.coiffe) {
    case 'carre':
      g.beginPath();
      g.moveTo(-17, hy - 4);
      g.quadraticCurveTo(-14, hy - 22, 2, hy - 20);
      g.quadraticCurveTo(14, hy - 20, 17, hy - 4);
      g.quadraticCurveTo(8, hy - 12, -2, hy - 9);
      g.quadraticCurveTo(-10, hy - 8, -17, hy - 4);
      g.fill();
      break;
    case 'casquette': {
      const cap = rgb(look.echarpe);
      g.fillStyle = css(chev);
      for (let i = -3; i <= 3; i++) {
        g.beginPath();
        g.arc(i * 5, hy - 13, 4, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = css(cap);
      g.beginPath();
      g.ellipse(0, hy - 17, 18, 9, 0, Math.PI, 0);
      g.fill();
      g.fillStyle = css(shade(cap, -0.3));
      g.beginPath();
      g.ellipse(4, hy - 16, 20, 3.5, -0.05, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case 'lunettes':
      for (let i = -4; i <= 4; i++) {
        g.beginPath();
        g.arc(i * 4, hy - 15 + Math.abs(i) * 0.6, 4.5, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#5a4630';
      g.fillRect(-17, hy - 15, 34, 3.5);
      for (const x of [-7, 7]) {
        g.beginPath();
        g.arc(x, hy - 14, 6, 0, Math.PI * 2);
        g.fillStyle = css(rgb('#c9a043'));
        g.fill();
        g.beginPath();
        g.arc(x, hy - 14, 4.2, 0, Math.PI * 2);
        g.fillStyle = 'rgba(140,220,255,0.8)';
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.8)';
        g.beginPath();
        g.arc(x - 1.4, hy - 15.5, 1.2, 0, Math.PI * 2);
        g.fill();
      }
      break;
    case 'capuche':
      g.fillStyle = css(chev);
      g.beginPath();
      g.ellipse(0, hy - 13, 13, 6, 0, Math.PI, 0);
      g.fill();
      g.strokeStyle = css(shade(haut, -0.35));
      g.lineWidth = 2.5;
      g.beginPath();
      g.ellipse(0, hy - 1, 21, 23, 0, Math.PI * 1.05, Math.PI * 1.95);
      g.stroke();
      break;
    case 'tresse':
      g.beginPath();
      g.moveTo(-17, hy - 2);
      g.quadraticCurveTo(-12, hy - 22, 4, hy - 19);
      g.quadraticCurveTo(15, hy - 17, 17, hy - 2);
      g.quadraticCurveTo(12, hy - 12, 0, hy - 13);
      g.quadraticCurveTo(-10, hy - 12, -17, hy - 2);
      g.fill();
      g.fillStyle = css(accent);
      g.fillRect(-16, hy - 15, 32, 2.5);
      break;
    case 'kepi': {
      g.fillStyle = css(chev);
      g.beginPath();
      g.ellipse(-15, hy - 2, 4, 7, 0, 0, Math.PI * 2);
      g.ellipse(15, hy - 2, 4, 7, 0, 0, Math.PI * 2);
      g.fill();
      // Moustache.
      g.beginPath();
      g.moveTo(0, hy + 6);
      g.bezierCurveTo(-6, hy + 3, -12, hy + 6, -12, hy + 10);
      g.bezierCurveTo(-7, hy + 8, -3, hy + 9, 0, hy + 8);
      g.bezierCurveTo(3, hy + 9, 7, hy + 8, 12, hy + 10);
      g.bezierCurveTo(12, hy + 6, 6, hy + 3, 0, hy + 6);
      g.fill();
      const k = rgb(look.haut);
      g.fillStyle = css(k);
      g.beginPath();
      g.roundRect(-15, hy - 27, 30, 13, 3);
      g.fill();
      g.fillStyle = css(shade(k, -0.4));
      g.beginPath();
      g.ellipse(0, hy - 13, 17, 3.5, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = css(accent);
      g.fillRect(-15, hy - 18, 30, 2.4);
      g.beginPath();
      g.arc(0, hy - 22, 2.4, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case 'haut-de-forme':
      g.fillStyle = css(chev);
      g.beginPath();
      g.ellipse(0, hy - 12, 16, 7, 0, Math.PI, 0);
      g.fill();
      // Suie.
      g.fillStyle = 'rgba(40,36,40,0.35)';
      g.beginPath();
      g.ellipse(8, hy + 5, 4, 2.5, 0.4, 0, Math.PI * 2);
      g.ellipse(-10, hy - 3, 3, 2, -0.3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#18161e';
      g.beginPath();
      g.roundRect(-21, hy - 18, 42, 5, 2.5);
      g.roundRect(-13, hy - 44, 26, 28, 3);
      g.fill();
      g.fillStyle = css(accent);
      g.fillRect(-13, hy - 22, 26, 4);
      break;
  }
  g.restore();
}
