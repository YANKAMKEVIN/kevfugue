import { CHARACTERS, type CharacterId } from './characters';
import { POWER_KINDS, UPGRADE_MAX, type PowerKind } from './config';
import { missionsForRank, RANK_MAX, templateById, type MissionState } from './missions';
import { newProfile, SAVE_VERSION, type Profile } from './profile';
import { hash } from './rng';

/** Stockage clé-valeur (localStorage dans le navigateur, mémoire dans les tests). */
export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export const KEY = 'kevfugue.sauvegarde';
export const KEY_BACKUP = 'kevfugue.sauvegarde.secours';

export type LoadSource = 'principale' | 'secours' | 'neuve' | 'reparee';

export interface LoadResult {
  profile: Profile;
  source: LoadSource;
  /** Version lue avant migration. */
  depuis: number | null;
}

type Raw = Record<string, unknown>;

export function memoryKV(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

export function encode(p: Profile): string {
  const data = JSON.stringify(p);
  return JSON.stringify({ v: SAVE_VERSION, sum: hash(data), data });
}

/** Décode une enveloppe ; lève une erreur si elle est abîmée. */
export function decode(texte: string): { version: number; data: Raw } {
  const env = JSON.parse(texte) as Raw;
  if (typeof env !== 'object' || env === null) throw new Error('enveloppe invalide');
  // Ancien format v1 : objet nu, sans enveloppe.
  if (!('data' in env)) return { version: typeof env.v === 'number' ? env.v : 1, data: env };
  if (typeof env.data !== 'string' || typeof env.sum !== 'number') throw new Error('enveloppe incomplète');
  if (hash(env.data) !== env.sum) throw new Error('somme de contrôle fausse');
  const data = JSON.parse(env.data) as Raw;
  if (typeof data !== 'object' || data === null) throw new Error('données invalides');
  return { version: typeof env.v === 'number' ? env.v : 1, data };
}

const num = (v: unknown, d: number, min = 0, max = Number.MAX_SAFE_INTEGER): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : d;
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const isChar = (v: unknown): v is CharacterId => typeof v === 'string' && CHARACTERS.some((c) => c.id === v);

/** v1 → v2 : « coins » devient « plumes », apparition des améliorations. */
function v1to2(d: Raw): Raw {
  return {
    plumes: d.coins ?? 0,
    meilleurScore: d.best ?? 0,
    owned: d.chars ?? ['lou'],
    selected: d.current ?? 'lou',
    upgrades: { aimant: 0, parapluie: 0, cerfvolant: 0, double: 0 },
    sceaux: 0,
  };
}

/** v2 → v3 : missions par rang, défi du jour, réglages. */
function v2to3(d: Raw): Raw {
  return { ...d, rang: 0, missions: missionsForRank(0), totaux: {}, defi: {}, reglages: {}, tutoriel: true, sceaux: num(d.sceaux, 0) + 1 };
}

/** v3 → v4 : drapeau du premier geste. Qui a déjà couru n'a plus besoin de la main fantôme. */
function v3to4(d: Raw): Raw {
  const t = (typeof d.totaux === 'object' && d.totaux) ? (d.totaux as Raw) : {};
  return { ...d, premierGeste: d.tutoriel === true || num(t.courses, 0) > 0 || num(d.meilleurScore, 0) > 0 };
}

export function migrate(version: number, data: Raw): Raw {
  let d = data;
  let v = version;
  if (v < 2) {
    d = v1to2(d);
    v = 2;
  }
  if (v < 3) {
    d = v2to3(d);
    v = 3;
  }
  if (v < 4) {
    d = v3to4(d);
    v = 4;
  }
  return d;
}

/** Remet d'aplomb chaque champ : une valeur absurde est remplacée par sa valeur par défaut. */
export function sanitize(d: Raw): Profile {
  const base = newProfile();
  const owned = Array.isArray(d.owned) ? [...new Set(d.owned.filter(isChar))] : [];
  if (!owned.includes('lou')) owned.unshift('lou');
  const selected = isChar(d.selected) && owned.includes(d.selected) ? d.selected : 'lou';
  const up = (typeof d.upgrades === 'object' && d.upgrades) ? (d.upgrades as Raw) : {};
  const upgrades = {} as Record<PowerKind, number>;
  for (const k of POWER_KINDS) upgrades[k] = num(up[k], 0, 0, UPGRADE_MAX);
  const rang = num(d.rang, 0, 0, RANK_MAX);
  let missions: MissionState[] = [];
  if (Array.isArray(d.missions)) {
    missions = d.missions
      .filter((m): m is Raw => typeof m === 'object' && m !== null && typeof (m as Raw).id === 'string' && !!templateById((m as Raw).id as string))
      .map((m) => ({ id: m.id as string, cible: num(m.cible, 1, 1), progres: num(m.progres, 0), faite: bool(m.faite, false) }));
  }
  if (missions.length !== 3) missions = missionsForRank(rang);
  const t = (typeof d.totaux === 'object' && d.totaux) ? (d.totaux as Raw) : {};
  const df = (typeof d.defi === 'object' && d.defi) ? (d.defi as Raw) : {};
  const r = (typeof d.reglages === 'object' && d.reglages) ? (d.reglages as Raw) : {};
  const qualite = r.qualite === 'haute' || r.qualite === 'basse' ? r.qualite : 'auto';
  return {
    version: SAVE_VERSION,
    plumes: num(d.plumes, 0),
    sceaux: num(d.sceaux, base.sceaux),
    meilleurScore: num(d.meilleurScore, 0),
    meilleureDistance: num(d.meilleureDistance, 0),
    owned,
    selected,
    upgrades,
    rang,
    missions,
    totaux: { courses: num(t.courses, 0), plumes: num(t.plumes, 0), distance: num(t.distance, 0), sauts: num(t.sauts, 0), esquives: num(t.esquives, 0) },
    defi: { date: typeof df.date === 'string' ? df.date : '', meilleur: num(df.meilleur, 0), reussi: bool(df.reussi, false) },
    reglages: { son: bool(r.son, true), musique: bool(r.musique, true), vibrations: bool(r.vibrations, true), qualite },
    tutoriel: bool(d.tutoriel, false),
    premierGeste: bool(d.premierGeste, false),
  };
}

function tryRead(kv: KV, key: string): { profile: Profile; version: number } | null {
  try {
    const t = kv.getItem(key);
    if (!t) return null;
    const { version, data } = decode(t);
    if (version > SAVE_VERSION) return null;
    return { profile: sanitize(migrate(version, data)), version };
  } catch {
    return null;
  }
}

export function load(kv: KV): LoadResult {
  let primaire: string | null = null;
  try {
    primaire = kv.getItem(KEY);
  } catch {
    primaire = null;
  }
  const a = tryRead(kv, KEY);
  if (a) return { profile: a.profile, source: a.version < SAVE_VERSION ? 'reparee' : 'principale', depuis: a.version };
  const b = tryRead(kv, KEY_BACKUP);
  if (b) return { profile: b.profile, source: 'secours', depuis: b.version };
  return { profile: newProfile(), source: primaire ? 'reparee' : 'neuve', depuis: null };
}

/** Écrit la sauvegarde ; l'ancienne version devient la copie de secours. */
export function save(kv: KV, p: Profile): boolean {
  try {
    const avant = kv.getItem(KEY);
    if (avant && tryRead(kv, KEY)) kv.setItem(KEY_BACKUP, avant);
    kv.setItem(KEY, encode(p));
    return true;
  } catch {
    return false;
  }
}

/** Code de transfert entre appareils. */
export function exportCode(p: Profile): string {
  const bytes = new TextEncoder().encode(encode(p));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return `KF${SAVE_VERSION}-${btoa(bin)}`;
}

export function importCode(code: string): Profile | null {
  try {
    const m = /^KF(\d+)-(.+)$/.exec(code.trim());
    if (!m) return null;
    const bin = atob(m[2] as string);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const { version, data } = decode(new TextDecoder().decode(bytes));
    if (version > SAVE_VERSION) return null;
    return sanitize(migrate(version, data));
  } catch {
    return null;
  }
}
