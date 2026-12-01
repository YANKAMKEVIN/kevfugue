/**
 * Guide des premiers pas : dit quoi désigner selon l'état de la course, sans toucher au DOM.
 * Le tout premier geste est montré par une main fantôme, monde ralenti ; il n'est guidé qu'une fois
 * (drapeau `premierGeste` de la sauvegarde). Les règles suivantes arrivent une à la fois, en jouant.
 */
import type { Action } from './player';

/** Sens du glissement montré au joueur. */
export type Direction = 'haut' | 'bas' | 'gauche' | 'droite';

/** Ce que le guide lit de la course en cours. */
export interface Progres {
  distance: number;
  sauts: number;
  glissades: number;
  couloirs: number;
  elan: number;
}

export interface Etape {
  id: 'saut' | 'glisse' | 'couloir' | 'elan';
  texte: string;
  /** Glissement à mimer ; `null` pour une règle qui s'apprend sans geste précis. */
  direction: Direction | null;
  faite(p: Progres): boolean;
}

export const ETAPES: readonly Etape[] = [
  { id: 'saut', texte: 'Glisse vers le haut pour sauter', direction: 'haut', faite: (p) => p.sauts > 0 },
  { id: 'glisse', texte: 'Glisse vers le bas pour passer dessous', direction: 'bas', faite: (p) => p.glissades > 0 },
  { id: 'couloir', texte: 'Glisse sur le côté pour changer de couloir', direction: 'droite', faite: (p) => p.couloirs > 0 },
  { id: 'elan', texte: 'Frôle les obstacles : l\'élan se remplit', direction: null, faite: (p) => p.elan > 0.25 || p.distance > 450 },
];

/** Valeur d'étape d'un joueur qui connaît déjà toutes les règles. */
export const GUIDE_FINI = ETAPES.length;
/** La main apparaît dès les premiers mètres ; les consignes suivantes laissent le temps de regarder. */
export const DEPART_MAIN = 4;
export const DEPART_CONSIGNES = 25;
/** Vitesse du monde tant que la main attend le premier geste. */
export const RALENTI = 0.35;

/** Quand un obstacle approche, la main montre le geste qui le franchit plutôt que la leçon du moment. */
const URGENCES: Record<Action, { texte: string; direction: Direction }> = {
  saut: { texte: 'Glisse vers le haut pour sauter', direction: 'haut' },
  glisse: { texte: 'Glisse vers le bas pour passer dessous', direction: 'bas' },
  gauche: { texte: 'Glisse vers la gauche pour l\'éviter', direction: 'gauche' },
  droite: { texte: 'Glisse vers la droite pour l\'éviter', direction: 'droite' },
};

export interface Guidage {
  /** Étape en cours une fois passées celles déjà réussies. */
  etape: number;
  texte: string | null;
  direction: Direction | null;
  /** Main fantôme, cible éclairée, reste assombri : seulement pour le tout premier geste. */
  main: boolean;
  /** Facteur de vitesse du monde (1 : vitesse normale). */
  ralenti: number;
}

/** Vrai dès que le joueur a fait un geste, quel qu'il soit. */
export function premierGesteFait(p: Progres): boolean {
  return p.sauts + p.glissades + p.couloirs > 0;
}

/** Passe les étapes déjà réussies, sans jamais revenir en arrière. */
export function avancer(etape: number, p: Progres): number {
  let e = Math.max(0, etape);
  while (e < ETAPES.length && (ETAPES[e] as Etape).faite(p)) e++;
  return Math.min(e, GUIDE_FINI);
}

const RIEN = (etape: number): Guidage => ({ etape, texte: null, direction: null, main: false, ralenti: 1 });

/**
 * @param etat `etape` : étape mémorisée ; `premierGeste` : drapeau de la sauvegarde.
 * @param urgence geste conseillé pour l'obstacle qui arrive (ou `null` si la voie est libre).
 */
export function guider(etat: { etape: number; premierGeste: boolean }, p: Progres, urgence: Action | null = null): Guidage {
  const etape = avancer(etat.etape, p);
  const main = !etat.premierGeste && !premierGesteFait(p);
  if (main) {
    if (p.distance < DEPART_MAIN) return RIEN(etape);
    const lecon = ETAPES[etape];
    const cible = urgence ? URGENCES[urgence] : lecon?.direction ? { texte: lecon.texte, direction: lecon.direction } : URGENCES.saut;
    return { etape, texte: cible.texte, direction: cible.direction, main: true, ralenti: RALENTI };
  }
  const lecon = ETAPES[etape];
  if (!lecon || p.distance < DEPART_CONSIGNES) return RIEN(etape);
  return { etape, texte: lecon.texte, direction: lecon.direction, main: false, ralenti: 1 };
}
