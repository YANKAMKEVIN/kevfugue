import { CHARACTERS, characterById, type CharacterId } from './characters';
import { UPGRADE_COSTS, UPGRADE_MAX, type PowerKind } from './config';
import type { Daily } from './daily';
import { applyRun, missionsForRank, RANK_MAX, type MissionState } from './missions';
import type { RunConfig, RunStats } from './run';

export const SAVE_VERSION = 4;

export interface Settings {
  son: boolean;
  musique: boolean;
  vibrations: boolean;
  qualite: 'auto' | 'haute' | 'basse';
}

export interface Profile {
  version: number;
  plumes: number;
  sceaux: number;
  meilleurScore: number;
  meilleureDistance: number;
  owned: CharacterId[];
  selected: CharacterId;
  upgrades: Record<PowerKind, number>;
  /** Rang de missions (0 au départ) ; multiplicateur = rang + 1. */
  rang: number;
  missions: MissionState[];
  totaux: { courses: number; plumes: number; distance: number; sauts: number; esquives: number };
  defi: { date: string; meilleur: number; reussi: boolean };
  reglages: Settings;
  tutoriel: boolean;
  /** Le tout premier geste a été fait : la main fantôme ne revient plus. */
  premierGeste: boolean;
}

export function newProfile(): Profile {
  return {
    version: SAVE_VERSION,
    plumes: 0,
    sceaux: 1,
    meilleurScore: 0,
    meilleureDistance: 0,
    owned: ['lou'],
    selected: 'lou',
    upgrades: { aimant: 0, parapluie: 0, cerfvolant: 0, double: 0 },
    rang: 0,
    missions: missionsForRank(0),
    totaux: { courses: 0, plumes: 0, distance: 0, sauts: 0, esquives: 0 },
    defi: { date: '', meilleur: 0, reussi: false },
    reglages: { son: true, musique: true, vibrations: true, qualite: 'auto' },
    tutoriel: false,
    premierGeste: false,
  };
}

export function multiplier(p: Profile): number {
  return p.rang + 1;
}

export function runConfigFor(p: Profile, seed: number, daily?: Daily): RunConfig {
  return {
    seed,
    perks: characterById(p.selected).perks,
    upgrades: { ...p.upgrades },
    multiplier: multiplier(p),
    modifiers: daily ? daily.modifiers : [],
  };
}

export type BuyResult = 'ok' | 'deja' | 'pauvre' | 'verrouille' | 'max';

export function isUnlocked(p: Profile, id: CharacterId): boolean {
  return p.owned.includes(id);
}

export function buyCharacter(p: Profile, id: CharacterId): BuyResult {
  const c = characterById(id);
  if (p.owned.includes(id)) return 'deja';
  if (c.rangRequis !== undefined) {
    if (p.rang < c.rangRequis) return 'verrouille';
    p.owned.push(id);
    return 'ok';
  }
  if (p.plumes < c.prix) return 'pauvre';
  p.plumes -= c.prix;
  p.owned.push(id);
  return 'ok';
}

export function selectCharacter(p: Profile, id: CharacterId): boolean {
  if (!p.owned.includes(id)) return false;
  p.selected = id;
  return true;
}

export function upgradeCost(p: Profile, k: PowerKind): number | null {
  const n = p.upgrades[k];
  return n >= UPGRADE_MAX ? null : (UPGRADE_COSTS[n] as number);
}

export function buyUpgrade(p: Profile, k: PowerKind): BuyResult {
  const cout = upgradeCost(p, k);
  if (cout === null) return 'max';
  if (p.plumes < cout) return 'pauvre';
  p.plumes -= cout;
  p.upgrades[k]++;
  return 'ok';
}

export interface RunReport {
  plumes: number;
  score: number;
  nouveauRecord: boolean;
  /** Meilleur score avant cette course. */
  recordPrecedent: number;
  missionsFaites: string[];
  rangAtteint: number | null;
  sceauxGagnes: number;
  defiReussi: boolean;
}

/** Intègre une course terminée au profil : plumes, records, missions, défi du jour. */
export function applyRunResult(p: Profile, s: RunStats, daily?: Daily): RunReport {
  const report: RunReport = { plumes: s.plumes, score: Math.floor(s.score), nouveauRecord: false, recordPrecedent: p.meilleurScore, missionsFaites: [], rangAtteint: null, sceauxGagnes: 0, defiReussi: false };
  p.plumes += s.plumes;
  p.totaux.courses++;
  p.totaux.plumes += s.plumes;
  p.totaux.distance += Math.floor(s.distance);
  p.totaux.sauts += s.sauts;
  p.totaux.esquives += s.esquives;
  p.meilleureDistance = Math.max(p.meilleureDistance, Math.floor(s.distance));
  if (report.score > p.meilleurScore) {
    p.meilleurScore = report.score;
    report.nouveauRecord = true;
  }
  report.missionsFaites = applyRun(p.missions, s);
  if (p.missions.every((m) => m.faite) && p.rang < RANK_MAX) {
    p.rang++;
    p.sceaux += 1;
    p.plumes += 150 * p.rang;
    report.sceauxGagnes += 1;
    report.rangAtteint = p.rang;
    p.missions = missionsForRank(p.rang);
    for (const c of CHARACTERS) if (c.rangRequis !== undefined && p.rang >= c.rangRequis && !p.owned.includes(c.id)) p.owned.push(c.id);
  }
  if (daily) {
    if (p.defi.date !== daily.date) p.defi = { date: daily.date, meilleur: 0, reussi: false };
    p.defi.meilleur = Math.max(p.defi.meilleur, report.score);
    if (!p.defi.reussi && report.score >= daily.objectif) {
      p.defi.reussi = true;
      p.sceaux += 2;
      report.sceauxGagnes += 2;
      report.defiReussi = true;
    }
  }
  return report;
}
