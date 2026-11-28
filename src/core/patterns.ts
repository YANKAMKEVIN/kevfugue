import type { ObstacleKind } from './obstacles';

/**
 * Motifs d'obstacles. Les positions sont exprimées en secondes de course (t),
 * converties en mètres selon la vitesse au moment de la pose : le temps de réaction reste constant.
 * Chaque motif est vérifié franchissable par le robot (tests/unit/patterns.test.ts).
 */
export type PlumeTrail = 'ligne' | 'arc' | 'dessus' | 'aucune';

export interface PatternItem {
  t: number;
  /** 0, 1, 2 ou 'tous' (un obstacle par couloir ; un trou pour 'trou'). */
  lane: 0 | 1 | 2 | 'tous';
  kind: ObstacleKind;
  /** Longueur imposée (caisses, palissades, trous ; pour une rampe : longueur des caisses qui suivent). */
  len?: number;
}

export interface PlumeItem {
  t: number;
  lane: 0 | 1 | 2;
  /** Nombre de plumes ; espacement régulier en temps. */
  n: number;
  trail: PlumeTrail;
  /** Hauteur de départ (dessus des caisses). */
  y?: number;
}

export interface Pattern {
  id: string;
  /** Difficulté : 0 tutoriel, 3 expert. */
  tier: 0 | 1 | 2 | 3;
  /** Durée totale (s) avant le motif suivant. */
  duree: number;
  items: PatternItem[];
  plumes: PlumeItem[];
  /** Couloir conseillé pour poser un bonus. */
  bonus?: 0 | 1 | 2;
}

