/**
 * Les pigeons d'Ombrelune : des nuées posées sur les toits s'envolent au passage du messager.
 * Purement décoratif (aucune collision) : la ville vit, et la course a de l'élan dès la première seconde.
 * Tout est déterministe : même graine, mêmes nuées, et la position d'un oiseau ne dépend que de la
 * distance parcourue par le messager (pas du temps), pour rester juste au ralenti comme en Fugue.
 */
import { hash } from '../core/rng';

export interface Nuee {
  id: number;
  /** Position sur le toit (m). */
  z: number;
  x: number;
  /** Nombre d'oiseaux. */
  n: number;
}

/** Distance (m) à laquelle la nuée prend peur et s'envole. */
export const ENVOL = 6;
/** Première nuée, juste devant le messager au départ : elle s'envole dans la première seconde. */
export const PREMIERE = 4.5;
/** Deuxième nuée, atteinte vers la quatrième seconde. */
export const DEUXIEME = 18;
/** Écart moyen (m) entre deux nuées ensuite. */
export const PAS = 55;

/** Les nuées entre zMin et zMax (m), dans l'ordre. */
export function nuees(seed: number, zMin: number, zMax: number): Nuee[] {
  const out: Nuee[] = [];
  const ajoute = (id: number, z: number) => {
    if (z < zMin || z > zMax) return;
    const h = hash(`${seed}-nuee-${id}`);
    const x = id === 0 ? 0.6 : ((h % 7) - 3) * 0.9;
    out.push({ id, z, x, n: id === 0 ? 11 : 6 + (h % 5) });
  };
  ajoute(0, PREMIERE);
  ajoute(1, DEUXIEME);
  const k0 = Math.max(2, Math.floor((zMin - DEUXIEME) / PAS));
  for (let k = k0; DEUXIEME + (k - 1) * PAS <= zMax + PAS; k++) {
    const jitter = (hash(`${seed}-pas-${k}`) % 30) - 15;
    ajoute(k, DEUXIEME + (k - 1) * PAS + jitter);
  }
  return out;
}

export interface Oiseau {
  x: number;
  y: number;
  z: number;
  /** Battement d'ailes (-1 à 1) ; 0 au repos. */
  aile: number;
  vole: boolean;
  /** Côté vers lequel il penche (-1 gauche, 1 droite). */
  cote: number;
}

/** Position d'un oiseau de la nuée quand le messager est en `pz` ; `t` (s) ne sert qu'au battement d'ailes. */
export function oiseau(nu: Nuee, i: number, pz: number, t: number): Oiseau {
  const h = hash(`${nu.id}-oiseau-${i}`);
  const h2 = hash(`${h}-z`);
  const h3 = hash(`${h}-retard`);
  const x0 = nu.x + ((h % 100) / 100 - 0.5) * 1.8;
  const z0 = nu.z + ((h2 % 100) / 100) * 1.6;
  const cote = x0 >= nu.x ? 1 : -1;
  const retard = ((h3 % 100) / 100) * 1.4;
  const f = Math.max(0, pz - (z0 - ENVOL) - retard);
  if (f <= 0) {
    // Au repos : il picore.
    const pic = Math.max(0, Math.sin(t * 3 + i * 1.7)) * 0.05;
    return { x: x0, y: pic, z: z0, aile: 0, vole: false, cote };
  }
  return {
    x: x0 + cote * f * (0.3 + (h2 % 10) * 0.025),
    y: f * 0.38 + f * f * 0.03,
    // Ils montent presque sur place : le messager passe dessous, la nuée s'ouvre au-dessus de sa tête.
    z: z0 + f * 0.08,
    aile: Math.sin(t * 24 + i * 2.1),
    vole: true,
    cote,
  };
}

/** Vrai dès qu'au moins un oiseau de la nuée vole (pour le bruit d'ailes, joué une fois). */
export function envolee(nu: Nuee, pz: number): boolean {
  return pz >= nu.z - ENVOL;
}
