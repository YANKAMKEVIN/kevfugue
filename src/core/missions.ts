import type { PowerKind } from './config';
import { hash, Rng } from './rng';
import type { RunStats } from './run';

/** Une mission se mesure sur une course (« course ») ou en cumul (« total »). */
export type MissionScope = 'course' | 'total';

export type StatKey =
  | 'distance' | 'plumes' | 'score' | 'sauts' | 'glissades' | 'esquives' | 'ligneDroite' | 'hauteurs' | 'quartiers' | 'fugues'
  | 'courses' | `bonus.${PowerKind}`;

export interface MissionTemplate {
  id: string;
  scope: MissionScope;
  stat: StatKey;
  base: number;
  /** Croissance de la cible par rang. */
  croissance: number;
  max?: number;
  texte: (n: number) => string;
}

const pl = (n: number, un: string, plusieurs: string): string => `${n.toLocaleString('fr-FR')} ${n > 1 ? plusieurs : un}`;

export const TEMPLATES: readonly MissionTemplate[] = [
  { id: 'distance', scope: 'course', stat: 'distance', base: 500, croissance: 0.3, texte: (n) => `Cours ${pl(n, 'mètre', 'mètres')} en une course` },
  { id: 'plumes', scope: 'course', stat: 'plumes', base: 100, croissance: 0.3, texte: (n) => `Ramasse ${pl(n, 'plume', 'plumes')} en une course` },
  { id: 'score', scope: 'course', stat: 'score', base: 2500, croissance: 0.45, texte: (n) => `Marque ${pl(n, 'point', 'points')} en une course` },
  { id: 'sauts', scope: 'course', stat: 'sauts', base: 18, croissance: 0.25, texte: (n) => `Saute ${n} fois en une course` },
  { id: 'glissades', scope: 'course', stat: 'glissades', base: 12, croissance: 0.25, texte: (n) => `Glisse ${n} fois en une course` },
  { id: 'esquives', scope: 'course', stat: 'esquives', base: 10, croissance: 0.3, texte: (n) => `Réussis ${pl(n, 'esquive', 'esquives')} en une course` },
  { id: 'ligne', scope: 'course', stat: 'ligneDroite', base: 160, croissance: 0.2, max: 900, texte: (n) => `Cours ${n} m sans changer de couloir` },
  { id: 'hauteurs', scope: 'course', stat: 'hauteurs', base: 50, croissance: 0.3, texte: (n) => `Cours ${n} m sur les caisses en une course` },
  { id: 'quartiers', scope: 'course', stat: 'quartiers', base: 2, croissance: 0.12, max: 8, texte: (n) => `Atteins le ${n}e quartier en une course` },
  { id: 'fugues', scope: 'course', stat: 'fugues', base: 1, croissance: 0.15, max: 5, texte: (n) => (n > 1 ? `Déclenche ${n} Fugues en une course` : 'Déclenche une Fugue') },
  { id: 'aimants', scope: 'total', stat: 'bonus.aimant', base: 3, croissance: 0.3, texte: (n) => `Attrape ${pl(n, 'aimant', 'aimants')}` },
  { id: 'cerfs', scope: 'total', stat: 'bonus.cerfvolant', base: 2, croissance: 0.3, texte: (n) => `Envole-toi ${n} fois en cerf-volant` },
  { id: 'parapluies', scope: 'total', stat: 'bonus.parapluie', base: 2, croissance: 0.3, texte: (n) => `Ouvre ${pl(n, 'parapluie', 'parapluies')}` },
  { id: 'doubles', scope: 'total', stat: 'bonus.double', base: 2, croissance: 0.3, texte: (n) => `Attrape ${n} bonus Plumes ×2` },
  { id: 'plumesTotal', scope: 'total', stat: 'plumes', base: 700, croissance: 0.4, texte: (n) => `Ramasse ${pl(n, 'plume', 'plumes')} au total` },
  { id: 'distanceTotal', scope: 'total', stat: 'distance', base: 3000, croissance: 0.4, texte: (n) => `Cours ${pl(n, 'mètre', 'mètres')} au total` },
  { id: 'courses', scope: 'total', stat: 'courses', base: 3, croissance: 0.2, max: 15, texte: (n) => `Termine ${n} courses` },
];

export interface MissionState {
  id: string;
  cible: number;
  /** Progrès cumulé (missions « total ») ou meilleur résultat (missions « course »). */
  progres: number;
  faite: boolean;
}

export const RANK_MAX = 30;

function arrondi(n: number): number {
  if (n < 20) return Math.round(n);
  if (n < 200) return Math.round(n / 5) * 5;
  if (n < 2000) return Math.round(n / 50) * 50;
  return Math.round(n / 500) * 500;
}

export function templateById(id: string): MissionTemplate | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

export function targetFor(t: MissionTemplate, rang: number): number {
  const v = arrondi(t.base * (1 + t.croissance * rang));
  return t.max ? Math.min(t.max, v) : v;
}

/** Les trois missions d'un rang : déterministes, toutes différentes. */
export function missionsForRank(rang: number): MissionState[] {
  const rng = new Rng(hash(`missions-${rang}`));
  const pool = [...TEMPLATES];
  const out: MissionState[] = [];
  while (out.length < 3 && pool.length) {
    const i = rng.int(0, pool.length - 1);
    const t = pool.splice(i, 1)[0] as MissionTemplate;
    // Pas deux missions sur la même statistique.
    if (out.some((m) => templateById(m.id)?.stat === t.stat)) continue;
    out.push({ id: t.id, cible: targetFor(t, rang), progres: 0, faite: false });
  }
  return out;
}

export function statValue(s: RunStats, key: StatKey): number {
  if (key === 'courses') return 1;
  if (key.startsWith('bonus.')) return s.bonus[key.slice(6) as PowerKind];
  return s[key as Exclude<StatKey, 'courses' | `bonus.${PowerKind}`>];
}

export function missionText(m: MissionState): string {
  return templateById(m.id)?.texte(m.cible) ?? m.id;
}

/** Valeur affichée pendant une course (missions « course » : en direct ; « total » : cumul + course). */
export function liveProgress(m: MissionState, s: RunStats, enCours = true): number {
  const t = templateById(m.id);
  if (!t) return 0;
  const v = t.stat === 'courses' && enCours ? 0 : statValue(s, t.stat);
  return t.scope === 'course' ? Math.max(m.progres, v) : m.progres + v;
}

/** Missions accomplies pendant la course (pour une annonce immédiate). */
export function completedDuring(ms: readonly MissionState[], s: RunStats): string[] {
  return ms.filter((m) => !m.faite && liveProgress(m, s) >= m.cible).map((m) => m.id);
}

/** Intègre une course terminée. Renvoie les identifiants des missions nouvellement accomplies. */
export function applyRun(ms: MissionState[], s: RunStats): string[] {
  const faites: string[] = [];
  for (const m of ms) {
    if (m.faite) continue;
    const t = templateById(m.id);
    if (!t) continue;
    const v = statValue(s, t.stat);
    m.progres = t.scope === 'course' ? Math.max(m.progres, v) : m.progres + v;
    if (m.progres >= m.cible) {
      m.progres = m.cible;
      m.faite = true;
      faites.push(m.id);
    }
  }
  return faites;
}
