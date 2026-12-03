/**
 * La course qui se sent : les plumes volent jusqu'au compteur, la vitesse se lit dans les traits du
 * décor, le départ est un élan, les frôlements s'enchaînent en série, et la chute fige l'image un
 * instant avant le bilan. Fonctions pures, testées ; scene.ts, hud.ts et app.ts les appliquent.
 */
import { PHYS } from '../core/config';

/** Durée (s) de l'arrêt sur image à la chute, avant l'écran de relance ; nulle en mouvement réduit ou en pilote auto. */
export const ARRET_CHUTE = 0.6;

export function arretChute(reduit: boolean, auto: boolean): number {
  return reduit || auto ? 0 : ARRET_CHUTE;
}

/**
 * Impact de la chute à l'âge `age` (s) : zoom vers le coureur qui jaillit puis se pose, voile rouge de cire
 * qui retombe, désaturation qui monte. Au repos hors de [0, ARRET_CHUTE].
 */
export function impactChute(age: number): { zoom: number; voile: number; gris: number } {
  if (age < 0 || age >= ARRET_CHUTE) return { zoom: 1, voile: 0, gris: 0 };
  const k = age / ARRET_CHUTE;
  const jaillit = Math.min(1, age / 0.08);
  return {
    zoom: 1 + 0.14 * jaillit * (1 - 0.3 * k),
    voile: 0.45 * (1 - k * 0.6) ** 1.4,
    gris: 0.55 * Math.min(1, k * 2.2),
  };
}

/** Durée (s) de l'élan de départ (traits de vitesse et poussière quand la course commence). */
export const DEPART = 1.1;

/**
 * Intensité des traits de vitesse (0 à 1) : une trace légère qui grandit avec la vitesse, un coup de fouet
 * au départ, pleine pendant la Fugue.
 */
export function intensiteVitesse(speed: number, fugueT: number, departAge: number): number {
  const v = Math.max(0, Math.min(1, (speed - PHYS.speedMin) / (PHYS.speedMax - PHYS.speedMin)));
  const base = 0.18 + 0.5 * v;
  const depart = departAge >= 0 && departAge < DEPART ? 0.95 * (1 - departAge / DEPART) ** 1.5 : 0;
  const fugue = fugueT > 0 ? Math.min(1, fugueT / 0.6) : 0;
  return Math.min(1, Math.max(base, depart, fugue));
}

/** Nombre au plus de plumes en vol vers le compteur ; au-delà, elles comptent tout de suite. */
export const VOL_MAX = 8;
/** Durée (s) du vol d'une plume jusqu'au compteur. */
export const VOL_DUREE = 0.55;

/**
 * Position d'une plume en vol à l'avancement `k` (0 à 1) : elle jaillit d'abord vers le côté (selon `i`),
 * puis file en accélérant vers le compteur. Courbe de Bézier quadratique.
 */
export function volPlume(from: { x: number; y: number }, to: { x: number; y: number }, i: number, k: number): { x: number; y: number; s: number } {
  const t = Math.max(0, Math.min(1, k));
  const e = t * t * (1.6 - 0.6 * t);
  const cote = i % 2 === 0 ? -1 : 1;
  const c = { x: from.x + cote * (40 + (i % 3) * 18), y: from.y - 90 - (i % 4) * 12 };
  const u = 1 - e;
  return {
    x: u * u * from.x + 2 * u * e * c.x + e * e * to.x,
    y: u * u * from.y + 2 * u * e * c.y + e * e * to.y,
    s: 1.25 - 0.6 * t,
  };
}

/** Fenêtre (s) pendant laquelle deux frôlements s'enchaînent. */
export const SERIE_FROLE = 2.6;

/** Longueur de la série de frôlements qui finit à `maintenant`, d'après les instants des frôlements précédents. */
export function serieFrole(instants: readonly number[], maintenant: number): number {
  let n = 0;
  let t = maintenant;
  for (let i = instants.length - 1; i >= 0; i--) {
    if (t - instants[i]! > SERIE_FROLE) break;
    n++;
    t = instants[i]!;
  }
  return n;
}

/** Mot affiché pour un frôlement, selon la série : il monte en audace (et en taille). */
export function motFrole(n: number): { texte: string; niveau: 0 | 1 | 2 | 3 } {
  if (n >= 8) return { texte: `Intouchable ×${n}`, niveau: 3 };
  if (n >= 5) return { texte: `Casse-cou ×${n}`, niveau: 2 };
  if (n >= 3) return { texte: `Audacieux ×${n}`, niveau: 1 };
  if (n === 2) return { texte: 'Frôlé ×2', niveau: 0 };
  return { texte: 'Frôlé !', niveau: 0 };
}

/** Motifs de vibration (Android) ; vide = pas de vibration. */
export function vibeFor(kind: 'frole' | 'serie' | 'depart' | 'chute'): number[] {
  switch (kind) {
    case 'frole':
      return [12];
    case 'serie':
      return [16, 40, 24];
    case 'depart':
      return [18];
    default:
      return [90, 40, 160];
  }
}