export const PATTERNS: readonly Pattern[] = [
  // --- Palier 0 : on apprend chaque geste.
  { id: 'muret-solo', tier: 0, duree: 1.4, items: [{ t: 0.6, lane: 1, kind: 'muret' }], plumes: [{ t: 0.2, lane: 1, n: 5, trail: 'arc' }], bonus: 0 },
  { id: 'cheminee-solo', tier: 0, duree: 1.5, items: [{ t: 0.6, lane: 1, kind: 'cheminee' }], plumes: [{ t: 0.1, lane: 0, n: 6, trail: 'ligne' }], bonus: 2 },
  { id: 'banniere-solo', tier: 0, duree: 1.4, items: [{ t: 0.6, lane: 1, kind: 'banniere' }], plumes: [{ t: 0.2, lane: 1, n: 6, trail: 'ligne' }] },
  { id: 'deux-cheminees', tier: 0, duree: 1.6, items: [{ t: 0.7, lane: 0, kind: 'cheminee' }, { t: 0.7, lane: 1, kind: 'cheminee' }], plumes: [{ t: 0.2, lane: 2, n: 7, trail: 'ligne' }] },
  { id: 'plumes-libres', tier: 0, duree: 1.3, items: [], plumes: [{ t: 0, lane: 0, n: 4, trail: 'ligne' }, { t: 0.5, lane: 1, n: 4, trail: 'ligne' }, { t: 1.0, lane: 2, n: 3, trail: 'ligne' }], bonus: 1 },

  // --- Palier 1.
  { id: 'muret-large', tier: 1, duree: 1.5, items: [{ t: 0.7, lane: 'tous', kind: 'muret' }], plumes: [{ t: 0.3, lane: 1, n: 5, trail: 'arc' }] },
  { id: 'banniere-large', tier: 1, duree: 1.5, items: [{ t: 0.7, lane: 'tous', kind: 'banniere' }], plumes: [{ t: 0.3, lane: 0, n: 6, trail: 'ligne' }] },
  { id: 'trou-court', tier: 1, duree: 1.7, items: [{ t: 0.7, lane: 'tous', kind: 'trou', len: 3.6 }], plumes: [{ t: 0.4, lane: 1, n: 6, trail: 'arc' }] },
  { id: 'choix-trois', tier: 1, duree: 1.6, items: [{ t: 0.7, lane: 0, kind: 'muret' }, { t: 0.7, lane: 1, kind: 'cheminee' }, { t: 0.7, lane: 2, kind: 'banniere' }], plumes: [{ t: 0.3, lane: 0, n: 5, trail: 'arc' }], bonus: 2 },
  { id: 'caisses-montee', tier: 1, duree: 2.2, items: [{ t: 0.6, lane: 1, kind: 'caisses', len: 12 }], plumes: [{ t: 0.75, lane: 1, n: 8, trail: 'dessus', y: 1.45 }] },
  { id: 'rampe-caisses', tier: 1, duree: 2.4, items: [{ t: 0.5, lane: 0, kind: 'rampe', len: 16 }], plumes: [{ t: 0.9, lane: 0, n: 8, trail: 'dessus', y: 1.45 }], bonus: 2 },
  { id: 'palissade-couloir', tier: 1, duree: 2.0, items: [{ t: 0.6, lane: 0, kind: 'palissade' }, { t: 0.6, lane: 2, kind: 'palissade' }], plumes: [{ t: 0.4, lane: 1, n: 9, trail: 'ligne' }] },
  { id: 'navette-seule', tier: 1, duree: 1.8, items: [{ t: 1.1, lane: 1, kind: 'navette' }], plumes: [{ t: 0.2, lane: 2, n: 7, trail: 'ligne' }] },

  // --- Palier 2.
  { id: 'slalom', tier: 2, duree: 2.6, items: [
    { t: 0.6, lane: 0, kind: 'cheminee' }, { t: 0.6, lane: 1, kind: 'cheminee' },
    { t: 1.45, lane: 1, kind: 'cheminee' }, { t: 1.45, lane: 2, kind: 'cheminee' },
    { t: 2.3, lane: 0, kind: 'cheminee' }, { t: 2.3, lane: 1, kind: 'cheminee' },
  ], plumes: [{ t: 0.2, lane: 2, n: 4, trail: 'ligne' }, { t: 1.6, lane: 2, n: 3, trail: 'ligne' }] },
  { id: 'saut-glisse', tier: 2, duree: 2.0, items: [{ t: 0.6, lane: 'tous', kind: 'muret' }, { t: 1.55, lane: 'tous', kind: 'banniere' }], plumes: [{ t: 0.25, lane: 1, n: 5, trail: 'arc' }, { t: 1.2, lane: 1, n: 4, trail: 'ligne' }] },
  { id: 'caisses-cheminee', tier: 2, duree: 2.4, items: [
    { t: 0.6, lane: 0, kind: 'caisses', len: 14 }, { t: 0.6, lane: 1, kind: 'caisses', len: 14 }, { t: 0.6, lane: 2, kind: 'cheminee' },
    { t: 1.4, lane: 2, kind: 'cheminee' },
  ], plumes: [{ t: 0.8, lane: 1, n: 8, trail: 'dessus', y: 1.45 }], bonus: 0 },
  { id: 'trou-banniere', tier: 2, duree: 2.3, items: [{ t: 0.6, lane: 'tous', kind: 'trou', len: 4 }, { t: 1.7, lane: 0, kind: 'banniere' }, { t: 1.7, lane: 1, kind: 'cheminee' }], plumes: [{ t: 0.3, lane: 2, n: 6, trail: 'arc' }] },
  { id: 'navettes-croisees', tier: 2, duree: 2.4, items: [{ t: 1.0, lane: 0, kind: 'navette' }, { t: 1.6, lane: 2, kind: 'navette' }, { t: 1.2, lane: 1, kind: 'muret' }], plumes: [{ t: 0.3, lane: 1, n: 5, trail: 'ligne' }] },
  { id: 'couloir-murets', tier: 2, duree: 2.6, items: [
    { t: 0.5, lane: 0, kind: 'palissade', len: 20 }, { t: 0.5, lane: 2, kind: 'palissade', len: 20 },
    { t: 0.9, lane: 1, kind: 'muret' }, { t: 1.7, lane: 1, kind: 'banniere' },
  ], plumes: [{ t: 0.5, lane: 1, n: 4, trail: 'arc' }] },
  { id: 'escalier-toits', tier: 2, duree: 2.8, items: [
    { t: 0.5, lane: 1, kind: 'rampe', len: 22 },
    { t: 0.8, lane: 0, kind: 'cheminee' }, { t: 0.8, lane: 2, kind: 'cheminee' }, { t: 1.9, lane: 0, kind: 'banniere' }, { t: 1.9, lane: 2, kind: 'muret' },
  ], plumes: [{ t: 0.9, lane: 1, n: 10, trail: 'dessus', y: 1.45 }], bonus: 1 },

  // --- Palier 3.
  { id: 'zigzag-rapide', tier: 3, duree: 2.6, items: [
    { t: 0.5, lane: 1, kind: 'cheminee' }, { t: 0.5, lane: 2, kind: 'cheminee' },
    { t: 1.15, lane: 0, kind: 'cheminee' }, { t: 1.15, lane: 1, kind: 'muret' },
    { t: 1.85, lane: 1, kind: 'cheminee' }, { t: 1.85, lane: 2, kind: 'cheminee' },
  ], plumes: [{ t: 0.1, lane: 0, n: 4, trail: 'ligne' }] },
  { id: 'double-trou', tier: 3, duree: 2.5, items: [{ t: 0.6, lane: 'tous', kind: 'trou', len: 3.6 }, { t: 1.6, lane: 'tous', kind: 'trou', len: 3.6 }], plumes: [{ t: 0.3, lane: 1, n: 5, trail: 'arc' }, { t: 1.3, lane: 1, n: 5, trail: 'arc' }] },
  { id: 'toit-navette', tier: 3, duree: 2.8, items: [
    { t: 0.5, lane: 2, kind: 'rampe', len: 18 },
    { t: 1.4, lane: 0, kind: 'navette' }, { t: 1.4, lane: 1, kind: 'navette' },
  ], plumes: [{ t: 0.9, lane: 2, n: 8, trail: 'dessus', y: 1.45 }] },
  { id: 'glisse-saut-glisse', tier: 3, duree: 2.6, items: [
    { t: 0.5, lane: 'tous', kind: 'banniere' }, { t: 1.3, lane: 'tous', kind: 'muret' }, { t: 2.1, lane: 0, kind: 'banniere' }, { t: 2.1, lane: 1, kind: 'banniere' }, { t: 2.1, lane: 2, kind: 'cheminee' },
  ], plumes: [{ t: 0.9, lane: 1, n: 4, trail: 'arc' }] },
  { id: 'labyrinthe', tier: 3, duree: 3.0, items: [
    { t: 0.5, lane: 0, kind: 'palissade', len: 16 }, { t: 0.5, lane: 1, kind: 'muret' },
    { t: 1.2, lane: 2, kind: 'cheminee' }, { t: 1.2, lane: 1, kind: 'banniere' },
    { t: 1.95, lane: 1, kind: 'cheminee' }, { t: 1.95, lane: 2, kind: 'muret' }, { t: 2.6, lane: 0, kind: 'cheminee' }, { t: 2.6, lane: 1, kind: 'cheminee' },
  ], plumes: [{ t: 2.2, lane: 2, n: 4, trail: 'ligne' }] },
];

/** Poids d'un palier selon la distance parcourue. */
export function tierWeights(distance: number): [number, number, number, number] {
  const d = distance;
  return [
    Math.max(0.15, 3 - d / 250),
    Math.min(3, 0.5 + d / 400),
    d < 500 ? 0 : Math.min(3, (d - 500) / 500),
    d < 1400 ? 0 : Math.min(2.5, (d - 1400) / 800),
  ];
}

/** Motif miroir (couloirs 0 et 2 échangés) : préserve la franchissabilité. */
export function mirror(p: Pattern): Pattern {
  const m = (l: 0 | 1 | 2): 0 | 1 | 2 => (2 - l) as 0 | 1 | 2;
  return {
    ...p,
    id: `${p.id}~`,
    items: p.items.map((i) => ({ ...i, lane: i.lane === 'tous' ? 'tous' : m(i.lane) })),
    plumes: p.plumes.map((pl) => ({ ...pl, lane: m(pl.lane) })),
    ...(p.bonus !== undefined ? { bonus: m(p.bonus) } : {}),
  };
}
