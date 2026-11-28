import { describe, expect, it } from 'vitest';
import { dailyFor } from '../../src/core/daily';
import { applyRunResult, buyCharacter, buyUpgrade, newProfile, runConfigFor, selectCharacter, upgradeCost } from '../../src/core/profile';
import { emptyStats } from '../../src/core/run';

describe('profil et boutique', () => {
  it('un profil neuf : Lou, un sceau, rang 0', () => {
    const p = newProfile();
    expect(p.owned).toEqual(['lou']);
    expect(p.sceaux).toBe(1);
    expect(p.missions).toHaveLength(3);
  });

  it('acheter un personnage coûte des plumes', () => {
    const p = newProfile();
    expect(buyCharacter(p, 'tiago')).toBe('pauvre');
    p.plumes = 2000;
    expect(buyCharacter(p, 'tiago')).toBe('ok');
    expect(p.plumes).toBe(500);
    expect(buyCharacter(p, 'tiago')).toBe('deja');
    expect(selectCharacter(p, 'tiago')).toBe(true);
    expect(selectCharacter(p, 'gus')).toBe(false);
  });

  it('Fil se débloque par le rang de missions', () => {
    const p = newProfile();
    p.plumes = 1e6;
    expect(buyCharacter(p, 'fil')).toBe('verrouille');
    p.rang = 8;
    expect(buyCharacter(p, 'fil')).toBe('ok');
  });

  it('améliorations : 5 niveaux, prix croissants', () => {
    const p = newProfile();
    p.plumes = 1e6;
    let dernier = 0;
    for (let i = 0; i < 5; i++) {
      const c = upgradeCost(p, 'aimant')!;
      expect(c).toBeGreaterThan(dernier);
      dernier = c;
      expect(buyUpgrade(p, 'aimant')).toBe('ok');
    }
    expect(buyUpgrade(p, 'aimant')).toBe('max');
    expect(upgradeCost(p, 'aimant')).toBeNull();
  });

  it('une course rapporte ses plumes, le record et fait avancer les missions', () => {
    const p = newProfile();
    const s = emptyStats();
    s.plumes = 120;
    s.score = 4321.7;
    s.distance = 800;
    const r = applyRunResult(p, s);
    expect(p.plumes).toBe(120);
    expect(r.nouveauRecord).toBe(true);
    expect(p.meilleurScore).toBe(4321);
    expect(p.totaux.courses).toBe(1);
    expect(applyRunResult(p, emptyStats()).nouveauRecord).toBe(false);
  });

  it('trois missions accomplies : rang supérieur, multiplicateur, sceau', () => {
    const p = newProfile();
    for (const m of p.missions) m.faite = true;
    const r = applyRunResult(p, emptyStats());
    expect(r.rangAtteint).toBe(1);
    expect(p.rang).toBe(1);
    expect(runConfigFor(p, 1).multiplier).toBe(2);
    expect(p.sceaux).toBe(2);
    expect(p.missions.every((m) => !m.faite)).toBe(true);
  });

  it('défi du jour : deux sceaux une seule fois', () => {
    const p = newProfile();
    const d = dailyFor('2026-11-28');
    const s = emptyStats();
    s.score = d.objectif + 10;
    expect(applyRunResult(p, s, d).defiReussi).toBe(true);
    expect(p.sceaux).toBe(3);
    expect(applyRunResult(p, s, d).defiReussi).toBe(false);
    expect(p.sceaux).toBe(3);
    expect(runConfigFor(p, d.seed, d).modifiers).toEqual(d.modifiers);
  });
});
