import { mixRGB, rgb, type RGB } from './colors';

/** Direction artistique : quatre quartiers d'Ombrelune, quatre heures du jour. */
export interface Palette {
  nom: string;
  sous: string;
  ciel: [string, string, string];
  astre: string;
  halo: string;
  loin: string;
  milieu: string;
  pres: string;
  brume: string;
  ardoise: string;
  ardoise2: string;
  joint: string;
  facade: string;
  facade2: string;
  toit: string;
  fenetre: string;
  lanterne: [string, string];
  brique: string;
  bois: string;
  tissu: [string, string];
  metal: string;
  accent: string;
}

export const PALETTES: readonly Palette[] = [
  {
    nom: 'Les Toits d\'Ardoise', sous: 'Crépuscule',
    ciel: ['#241f4a', '#b44f78', '#ffb36b'], astre: '#fff1d6', halo: '#ffcf9a',
    loin: '#7a4775', milieu: '#4c3263', pres: '#2c2347', brume: '#c97a82',
    ardoise: '#3e4670', ardoise2: '#363d63', joint: '#8a8fb8', facade: '#7d4f5f', facade2: '#5d3a4f', toit: '#33395c',
    fenetre: '#ffcf7a', lanterne: ['#ff8a4c', '#ffd27a'], brique: '#a8503f', bois: '#9a6a45', tissu: ['#e2483d', '#f1d6a8'], metal: '#c98b52', accent: '#ffb36b',
  },
  {
    nom: 'Le Marché des Lanternes', sous: 'Nuit de fête',
    ciel: ['#0c0a24', '#3a1640', '#9a3443'], astre: '#ffe9c4', halo: '#ff9a5a',
    loin: '#4a1d45', milieu: '#311536', pres: '#1d0f25', brume: '#6b2848',
    ardoise: '#3d2b46', ardoise2: '#35253d', joint: '#a0708a', facade: '#6e2f3e', facade2: '#4f2232', toit: '#2c1b33',
    fenetre: '#ffb347', lanterne: ['#ff4f3a', '#ffc145'], brique: '#8f3b35', bois: '#8b5133', tissu: ['#ffc145', '#c2273a'], metal: '#e0a54a', accent: '#ff6b4a',
  },
  {
    nom: 'Le Quartier des Horloges', sous: 'Heure bleue',
    ciel: ['#08162f', '#1d4673', '#7fb3c9'], astre: '#e9f4ff', halo: '#9fd0ff',
    loin: '#2d557a', milieu: '#1e3c5e', pres: '#132842', brume: '#4f7f9c',
    ardoise: '#2d3c58', ardoise2: '#27344e', joint: '#7f9cbf', facade: '#3f5674', facade2: '#2f425c', toit: '#22304a',
    fenetre: '#ffe2a0', lanterne: ['#ffd36b', '#9fe3ff'], brique: '#7a4a3c', bois: '#7d5a3e', tissu: ['#d9a441', '#2f6f9f'], metal: '#d9a441', accent: '#ffd36b',
  },
  {
    nom: 'Les Serres Suspendues', sous: 'Aube',
    ciel: ['#3a6b8c', '#9fd3c7', '#ffd9a8'], astre: '#fff7e0', halo: '#ffe2b0',
    loin: '#8fb8b0', milieu: '#6a9a92', pres: '#466e6c', brume: '#cfe6d8',
    ardoise: '#4a6767', ardoise2: '#425d5d', joint: '#a8cfc4', facade: '#c9a88a', facade2: '#a8876c', toit: '#3f5a5a',
    fenetre: '#fff1c4', lanterne: ['#ffb07a', '#f6f0a0'], brique: '#b56a52', bois: '#a57a52', tissu: ['#5fbf8f', '#ffe6a8'], metal: '#8fd0c0', accent: '#ff9f7a',
  },
];

export interface MixedPalette {
  [k: string]: RGB | RGB[];
}

/** Couleur d'un champ, fondue entre deux quartiers. */
export function blendField(a: Palette, b: Palette, t: number, key: keyof Palette): RGB {
  const va = a[key];
  const vb = b[key];
  if (typeof va !== 'string' || typeof vb !== 'string') throw new Error(`champ non couleur : ${String(key)}`);
  return mixRGB(rgb(va), rgb(vb), t);
}

/** Quartier courant et avancée du fondu vers le suivant. */
export function biomeBlend(distance: number, longueur: number): { a: number; b: number; t: number } {
  const q = Math.floor(distance / longueur);
  const local = distance - q * longueur;
  const fondu = 140;
  const a = q % PALETTES.length;
  const b = (q + 1) % PALETTES.length;
  const t = local > longueur - fondu ? (local - (longueur - fondu)) / fondu : 0;
  return { a, b, t };
}
