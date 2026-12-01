import { describe, expect, it } from 'vitest';
import { RANK_MAX } from '../../src/core/missions';
import { ECHECS, echec, estVictoire, phrasePerformance, prochaineRecompense, TITRE_SOBRE, titreFin, TITRES_VICTOIRE } from '../../src/core/praise';
import { applyRunResult, newProfile, type RunReport } from '../../src/core/profile';
import { emptyStats, type RunStats } from '../../src/core/run';

const rapport = (o: Partial<RunReport> = {}): RunReport => ({ plumes: 0, score: 1000, nouveauRecord: false, recordPrecedent: 5000, missionsFaites: [], rangAtteint: null, sceauxGagnes: 0, defiReussi: false, ...o });
const stats = (o: Partial<RunStats> = {}): RunStats => ({ ...emptyStats(), distance: 640, esquives: 7, plumes: 55, trebuchements: 1, ...o });

describe('titres de fin', () => {
  it('6 à 8 titres de victoire, tous différents', () => {
    expect(TITRES_VICTOIRE.length).toBeGreaterThanOrEqual(6);
    expect(TITRES_VICTOIRE.length).toBeLessThanOrEqual(8);
    expect(new Set(TITRES_VICTOIRE).size).toBe(TITRES_VICTOIRE.length);
  });

  it('le titre change d\'une belle course à l\'autre', () => {
    const vus = new Set<string>();
    for (let courses = 1; courses <= 8; courses++) vus.add(titreFin(rapport({ nouveauRecord: true }), courses));
    expect(vus.size).toBe(TITRES_VICTOIRE.length);
    for (const t of vus) expect(TITRES_VICTOIRE).toContain(t);
  });

  it('une course sans rien de neuf garde un titre sobre', () => {
    expect(estVictoire(rapport())).toBe(false);
    expect(titreFin(rapport(), 3)).toBe(TITRE_SOBRE);
    expect(estVictoire(rapport({ missionsFaites: ['sauts'] }))).toBe(true);
    expect(estVictoire(rapport({ rangAtteint: 2 }))).toBe(true);
    expect(estVictoire(rapport({ defiReussi: true }))).toBe(true);
  });
});

describe('phrase de performance', () => {
  it('nomme toujours la distance courue', () => {
    for (const s of [stats(), stats({ distance: 80 }), stats({ quartiers: 3, distance: 2600 }), stats({ fugues: 2 }), stats({ trebuchements: 0 })]) {
      expect(phrasePerformance(s, rapport())).toContain(`${Math.floor(s.distance).toLocaleString('fr-FR').replace(/[  ]/g, ' ')} m`);
    }
  });

  it('record battu : dit de combien', () => {
    expect(phrasePerformance(stats(), rapport({ nouveauRecord: true, score: 5300, recordPrecedent: 5000 }))).toBe('Record battu de 300 points : 640 m et 7 esquives.');
    expect(phrasePerformance(stats(), rapport({ nouveauRecord: true, score: 5001, recordPrecedent: 5000 }))).toContain('de 1 point :');
    expect(phrasePerformance(stats(), rapport({ nouveauRecord: true, recordPrecedent: 0 }))).toMatch(/^Premier record/);
  });

  it('choisit ce que la course a eu de remarquable, avec les accords', () => {
    expect(phrasePerformance(stats({ quartiers: 2, distance: 1300 }), rapport())).toBe('1 300 m à travers 2 quartiers, 7 esquives.');
    expect(phrasePerformance(stats({ fugues: 1, esquives: 1 }), rapport())).toBe('640 m, 1 Fugue déclenchée et 1 esquive.');
    expect(phrasePerformance(stats({ trebuchements: 0 }), rapport())).toBe('640 m sans un seul trébuchement, 7 esquives.');
    expect(phrasePerformance(stats(), rapport())).toBe('640 m courus, 7 esquives et 55 plumes ramassées.');
    expect(phrasePerformance(stats({ distance: 86 }), rapport())).toMatch(/^86 m seulement/);
  });
});

describe('prochaine récompense', () => {
  it('compte les missions qui restent avant le rang suivant', () => {
    const p = newProfile();
    expect(prochaineRecompense(p, rapport())).toBe('Encore 3 missions pour le rang 1 : score ×2 et un sceau de cire.');
    p.missions[0]!.faite = true;
    p.missions[1]!.faite = true;
    expect(prochaineRecompense(p, rapport())).toMatch(/^Plus qu'une mission pour le rang 1 : « .+ »\.$/);
  });

  it('annonce le messager offert par le rang', () => {
    const p = newProfile();
    p.rang = 7;
    expect(prochaineRecompense(p, rapport())).toContain('Fil rejoint tes messagers');
  });

  it('après un rang gagné : les nouvelles missions', () => {
    const p = newProfile();
    const s = emptyStats();
    for (const m of p.missions) m.progres = m.cible;
    for (const m of p.missions) m.faite = true;
    const rep = applyRunResult(p, s);
    expect(rep.rangAtteint).toBe(1);
    expect(prochaineRecompense(p, rep)).toBe('Nouvelles missions : au rang 2, score ×3 et un sceau de cire.');
  });

  it('au rang maximal, il reste le record', () => {
    const p = newProfile();
    p.rang = RANK_MAX;
    p.meilleurScore = 9000;
    expect(prochaineRecompense(p, rapport({ score: 8200 }))).toBe('Encore 800 points pour battre ton record.');
    expect(prochaineRecompense(p, rapport({ score: 9000, nouveauRecord: true }))).toContain('record');
  });
});

describe('chute', () => {
  it('chaque cause a un titre court et une raison qui dit la règle', () => {
    for (const cause of ['choc', 'brume', 'chute'] as const) {
      const e = echec(cause);
      expect(e).toBe(ECHECS[cause]);
      expect(e.titre.length).toBeLessThanOrEqual(26);
      expect(e.raison.length).toBeLessThanOrEqual(90);
      expect(e.raison.endsWith('.')).toBe(true);
    }
    expect(echec('brume').raison).toContain('trébuchements');
    expect(echec('chute').raison).toContain('sautant');
    expect(echec(null)).toBe(ECHECS.choc);
  });
});

describe('rapport de course', () => {
  it('garde le record précédent pour dire de combien il est battu', () => {
    const p = newProfile();
    p.meilleurScore = 400;
    const s = emptyStats();
    s.score = 950;
    const rep = applyRunResult(p, s);
    expect(rep.recordPrecedent).toBe(400);
    expect(rep.nouveauRecord).toBe(true);
  });
});
