// La course qui se sent : plumes qui volent au compteur, traits de vitesse, séries de frôlements, chute figée.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PHYS } from '../../src/core/config';
import { actionRetour } from '../../src/native/retour';
import {
  ARRET_CHUTE,
  arretChute,
  DEPART,
  impactChute,
  intensiteVitesse,
  motFrole,
  SERIE_FROLE,
  serieFrole,
  vibeFor,
  VOL_MAX,
  volPlume,
} from '../../src/render/juice';

describe('chute figée', () => {
  it('fige l’image un instant, sauf en mouvement réduit ou pour le pilote auto', () => {
    expect(arretChute(false, false)).toBe(ARRET_CHUTE);
    expect(ARRET_CHUTE).toBeGreaterThanOrEqual(0.4);
    expect(ARRET_CHUTE).toBeLessThanOrEqual(0.8);
    expect(arretChute(true, false)).toBe(0);
    expect(arretChute(false, true)).toBe(0);
  });

  it('zoom qui jaillit, voile rouge qui retombe, couleurs qui s’éteignent, puis retour au repos', () => {
    const debut = impactChute(0.08);
    expect(debut.zoom).toBeGreaterThan(1.07);
    expect(debut.voile).toBeGreaterThan(0.3);
    const fin = impactChute(ARRET_CHUTE * 0.95);
    expect(fin.voile).toBeLessThan(debut.voile);
    expect(fin.gris).toBeGreaterThan(debut.gris);
    expect(fin.zoom).toBeLessThan(debut.zoom);
    expect(impactChute(-1)).toEqual({ zoom: 1, voile: 0, gris: 0 });
    expect(impactChute(ARRET_CHUTE)).toEqual({ zoom: 1, voile: 0, gris: 0 });
  });

  it('le bouton retour pendant l’arrêt sur image montre le résultat, il ne quitte jamais l’appli', () => {
    expect(actionRetour('chute', 'titre')).toBe('resultat');
  });

  it('l’application passe par la chute figée avant la relance', () => {
    const src = readFileSync('src/ui/app.ts', 'utf8');
    expect(src).toMatch(/this\.etat = 'chute'/);
    expect(src).toMatch(/if \(this\.chuteT <= 0\) this\.finDeCourse\(\)/);
  });
});

describe('traits de vitesse', () => {
  it('une trace au départ lancé, plus forte avec la vitesse, pleine en Fugue', () => {
    const lent = intensiteVitesse(PHYS.speedMin, 0, -1);
    const vite = intensiteVitesse(PHYS.speedMax, 0, -1);
    expect(lent).toBeGreaterThan(0.1);
    expect(lent).toBeLessThan(0.3);
    expect(vite).toBeGreaterThan(lent + 0.4);
    expect(intensiteVitesse(PHYS.speedMin, 1, -1)).toBe(1);
  });

  it('le départ fouette puis retombe en un peu plus d’une seconde', () => {
    expect(intensiteVitesse(PHYS.speedMin, 0, 0)).toBeGreaterThan(0.9);
    expect(intensiteVitesse(PHYS.speedMin, 0, DEPART * 0.5)).toBeLessThan(0.9);
    expect(intensiteVitesse(PHYS.speedMin, 0, DEPART)).toBeCloseTo(intensiteVitesse(PHYS.speedMin, 0, -1));
  });
});

describe('plumes qui volent au compteur', () => {
  const from = { x: 195, y: 600 };
  const to = { x: 320, y: 40 };

  it('part du coureur et arrive pile sur le compteur, en rapetissant', () => {
    for (let i = 0; i < 6; i++) {
      const a = volPlume(from, to, i, 0);
      expect(a.x).toBeCloseTo(from.x);
      expect(a.y).toBeCloseTo(from.y);
      const b = volPlume(from, to, i, 1);
      expect(b.x).toBeCloseTo(to.x);
      expect(b.y).toBeCloseTo(to.y);
      expect(b.s).toBeLessThan(a.s);
    }
  });

  it('suit un arc qui alterne de côté, et file en accélérant', () => {
    const m0 = volPlume(from, to, 0, 0.3);
    const m1 = volPlume(from, to, 1, 0.3);
    expect(Math.sign(m0.x - m1.x)).toBe(-1);
    const pas = (k: number) => {
      const p = volPlume(from, to, 0, k);
      const q = volPlume(from, to, 0, k + 0.1);
      return Math.hypot(q.x - p.x, q.y - p.y);
    };
    expect(pas(0.85)).toBeGreaterThan(pas(0.05));
  });

  it('jamais plus de quelques plumes en vol à la fois', () => {
    expect(VOL_MAX).toBeGreaterThanOrEqual(4);
    expect(VOL_MAX).toBeLessThanOrEqual(12);
  });
});

describe('séries de frôlements', () => {
  it('compte les frôlements rapprochés, la série casse après la fenêtre', () => {
    expect(serieFrole([], 5)).toBe(0);
    expect(serieFrole([1, 2, 3], 4)).toBe(3);
    expect(serieFrole([1, 2, 3], 3 + SERIE_FROLE + 0.1)).toBe(0);
    expect(serieFrole([0, 10, 11], 12)).toBe(2);
  });

  it('le mot monte en audace avec la série', () => {
    expect(motFrole(1).texte).toBe('Frôlé !');
    expect(motFrole(2).texte).toBe('Frôlé ×2');
    expect(motFrole(3)).toEqual({ texte: 'Audacieux ×3', niveau: 1 });
    expect(motFrole(5).niveau).toBe(2);
    expect(motFrole(9)).toEqual({ texte: 'Intouchable ×9', niveau: 3 });
  });
});

describe('vibrations', () => {
  it('la chute vibre plus qu’une série, une série plus qu’un frôlement', () => {
    const total = (p: number[]) => p.reduce((a, b) => a + b, 0);
    expect(total(vibeFor('chute'))).toBeGreaterThan(total(vibeFor('serie')));
    expect(total(vibeFor('serie'))).toBeGreaterThan(total(vibeFor('frole')));
    expect(vibeFor('depart')).toHaveLength(1);
  });

  it('toutes les vibrations passent par le réglage', () => {
    const src = readFileSync('src/ui/app.ts', 'utf8');
    expect(src).toMatch(/vibrer\(vibeFor\('depart'\), this\.profile\.reglages\.vibrations/);
    expect(src).not.toMatch(/navigator\.vibrate/);
  });
});
