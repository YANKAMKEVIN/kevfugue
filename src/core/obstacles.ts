import { laneX, PHYS } from './config';

/**
 * Obstacles des toits d'Ombrelune.
 * - muret : rambarde basse, on saute par-dessus (ou on monte dessus).
 * - banniere : fanion tendu en hauteur, on glisse dessous.
 * - cheminee : bloc plein, on change de couloir.
 * - caisses : pile de caisses, on saute dessus et on court en haut.
 * - rampe : planche inclinée qui monte au niveau des caisses.
 * - palissade : long mur plein, on longe à côté.
 * - navette : nacelle de téléphérique qui fonce vers le coureur.
 * - trou : vide entre deux toits, sur les trois couloirs.
 */
export type ObstacleKind = 'muret' | 'banniere' | 'cheminee' | 'caisses' | 'rampe' | 'palissade' | 'navette' | 'trou';

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  /** 0, 1, 2 ; -1 pour un trou (tous couloirs). */
  lane: number;
  /** Début de l'obstacle (côté coureur). */
  z: number;
  len: number;
  bottom: number;
  height: number;
  /** Surface inclinée (rampe) : hauteur qui croît de 0 à height. */
  slope: boolean;
  /** Vitesse propre (négative : vient vers le coureur). */
  vz: number;
  /** Détruit par une Fugue ou encaissé par le parapluie. */
  broken: boolean;
  /** Déjà comptabilisé pour l'esquive. */
  passed: boolean;
  /** Variante visuelle. */
  look: number;
  /** Navette en attente : point de rencontre prévu avec le coureur. */
  meet?: number;
}

export interface ObstacleSpec {
  len: number;
  bottom: number;
  height: number;
  slope?: boolean;
  vz?: number;
}

export const SPECS: Record<ObstacleKind, ObstacleSpec> = {
  muret: { len: 0.5, bottom: 0, height: 0.95 },
  banniere: { len: 0.35, bottom: 1.05, height: 3.6 },
  cheminee: { len: 1.3, bottom: 0, height: 3.3 },
  caisses: { len: 12, bottom: 0, height: 1.45 },
  rampe: { len: 4.5, bottom: 0, height: 1.45, slope: true },
  palissade: { len: 14, bottom: 0, height: 3.0 },
  navette: { len: 3.2, bottom: 0, height: 2.7, vz: 0 },
  trou: { len: 4.2, bottom: -50, height: 0 },
};

/** Demi-largeur occupée par un obstacle dans son couloir. */
export const OBST_HALF_WIDTH = 0.95;

export function topAt(o: Obstacle, z: number): number {
  if (!o.slope) return o.height;
  const t = (z - o.z) / o.len;
  return o.height * Math.min(1, Math.max(0, t));
}

/** L'obstacle couvre-t-il horizontalement la position x ? */
export function coversX(o: Obstacle, x: number, halfWidth: number): boolean {
  if (o.lane < 0) return true;
  return Math.abs(x - laneX(o.lane)) < OBST_HALF_WIDTH + halfWidth;
}

/** Bloc plein qu'on ne peut que contourner. */
export function isWall(kind: ObstacleKind): boolean {
  return kind === 'cheminee' || kind === 'palissade' || kind === 'navette';
}

export function overlapsZ(o: Obstacle, zMin: number, zMax: number, dz = 0): boolean {
  const oz = o.z + dz;
  return zMax > oz && zMin < oz + o.len;
}

/** Vitesse d'une navette lancée, et délai entre son départ et la rencontre. */
export const NAVETTE_SPEED = 7;
export const NAVETTE_LEAD = 1.4;

export const PLAYER_HALF_DEPTH = PHYS.halfDepth;
