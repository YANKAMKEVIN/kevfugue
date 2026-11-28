import { describe, expect, it } from 'vitest';
import { autoplay } from '../../src/core/bot';
import { defaultConfig, Run } from '../../src/core/run';

describe('robot', () => {
  it('court 5 000 m sans faute sur dix graines', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const r = autoplay(new Run(defaultConfig(seed)), 5000);
      expect(r.over, `graine ${seed} : ${r.cause} à ${Math.round(r.player.z)} m (${r.lastPattern})`).toBe(false);
    }
  });
});
