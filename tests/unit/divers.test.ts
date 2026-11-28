import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../../src/core/characters';
import { powerDuration, POWER_KINDS } from '../../src/core/config';
import { dailyFor, dateKey, MODIFIER_TEXT } from '../../src/core/daily';
import { hash, Rng } from '../../src/core/rng';

describe('hasard', () => {
  it('reproductible et uniforme', () => {
    const a = new Rng(5);
    const b = new Rng(5);
    const xs = Array.from({ length: 1000 }, () => a.next());
    expect(xs).toEqual(Array.from({ length: 1000 }, () => b.next()));
    const moy = xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(moy).toBeGreaterThan(0.45);
    expect(moy).toBeLessThan(0.55);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
  });

  it('tirage pondéré', () => {
    const r = new Rng(9);
    const n = [0, 0, 0];
    for (let i = 0; i < 3000; i++) n[r.weighted([1, 0, 3])]!++;
    expect(n[1]).toBe(0);
    expect(n[2]!).toBeGreaterThan(n[0]! * 2);
  });

  it('hachage stable', () => {
    expect(hash('kevfugue')).toBe(hash('kevfugue'));
    expect(hash('a')).not.toBe(hash('b'));
  });
});

describe('défi du jour', () => {
  it('format de date local', () => {
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('même jour, même défi ; jours différents, défis différents', () => {
    expect(dailyFor('2026-11-28')).toEqual(dailyFor('2026-11-28'));
    const seeds = new Set(Array.from({ length: 30 }, (_, i) => dailyFor(`2026-12-${String(i + 1).padStart(2, '0')}`).seed));
    expect(seeds.size).toBe(30);
  });

  it('modificateurs compatibles et décrits', () => {
    for (let i = 1; i <= 60; i++) {
      const d = dailyFor(`2027-01-${i}`);
      expect(d.modifiers.length).toBeGreaterThan(0);
      expect(new Set(d.modifiers).size).toBe(d.modifiers.length);
      expect(d.modifiers.includes('plumesOr') && d.modifiers.includes('sansBonus')).toBe(false);
      for (const m of d.modifiers) expect(MODIFIER_TEXT[m].nom).toBeTruthy();
      expect(d.objectif).toBeGreaterThanOrEqual(3000);
    }
  });
});

describe('personnages et bonus', () => {
  it('sept messagers, identifiants uniques, Lou gratuite', () => {
    expect(CHARACTERS).toHaveLength(7);
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(7);
    expect(CHARACTERS[0]!.prix).toBe(0);
  });

  it('les améliorations rallongent les bonus', () => {
    for (const k of POWER_KINDS) expect(powerDuration(k, 5)).toBeGreaterThan(powerDuration(k, 0));
  });
});
