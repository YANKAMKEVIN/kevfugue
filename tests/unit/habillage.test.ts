// Habillage « sacoche de messager » : police embarquée, verbe du jeu, matière sans moule générique,
// animations bon marché, mouvement réduit, cibles tactiles, HUD sans allocation par image.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = new URL('../../src/', import.meta.url).pathname;
const lire = (f: string): string => readFileSync(join(SRC, f), 'utf8');
const FEUILLES = ['styles.css', ...readdirSync(join(SRC, 'styles')).map((f) => `styles/${f}`)];
const css = FEUILLES.map(lire).join('\n');
/** Corps d'une règle (la première qui porte exactement ce sélecteur). */
const regle = (selecteur: string): string => {
  const m = css.match(new RegExp(`(?:^|\\n)${selecteur.replace(/[.[\]=':]/g, '\\$&')} \\{([^}]*)\\}`));
  if (!m) throw new Error(`règle introuvable : ${selecteur}`);
  return m[1]!;
};
const px = (corps: string, propriete: string): number => Number(corps.match(new RegExp(`(?:^|\\s)${propriete}:\\s*(\\d+)px`))?.[1] ?? NaN);

describe('lettrage : Yellowtail embarquée', () => {
  it('le fichier de police et sa licence sont dans le dépôt', () => {
    const police = join(SRC, 'fonts/yellowtail/yellowtail-latin-400.woff2');
    expect(existsSync(police)).toBe(true);
    expect(statSync(police).size).toBeGreaterThan(8000);
    expect(readFileSync(police).subarray(0, 4).toString('latin1')).toBe('wOF2');
    expect(lire('fonts/yellowtail/LICENSE.txt')).toContain('Apache License');
  });

  it('elle est déclarée localement et sert de police de titre', () => {
    expect(lire('styles/police.css')).toMatch(/font-family: 'Yellowtail';[^}]*url\('\.\.\/fonts\/yellowtail\/yellowtail-latin-400\.woff2'\)/s);
    expect(lire('styles.css')).toMatch(/--titre: 'Yellowtail'/);
    expect(lire('main.ts')).toContain("import './styles/police.css';");
  });

  it('aucun appel réseau : ni CDN de polices, ni feuille distante', () => {
    const tout = css + lire('main.ts') + readFileSync(join(SRC, '../index.html'), 'utf8');
    expect(tout).not.toMatch(/fonts\.googleapis|fonts\.gstatic|@import\s+url\(|url\(\s*['"]?https?:/);
    expect(tout).not.toMatch(/Fraunces/);
  });
});

describe('vocabulaire : on ne joue pas, on livre', () => {
  const ecrans = lire('ui/screens.ts') + lire('ui/fin.ts') + lire('ui/app.ts');

  it('le verbe de l\'accueil est « Livrer », porté par le pli', async () => {
    const { VERBE, VERBE_ENCORE } = await import('../../src/ui/poste');
    expect(VERBE).toBe('Livrer');
    expect(VERBE_ENCORE).toBe('Nouvelle tournée');
    expect(lire('ui/screens.ts')).toContain("pli(VERBE, [`avec ${perso.nom}`], { 'data-action': 'courir' }");
  });

  it('plus aucun « Jouer », « Rejouer » ni « Courir » sur un bouton', () => {
    expect(ecrans).not.toMatch(/'(Jouer|Rejouer|Courir)'/);
    expect(ecrans).toContain("'Finir la tournée'");
  });

  it('tous les boutons d\'action passent par le pli', () => {
    expect(ecrans).not.toMatch(/class: 'btn btn-principal'/);
    expect(ecrans.match(/\bpli\(/g)?.length).toBeGreaterThanOrEqual(6);
  });
});

describe('matière : papier, timbre, tampon', () => {
  it('ni pilule dorée, ni verre sombre à liseré, ni flou d\'arrière-plan', () => {
    expect(css).not.toMatch(/border-radius:\s*999px/);
    expect(css).not.toMatch(/backdrop-filter/);
    expect(css).not.toMatch(/--verre|--bord\b/);
    expect(regle('.btn-principal')).toMatch(/var\(--avion\) border-box/);
    expect(regle('.btn-secondaire')).not.toMatch(/background/);
  });

  it('le pli, les timbres et les étiquettes ont des angles vifs', () => {
    for (const s of ['.btn', '.btn-principal', '.panneau', '.tampon']) expect(px(regle(s), 'border-radius'), s).toBeLessThanOrEqual(4);
    expect(regle('.timbre')).toMatch(/border: var\(--dent\) dotted var\(--papier\)/);
    expect(regle('.chip')).toMatch(/clip-path: var\(--coins\)/);
  });

  it('le titre est un timbre posé de travers, pas une affiche centrée', () => {
    expect(regle('.titre')).toMatch(/align-items: flex-start/);
    expect(regle('.logo')).toMatch(/transform: rotate\(-4deg\)/);
    expect(regle('.logo')).not.toMatch(/text-align: center|margin: [^;]*auto/);
  });
});

describe('mouvement', () => {
  const images = [...css.matchAll(/@keyframes ([\w-]+) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)];

  it('toutes les animations ne touchent que transform et opacity', () => {
    expect(images.length).toBeGreaterThanOrEqual(10);
    for (const [, nom, corps] of images) {
      const proprietes = [...corps!.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
      expect(proprietes.filter((p) => p !== 'transform' && p !== 'opacity'), `@keyframes ${nom}`).toEqual([]);
    }
  });

  it('les transitions aussi', () => {
    const transitions = [...css.matchAll(/transition:\s*([^;]+);/g)].map((m) => m[1]!);
    expect(transitions.length).toBeGreaterThanOrEqual(5);
    for (const valeur of transitions) {
      // Les virgules d'une courbe cubic-bezier(…) ne séparent pas des propriétés.
      const proprietes = valeur.replace(/\([^)]*\)/g, '').split(',').map((t) => t.trim().split(' ')[0]);
      expect(proprietes.filter((p) => p !== 'transform' && p !== 'opacity' && p !== 'visibility'), valeur).toEqual([]);
    }
  });

  it('le timbre du titre bat au vent : c\'est le mouvement signature, lent et sans fin', () => {
    expect(regle('.logo')).toMatch(/animation: vent 5\.5s ease-in-out infinite alternate/);
  });

  it('mouvement réduit : tout s\'arrête, aucune boucle ne clignote', () => {
    const reduit = lire('styles.css').match(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\n\}/)?.[0] ?? '';
    expect(reduit).toMatch(/animation-duration: 0\.01ms !important/);
    expect(reduit).toMatch(/animation-iteration-count: 1 !important/);
    expect(reduit).toMatch(/transition-duration: 0\.01ms !important/);
  });
});

describe('cibles tactiles : 48 px au moins', () => {
  it('boutons, onglets, segments, étiquettes et bascules', () => {
    for (const s of ['.icon-btn', '.fugue-btn']) {
      expect(px(regle(s), 'width'), s).toBeGreaterThanOrEqual(48);
      expect(px(regle(s), 'height'), s).toBeGreaterThanOrEqual(48);
    }
    for (const s of ['.btn', '.btn-principal', '.btn-secondaire', '.btn-petit', '.btn-discret', '.onglets button', '.segments button', '.tuile']) {
      expect(px(regle(s), 'min-height'), s).toBeGreaterThanOrEqual(48);
    }
    expect(px(css.match(/\.bascule,\n\.reglage-ligne \{([^}]*)\}/)?.[1] ?? '', 'min-height')).toBeGreaterThanOrEqual(48);
  });

  it('aucun texte sous 12 px', () => {
    for (const [, v, unite] of css.matchAll(/font-size:\s*([\d.]+)(rem|px)/g)) expect(Number(v) * (unite === 'rem' ? 16 : 1), `${v}${unite}`).toBeGreaterThanOrEqual(12);
  });
});

describe('HUD : aucune allocation par image', () => {
  const hud = lire('ui/hud.ts');
  const maj = hud.slice(hud.indexOf('  update(run: Run'), hud.indexOf('  toast(texte: string'));

  it('la mise à jour ne crée ni nœud, ni tableau, ni objet', () => {
    expect(maj.length).toBeGreaterThan(400);
    expect(maj).not.toMatch(/\bh\(|createElement|querySelector|\bnew |\[\s*\]|\.map\(|\.filter\(|Object\.|=\s*\{/);
  });

  it('score, distance, plumes et élan ne touchent le DOM que lorsqu\'ils changent', () => {
    for (const cle of ['score', 'dist', 'plumes', 'elan']) expect(maj).toMatch(new RegExp(`!== this\\.last\\.${cle}\\) \\{`));
  });

  it('la bande d\'élan glisse (translateX) : ses rayures « par avion » ne s\'étirent pas', () => {
    expect(maj).toContain('this.elanFill.style.transform = `translateX(');
    expect(regle('.elan-fill')).toMatch(/repeating-linear-gradient/);
  });

  it('les sensations de course sont toujours là : plumes en vol, compteur qui sursaute, séries de frôlements', () => {
    expect(hud).toContain("class: 'plume-vol'");
    expect(css).toMatch(/\.chip-plumes\.pop \{\s*animation: plume-pop/);
    for (const n of [1, 2, 3]) expect(css).toContain(`.toast.esquive.serie-${n}`);
  });
});
