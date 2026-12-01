import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Deficiency, type Rgb, contrast, deltaE, hex, simulate } from '../support/vision';

const css = readFileSync(new URL('../../src/styles.css', import.meta.url), 'utf8');
const lire = (f: string): string => readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8');
const jeton = (nom: string): Rgb => {
  const m = css.match(new RegExp(`--${nom}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${nom}`);
  return hex(m[1]!);
};
/** Jeton translucide « rgba(r, g, b, a) » posé sur un fond opaque. */
const pose = (nom: string, fond: Rgb): Rgb => {
  const m = css.match(new RegExp(`--${nom}:\\s*rgba\\((\\d+),\\s*(\\d+),\\s*(\\d+),\\s*([\\d.]+)\\)`));
  if (!m) throw new Error(`jeton translucide introuvable : ${nom}`);
  const a = Number(m[4]);
  return [1, 2, 3].map((i, k) => Number(m[i]) * a + fond[k]! * (1 - a)) as Rgb;
};
const BLANC: Rgb = [255, 255, 255];
const ENCRE_BOUTON = hex('#3a1608');

describe('palette : lisibilité', () => {
  it('les textes tiennent 4,5:1 sur les fonds de nuit', () => {
    for (const fond of ['nuit', 'nuit-2', 'encre'] as const) {
      for (const texte of ['creme', 'creme-2', 'or', 'or-2', 'menthe'] as const) {
        expect(contrast(jeton(texte), jeton(fond)), `${texte} sur ${fond}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('la pastille garde les textes lisibles même posée sur du blanc pur (lune, aube)', () => {
    const fond = pose('pastille', BLANC);
    for (const texte of ['creme', 'creme-2', 'or'] as const) {
      expect(contrast(jeton(texte), fond), `${texte} sur pastille`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('le verre des panneaux aussi, sur le ciel le plus clair', () => {
    const fond = pose('verre', BLANC);
    for (const texte of ['creme', 'creme-2', 'or', 'or-2', 'menthe'] as const) {
      expect(contrast(jeton(texte), fond), `${texte} sur verre`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('l\'encre brune du bouton d\'action tient sur tout son dégradé, et sur la menthe', () => {
    const bouton = css.match(/\.btn-principal \{[^}]*background: linear-gradient\(([^;]+)\);/)?.[1] ?? '';
    const arrets = bouton.match(/#[0-9a-f]{6}/gi) ?? [];
    expect(arrets.length).toBe(3);
    for (const c of arrets) expect(contrast(ENCRE_BOUTON, hex(c)), `encre sur ${c}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hex('#1f3a2e'), jeton('menthe'))).toBeGreaterThanOrEqual(4.5);
    // Le score en dégradé : son arrêt le plus sombre reste lisible sur la nuit.
    expect(contrast(hex('#ff8a4c'), jeton('nuit-2'))).toBeGreaterThanOrEqual(4.5);
  });

  it('fond de nuit et texte crème, jamais noir sur blanc', () => {
    expect(css).not.toMatch(/--creme:\s*#fff(fff)?\b/i);
    expect(css).not.toMatch(/--encre:\s*#000(000)?\b/i);
  });
});

describe('palette : daltonisme', () => {
  const VISIONS: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

  it('or (en cours, à gagner), menthe (fait) et rouge de cire (sceau, alerte) restent distincts : ΔE ≥ 10', () => {
    const paires: Array<[string, Rgb, string, Rgb]> = [
      ['or', jeton('or'), 'menthe', jeton('menthe')],
      ['or', jeton('or'), 'rose', jeton('rose')],
      ['menthe', jeton('menthe'), 'rose', jeton('rose')],
      ['corail', jeton('corail'), 'menthe', jeton('menthe')],
      ['or', jeton('or'), 'nuit', jeton('nuit')],
      ['menthe', jeton('menthe'), 'nuit', jeton('nuit')],
    ];
    for (const d of VISIONS) {
      for (const [na, a, nb, b] of paires) expect(deltaE(simulate(a, d), simulate(b, d)), `${na} / ${nb} en ${d}`).toBeGreaterThanOrEqual(10);
    }
  });

  it('un cran d\'amélioration acquis se distingue d\'un cran vide', () => {
    const vide = BLANC.map((v, k) => v * 0.15 + jeton('nuit-2')[k]! * 0.85) as Rgb;
    for (const d of VISIONS) expect(deltaE(simulate(jeton('or'), d), simulate(vide, d)), d).toBeGreaterThanOrEqual(10);
  });
});

describe('jamais la couleur seule', () => {
  const ecrans = lire('ui/screens.ts');
  const fin = lire('ui/fin.ts');

  it('mission faite : une coche en plus de la menthe', () => {
    expect(ecrans).toContain("m.faite ? icone('coche') : ''");
  });

  it('achat hors de portée : un cadenas en plus de la teinte éteinte', () => {
    expect(ecrans).toContain("tropCher ? icone('cadenas', 'ico mini') : null");
  });

  it('niveau d\'amélioration : écrit en chiffres à côté des crans', () => {
    expect(ecrans).toContain('`niv. ${n}/${UPGRADE_MAX}`');
  });

  it('messager choisi, verrouillé, défi réussi : toujours un pictogramme ou un mot', () => {
    expect(ecrans).toContain("icone('coche', 'ico mini'), 'En course'");
    expect(ecrans).toContain("icone('cadenas', 'ico mini'), `Rang ${c.rangRequis}`");
    expect(ecrans).toContain("icone(defiFait ? 'coche' : 'calendrier')");
    expect(fin).toContain("'Défi réussi : +2 sceaux !'");
  });

  it('une seule couleur d\'action : le menu de l\'accueil n\'a ni dégradé ni halo', () => {
    const tuile = css.match(/\n\.tuile \{[^}]*\}/)?.[0] ?? '';
    expect(tuile).not.toBe('');
    expect(tuile).not.toMatch(/gradient|box-shadow|animation/);
    expect(css).not.toContain('.tuile.pulse');
  });
});
