import { describe, expect, it } from 'vitest';
import { autoplay } from '../../src/core/bot';
import { mirror, PATTERNS, tierWeights } from '../../src/core/patterns';
import { defaultConfig, Run } from '../../src/core/run';

describe('motifs d\'obstacles', () => {
  it('identifiants uniques et durées positives', () => {
    expect(new Set(PATTERNS.map((p) => p.id)).size).toBe(PATTERNS.length);
    for (const p of PATTERNS) expect(p.duree).toBeGreaterThan(0);
  });

  it('chaque palier a des motifs', () => {
    for (const t of [0, 1, 2, 3]) expect(PATTERNS.some((p) => p.tier === t)).toBe(true);
  });

  it('le miroir échange les couloirs 0 et 2', () => {
    const p = PATTERNS.find((x) => x.id === 'deux-cheminees')!;
    expect(mirror(p).items.map((i) => i.lane)).toEqual([2, 1]);
  });

  it('les paliers difficiles arrivent avec la distance', () => {
    expect(tierWeights(0)[3]).toBe(0);
    expect(tierWeights(0)[2]).toBe(0);
    expect(tierWeights(3000)[3]).toBeGreaterThan(1);
  });

  // Chaque motif (et son miroir) est franchi par le robot, lentement et à pleine vitesse.
  for (const p of PATTERNS) {
    it(`franchissable : ${p.id}`, () => {
      for (const [startZ, seed] of [[0, 1], [9000, 2]] as const) {
        for (const pat of [p, mirror(p)]) {
          const r = autoplay(new Run({ ...defaultConfig(seed), patterns: [pat], startZ }), startZ + 450);
          expect(r.over, `${pat.id} à ${startZ} m : ${r.cause}`).toBe(false);
        }
      }
    });
  }
});
