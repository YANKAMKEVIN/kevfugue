/** Les messagers d'Ombrelune. */
export type CharacterId = 'lou' | 'tiago' | 'maia' | 'sacha' | 'noor' | 'gus' | 'fil';

export interface Perks {
  plumes: number;
  score: number;
  aimant: number;
  cerfvolant: number;
  elan: number;
  parapluieDepart: boolean;
}

export interface Look {
  peau: string;
  cheveux: string;
  haut: string;
  bas: string;
  echarpe: string;
  accent: string;
  coiffe: 'carre' | 'casquette' | 'lunettes' | 'capuche' | 'tresse' | 'kepi' | 'haut-de-forme';
  taille: number;
}

export interface Character {
  id: CharacterId;
  nom: string;
  titre: string;
  bio: string;
  pouvoir: string;
  prix: number;
  /** Déblocage par rang de missions plutôt qu'en plumes. */
  rangRequis?: number;
  perks: Perks;
  look: Look;
}

const BASE: Perks = { plumes: 1, score: 1, aimant: 1, cerfvolant: 1, elan: 1, parapluieDepart: false };

export const CHARACTERS: readonly Character[] = [
  {
    id: 'lou', nom: 'Lou', titre: 'La messagère', prix: 0,
    bio: 'Elle connaît chaque gouttière d\'Ombrelune et n\'a jamais livré une lettre en retard.',
    pouvoir: 'Équilibrée : aucun point faible.',
    perks: BASE,
    look: { peau: '#f1c7a1', cheveux: '#5a3524', haut: '#e8a73a', bas: '#3b3f6b', echarpe: '#e2483d', accent: '#8a5a33', coiffe: 'carre', taille: 1 },
  },
  {
    id: 'tiago', nom: 'Tiago', titre: 'Le débrouillard', prix: 1500,
    bio: 'Grand, rapide, et toujours une plume dorée qui dépasse de sa poche.',
    pouvoir: '+15 % de plumes ramassées.',
    perks: { ...BASE, plumes: 1.15 },
    look: { peau: '#b9805a', cheveux: '#1f1714', haut: '#f3ead8', bas: '#2f5d4a', echarpe: '#3f8f5f', accent: '#2f6b47', coiffe: 'casquette', taille: 1.08 },
  },
  {
    id: 'maia', nom: 'Maïa', titre: 'L\'inventrice', prix: 3000,
    bio: 'Son gant aimanté attire les plumes… et parfois les petites cuillères.',
    pouvoir: 'Aimant 50 % plus long.',
    perks: { ...BASE, aimant: 1.5 },
    look: { peau: '#f3cfae', cheveux: '#b4512b', haut: '#6c8db4', bas: '#4a3a58', echarpe: '#5cc8e6', accent: '#c9a043', coiffe: 'lunettes', taille: 0.95 },
  },
  {
    id: 'sacha', nom: 'Sacha', titre: 'Le petit ciré', prix: 4500,
    bio: 'Le plus jeune des messagers. Son parapluie rouge ne le quitte jamais.',
    pouvoir: 'Commence chaque course avec le parapluie.',
    perks: { ...BASE, parapluieDepart: true },
    look: { peau: '#f6d2b8', cheveux: '#3a2a1e', haut: '#f2c230', bas: '#f2c230', echarpe: '#d8312e', accent: '#d8312e', coiffe: 'capuche', taille: 0.88 },
  },
  {
    id: 'noor', nom: 'Noor', titre: 'L\'acrobate', prix: 7000,
    bio: 'Ancienne funambule du cirque des Lanternes. Elle frôle les cheminées en riant.',
    pouvoir: 'L\'élan se remplit 30 % plus vite.',
    perks: { ...BASE, elan: 1.3 },
    look: { peau: '#9c6b4a', cheveux: '#151018', haut: '#1f8a8a', bas: '#d9a441', echarpe: '#e9c46a', accent: '#d9a441', coiffe: 'tresse', taille: 1 },
  },
  {
    id: 'gus', nom: 'Vieux Gus', titre: 'Le facteur retraité', prix: 10000,
    bio: 'Quarante ans de tournées. Il court moins vite qu\'avant, mais il court mieux.',
    pouvoir: '+10 % de score.',
    perks: { ...BASE, score: 1.1 },
    look: { peau: '#efc3a0', cheveux: '#e9e4dc', haut: '#2c3e6b', bas: '#2c3e6b', echarpe: '#c9a043', accent: '#c9a043', coiffe: 'kepi', taille: 1.02 },
  },
  {
    id: 'fil', nom: 'Fil', titre: 'Le ramoneur', prix: 0, rangRequis: 8,
    bio: 'Il sort des cheminées sans prévenir, couvert de suie et de sourires.',
    pouvoir: 'Cerf-volant 50 % plus long.',
    perks: { ...BASE, cerfvolant: 1.5 },
    look: { peau: '#e8bf9c', cheveux: '#2a2420', haut: '#3a3a44', bas: '#26262e', echarpe: '#8f6cd9', accent: '#8f6cd9', coiffe: 'haut-de-forme', taille: 0.98 },
  },
];

export function characterById(id: string): Character {
  return CHARACTERS.find((c) => c.id === id) ?? (CHARACTERS[0] as Character);
}
