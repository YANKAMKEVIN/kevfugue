import { hash, Rng } from './rng';
import type { Modifier } from './run';

/** Défi du jour : même course pour tout le monde, un objectif de score et deux sceaux à la clé. */
export interface Daily {
  date: string;
  seed: number;
  modifiers: Modifier[];
  objectif: number;
  titre: string;
}

export const MODIFIER_TEXT: Record<Modifier, { nom: string; desc: string }> = {
  vent: { nom: 'Vent arrière', desc: 'Tout va 12 % plus vite.' },
  plumesOr: { nom: 'Plumes d\'or', desc: 'Chaque plume compte double.' },
  brumeTenace: { nom: 'Brume tenace', desc: 'La Brume reste collée plus longtemps.' },
  sansBonus: { nom: 'Mains nues', desc: 'Aucun bonus sur les toits.' },
  nuit: { nom: 'Nuit sans lune', desc: 'Les lanternes sont la seule lumière.' },
};

const TITRES = ['La tournée de l\'aube', 'Le courrier urgent', 'La lettre perdue', 'Le colis du maire', 'La course des lampions', 'Le télégramme fou', 'La dépêche secrète'];

export function dateKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const j = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${j}`;
}

export function dailyFor(date: string): Daily {
  const seed = hash(`kevfugue-defi-${date}`);
  const rng = new Rng(seed);
  const tous: Modifier[] = ['vent', 'plumesOr', 'brumeTenace', 'sansBonus', 'nuit'];
  const a = rng.pick(tous);
  let b = rng.pick(tous);
  while (b === a || (a === 'plumesOr' && b === 'sansBonus') || (b === 'plumesOr' && a === 'sansBonus')) b = rng.pick(tous);
  const modifiers = rng.chance(0.55) ? [a, b] : [a];
  const objectif = Math.round((3000 + rng.int(0, 10) * 400) * (modifiers.includes('vent') ? 1.15 : 1) / 100) * 100;
  return { date, seed, modifiers, objectif, titre: rng.pick(TITRES) };
}
