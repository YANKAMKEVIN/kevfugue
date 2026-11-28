import { describe, expect, it } from 'vitest';
import { applyRun, completedDuring, liveProgress, missionsForRank, missionText, RANK_MAX, targetFor, TEMPLATES, templateById } from '../../src/core/missions';
import { emptyStats } from '../../src/core/run';

describe('missions', () => {
  it('trois missions distinctes par rang, sur des statistiques différentes', () => {
    for (let r = 0; r <= RANK_MAX; r++) {
      const ms = missionsForRank(r);
      expect(ms).toHaveLength(3);
      const stats = ms.map((m) => templateById(m.id)!.stat);
      expect(new Set(stats).size).toBe(3);
    }
  });

  it('déterministes', () => {
    expect(missionsForRank(5)).toEqual(missionsForRank(5));
  });

  it('les cibles montent avec le rang et respectent leur plafond', () => {
    for (const t of TEMPLATES) {
      expect(targetFor(t, 10)).toBeGreaterThanOrEqual(targetFor(t, 0));
      if (t.max) expect(targetFor(t, 30)).toBeLessThanOrEqual(t.max);
    }
  });

  it('textes en français, sans « undefined »', () => {
    for (let r = 0; r < 12; r++) for (const m of missionsForRank(r)) {
      const t = missionText(m);
      expect(t).not.toMatch(/undefined|NaN/);
      expect(t.length).toBeGreaterThan(8);
    }
  });

  it('mission « course » : le meilleur résultat compte, pas le cumul', () => {
    const ms = [{ id: 'distance', cible: 500, progres: 0, faite: false }];
    const s = emptyStats();
    s.distance = 300;
    applyRun(ms, s);
    applyRun(ms, s);
    expect(ms[0]!.progres).toBe(300);
    expect(ms[0]!.faite).toBe(false);
    s.distance = 600;
    expect(applyRun(ms, s)).toEqual(['distance']);
    expect(ms[0]!.faite).toBe(true);
  });

  it('mission « total » : on cumule', () => {
    const ms = [{ id: 'aimants', cible: 3, progres: 0, faite: false }, { id: 'courses', cible: 2, progres: 0, faite: false }];
    const s = emptyStats();
    s.bonus.aimant = 2;
    applyRun(ms, s);
    expect(ms[0]!.progres).toBe(2);
    expect(applyRun(ms, s)).toEqual(['aimants', 'courses']);
  });

  it('progression en direct et annonce pendant la course', () => {
    const ms = [{ id: 'sauts', cible: 5, progres: 0, faite: false }];
    const s = emptyStats();
    s.sauts = 4;
    expect(liveProgress(ms[0]!, s)).toBe(4);
    expect(completedDuring(ms, s)).toEqual([]);
    s.sauts = 5;
    expect(completedDuring(ms, s)).toEqual(['sauts']);
  });
});
