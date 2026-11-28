/** Constantes de gameplay. Unités : mètres, secondes. */
export const PHYS = {
  /** Écart entre deux couloirs. */
  laneWidth: 2.2,
  gravity: 40,
  jumpVelocity: 13.2,
  /** Gravité renforcée quand on glisse en l'air (plongeon). */
  diveGravity: 120,
  slideDuration: 0.62,
  laneChangeDuration: 0.15,
  bodyHeight: 1.7,
  slideHeight: 0.75,
  halfWidth: 0.42,
  halfDepth: 0.35,
  /** Hauteur qu'on peut gravir sans sauter (marche, rampe). */
  stepUp: 0.35,
  /** Hauteur de vol du cerf-volant. */
  kiteHeight: 6.2,
  speedMin: 11,
  speedMax: 28,
  /** Distance caractéristique de montée en vitesse. */
  speedRamp: 2600,
} as const;

/** Vitesse de course en fonction de la distance parcourue. */
export function speedAt(distance: number): number {
  const t = 1 - Math.exp(-Math.max(0, distance) / PHYS.speedRamp);
  return PHYS.speedMin + (PHYS.speedMax - PHYS.speedMin) * t;
}

export const RULES = {
  /** Fenêtre pendant laquelle un second trébuchement livre le coureur à la Brume. */
  brumeMemory: 7,
  /** Distance (m) d'un quartier à l'autre. */
  biomeLength: 1200,
  /** Plumes pour un point de score. */
  scorePerMeter: 1,
  scorePerPlume: 10,
  nearMissElan: 0.09,
  elanPerPlume: 0.004,
  fugueDuration: 3.2,
  fugueSpeedBoost: 1.45,
  reviveBaseCost: 1,
  graceAfterRevive: 2.5,
} as const;

export type PowerKind = 'aimant' | 'parapluie' | 'cerfvolant' | 'double';

export const POWERS: Record<PowerKind, { nom: string; base: number; parNiveau: number; desc: string }> = {
  aimant: { nom: 'Aimant', base: 8, parNiveau: 2.5, desc: 'Attire les plumes des trois couloirs.' },
  parapluie: { nom: 'Parapluie', base: 12, parNiveau: 3, desc: 'Encaisse un choc à ta place.' },
  cerfvolant: { nom: 'Cerf-volant', base: 6, parNiveau: 1.6, desc: 'Tu survoles les toits, loin des obstacles.' },
  double: { nom: 'Plumes ×2', base: 10, parNiveau: 3, desc: 'Chaque plume compte double.' },
};

export const POWER_KINDS: readonly PowerKind[] = ['aimant', 'parapluie', 'cerfvolant', 'double'];

export const UPGRADE_COSTS = [250, 700, 1600, 3200, 6000] as const;
export const UPGRADE_MAX = UPGRADE_COSTS.length;

export function powerDuration(kind: PowerKind, niveau: number, bonus = 1): number {
  const p = POWERS[kind];
  return (p.base + p.parNiveau * niveau) * bonus;
}

export function laneX(lane: number): number {
  return (lane - 1) * PHYS.laneWidth;
}
