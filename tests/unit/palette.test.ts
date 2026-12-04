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
const papier = lire('styles/papier.css');
const hud = lire('styles/hud.css');
/** Toutes les couleurs opaques d'une règle CSS (dégradés compris). */
const couleurs = (feuille: string, selecteur: string): Rgb[] => {
  const regle = feuille.match(new RegExp(`\\n${selecteur.replace(/[.]/g, '\\.')} \\{[^}]*\\}`))?.[0] ?? '';
  const fonds = regle.match(/background[^;]*;/g)?.join(' ') ?? '';
  return [...(fonds.match(/#[0-9a-f]{6}/gi) ?? []).map(hex), ...(fonds.match(/var\(--([a-z0-9-]+)\)/g) ?? []).filter((v) => !/grain|avion/.test(v)).map((v) => jeton(v.slice(6, -1)))];
};

describe('palette : lisibilité', () => {
  it('la palette de la planche est bien celle du jeu', () => {
    expect(jeton('violet')).toEqual(hex('#3A2A6B'));
    expect(jeton('abricot')).toEqual(hex('#F7B267'));
    expect(jeton('corail')).toEqual(hex('#F25C54'));
    expect(jeton('papier')).toEqual(hex('#F4F1DE'));
  });

  it('les encres tiennent 4,5:1 sur le papier, même ombré', () => {
    for (const fond of ['papier', 'papier-2'] as const) {
      for (const texte of ['violet', 'encre', 'encre-2', 'cire'] as const) {
        expect(contrast(jeton(texte), jeton(fond)), `${texte} sur ${fond}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    // Le pied de la feuille des panneaux est son point le plus sombre.
    for (const fond of couleurs(papier, '.panneau')) {
      for (const texte of ['violet', 'encre', 'encre-2', 'cire'] as const) expect(contrast(jeton(texte), fond), `${texte} sur la feuille`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('les textes clairs tiennent 4,5:1 sur la nuit et sur le violet', () => {
    for (const fond of ['nuit', 'violet'] as const) {
      for (const texte of ['papier', 'abricot', 'lavande'] as const) {
        expect(contrast(jeton(texte), jeton(fond)), `${texte} sur ${fond}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('la pastille garde les textes lisibles même posée sur du blanc pur (lune, aube)', () => {
    const fond = pose('pastille', BLANC);
    for (const texte of ['papier', 'abricot'] as const) {
      expect(contrast(jeton(texte), fond), `${texte} sur pastille`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('le pli (bouton d\'action) : encre violette lisible sur tout son papier', () => {
    const fonds = couleurs(papier, '.btn-principal');
    expect(fonds.length).toBeGreaterThanOrEqual(2);
    for (const c of fonds) {
      expect(contrast(jeton('violet'), c), 'verbe sur le pli').toBeGreaterThanOrEqual(4.5);
      expect(contrast(jeton('encre-2'), c), 'sous-titre sur le pli').toBeGreaterThanOrEqual(4.5);
    }
  });

  it('cire et abricot : seul un texte de nuit se lit dessus', () => {
    // Sceau de la Fugue prêt, série « Intouchable », vignette de prix, annonce de bonus.
    for (const c of couleurs(hud, '.fugue-btn.pret')) expect(contrast(jeton('nuit'), c), 'Fugue sur son sceau').toBeGreaterThanOrEqual(4.5);
    expect(contrast(jeton('nuit'), jeton('corail'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(jeton('nuit'), jeton('abricot'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(jeton('encre'), jeton('abricot'))).toBeGreaterThanOrEqual(4.5);
  });

  it('papier crème et encre violette, jamais noir sur blanc', () => {
    expect(css).not.toMatch(/--papier:\s*#fff(fff)?\b/i);
    expect(css).not.toMatch(/--(encre|nuit):\s*#000(000)?\b/i);
  });
});

describe('palette : daltonisme', () => {
  const VISIONS: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

  it('abricot (à gagner), cire (fait, sceau, alerte) et violet (encre, en cours) restent distincts : ΔE ≥ 10', () => {
    const noms = ['abricot', 'corail', 'cire', 'violet', 'papier', 'nuit'] as const;
    const paires: Array<[string, string]> = [
      ['abricot', 'corail'], ['abricot', 'cire'], ['abricot', 'violet'], ['abricot', 'papier'], ['abricot', 'nuit'],
      ['corail', 'violet'], ['corail', 'papier'], ['corail', 'nuit'], ['cire', 'violet'], ['cire', 'papier'], ['violet', 'papier'],
    ];
    expect(new Set(paires.flat()).size).toBe(noms.length);
    for (const d of VISIONS) {
      for (const [a, b] of paires) expect(deltaE(simulate(jeton(a), d), simulate(jeton(b), d)), `${a} / ${b} en ${d}`).toBeGreaterThanOrEqual(10);
    }
  });

  it('un cran d\'amélioration ciré se distingue d\'une case vide', () => {
    for (const d of VISIONS) expect(deltaE(simulate(jeton('corail'), d), simulate(jeton('papier'), d)), d).toBeGreaterThanOrEqual(10);
  });
});

describe('jamais la couleur seule', () => {
  const ecrans = lire('ui/screens.ts');
  const fin = lire('ui/fin.ts');

  it('mission faite : une coche et le tampon « Livré », en plus de la cire', () => {
    expect(ecrans).toContain("m.faite ? icone('coche') : ''");
    expect(ecrans).toContain("m.faite ? tampon('Livré') : null");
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
    const tuile = lire('styles/titre.css').match(/\n\.tuile \{[^}]*\}/)?.[0] ?? '';
    expect(tuile).not.toBe('');
    expect(tuile).not.toMatch(/gradient|box-shadow|animation/);
    expect(lire('styles/titre.css')).not.toContain('.tuile.pulse');
  });
});
