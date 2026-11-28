import { characterById, type Perks } from './characters';
import { PHYS, POWER_KINDS, powerDuration, RULES, speedAt, type PowerKind } from './config';
import { isWall, NAVETTE_LEAD, NAVETTE_SPEED, SPECS, type Obstacle } from './obstacles';
import { mirror, PATTERNS, tierWeights, type Pattern } from './patterns';
import { applyAction, newPlayer, stepPlayer, type Action, type Env, type PlayerEvent, type PlayerState } from './player';
import { Rng } from './rng';

export type Modifier = 'vent' | 'plumesOr' | 'brumeTenace' | 'sansBonus' | 'nuit';

export interface RunConfig {
  seed: number;
  perks: Perks;
  upgrades: Record<PowerKind, number>;
  /** Multiplicateur de score (rang de missions). */
  multiplier: number;
  modifiers: readonly Modifier[];
  /** Tests : motifs imposés (joués en boucle) et distance de départ. */
  patterns?: readonly Pattern[];
  startZ?: number;
}

export interface Pickup {
  id: number;
  kind: 'plume' | PowerKind;
  x: number;
  y: number;
  z: number;
  taken: boolean;
  /** Attirée par l'aimant. */
  pulled: boolean;
}

export interface RunStats {
  distance: number;
  plumes: number;
  score: number;
  sauts: number;
  glissades: number;
  couloirs: number;
  esquives: number;
  trebuchements: number;
  fugues: number;
  bonus: Record<PowerKind, number>;
  /** Plus grande distance sans changer de couloir. */
  ligneDroite: number;
  /** Distance parcourue sur les toits des caisses. */
  hauteurs: number;
  quartiers: number;
  temps: number;
}

export type EndCause = 'choc' | 'brume' | 'chute';

export type RunEvent =
  | PlayerEvent
  | { type: 'plume'; n: number }
  | { type: 'bonus'; kind: PowerKind }
  | { type: 'finBonus'; kind: PowerKind }
  | { type: 'parapluie' }
  | { type: 'esquive'; style: 'saut' | 'glisse' | 'frole' }
  | { type: 'elanPlein' }
  | { type: 'fugue' }
  | { type: 'brise'; obstacle: Obstacle }
  | { type: 'brumeAlerte' }
  | { type: 'quartier'; index: number }
  | { type: 'fin'; cause: EndCause }
  | { type: 'relance' };

export type Input = Action | 'fugue';

export const DT = 1 / 60;
const VIEW_AHEAD = 170;
const START_CLEAR = 45;

export function emptyStats(): RunStats {
  return {
    distance: 0, plumes: 0, score: 0, sauts: 0, glissades: 0, couloirs: 0, esquives: 0, trebuchements: 0, fugues: 0,
    bonus: { aimant: 0, parapluie: 0, cerfvolant: 0, double: 0 }, ligneDroite: 0, hauteurs: 0, quartiers: 1, temps: 0,
  };
}

export function defaultConfig(seed = 1): RunConfig {
  return { seed, perks: characterById('lou').perks, upgrades: { aimant: 0, parapluie: 0, cerfvolant: 0, double: 0 }, multiplier: 1, modifiers: [] };
}

export class Run {
  readonly cfg: RunConfig;
  readonly rng: Rng;
  readonly player: PlayerState = newPlayer();
  obstacles: Obstacle[] = [];
  pickups: Pickup[] = [];
  readonly stats: RunStats = emptyStats();
  readonly powers: Record<PowerKind, number> = { aimant: 0, parapluie: 0, cerfvolant: 0, double: 0 };
  /** Jauge d'élan, de 0 à 1. */
  elan = 0;
  fugueT = 0;
  graceT = 0;
  t = 0;
  speed: number = PHYS.speedMin;
  over = false;
  cause: EndCause | null = null;
  revives = 0;
  /** Dernier trébuchement (la Brume se rapproche). */
  lastStumble = -Infinity;
  events: RunEvent[] = [];
  /** Motif en cours de pose (débogage, tests). */
  lastPattern = '';

  private nextId = 1;
  private spawnZ = START_CLEAR;
  private queue: Input[] = [];
  private plumeFrac = 0;
  private sinceBonus = 0;
  private quiet: Array<[number, number]> = [];
  private ligneStart = 0;
  private lastPatternId = '';
  private kiteLanding = -1;

  constructor(cfg: RunConfig) {
    this.cfg = cfg;
    this.rng = new Rng(cfg.seed);
    if (cfg.startZ) {
      this.player.z = cfg.startZ;
      this.spawnZ = cfg.startZ + START_CLEAR;
      this.ligneStart = cfg.startZ;
    }
    if (cfg.perks.parapluieDepart) this.powers.parapluie = powerDuration('parapluie', cfg.upgrades.parapluie);
    this.fillAhead();
  }

  input(a: Input): void {
    if (this.queue.length < 3) this.queue.push(a);
  }

  get brumeProche(): number {
    const dt = this.t - this.lastStumble;
    return dt < this.brumeMemory ? 1 - dt / this.brumeMemory : 0;
  }

  get brumeMemory(): number {
    return RULES.brumeMemory * (this.cfg.modifiers.includes('brumeTenace') ? 1.5 : 1);
  }

  get biome(): number {
    return Math.floor(this.player.z / RULES.biomeLength) % 4;
  }

  get env(): Env {
    return { obstacles: this.obstacles, tOff: 0, ghost: this.ghost };
  }

  get ghost(): boolean {
    return this.fugueT > 0 || this.graceT > 0;
  }

  /** Avance la course d'un pas fixe. */
  step(): void {
    if (this.over) return;
    const dt = DT;
    const p = this.player;
    const env = this.env;
    const pe: PlayerEvent[] = [];

    while (this.queue.length) {
      const a = this.queue.shift() as Input;
      if (a === 'fugue') this.tryFugue();
      else if (applyAction(p, a, env, pe)) {
        if (a === 'saut') this.stats.sauts++;
        else if (a === 'glisse') this.stats.glissades++;
        else {
          this.stats.couloirs++;
          this.ligneStart = p.z;
        }
      }
    }

    this.speed = this.speedIn(0);
    const z0 = p.z;
    stepPlayer(p, dt, this.speed, env, pe);
    this.t += dt;
    this.stats.temps = this.t;

    for (const o of this.obstacles) {
      if (o.meet !== undefined && p.z >= o.meet - this.speed * NAVETTE_LEAD) {
        // La nacelle se décroche : elle rejoint le coureur au point prévu.
        o.vz = -NAVETTE_SPEED * (o.meet - p.z) / (this.speed * NAVETTE_LEAD);
        o.meet = undefined;
      }
      if (o.vz !== 0) o.z += o.vz * dt;
    }

    // Fugue : on brise tout ce qu'on traverse.
    if (this.fugueT > 0) this.smash();

    for (const e of pe) this.onPlayerEvent(e);
    if (this.over) return;

    this.tickPowers(dt);
    this.collect();
    this.checkPassed();

    const dz = p.z - z0;
    this.stats.distance = p.z;
    if (p.grounded && p.y > 1) this.stats.hauteurs += dz;
    this.stats.ligneDroite = Math.max(this.stats.ligneDroite, p.z - this.ligneStart);
    this.stats.score += dz * this.cfg.multiplier * this.cfg.perks.score * RULES.scorePerMeter;
    const q = Math.floor(p.z / RULES.biomeLength) + 1;
    if (q > this.stats.quartiers) {
      this.stats.quartiers = q;
      this.events.push({ type: 'quartier', index: (q - 1) % 4 });
    }

    if (this.graceT > 0) this.graceT = Math.max(0, this.graceT - dt);
    if (this.fugueT > 0) {
      this.fugueT -= dt;
      if (this.fugueT <= 0) {
        this.fugueT = 0;
        this.graceT = Math.max(this.graceT, 0.8);
      }
    }

    this.prune();
    this.fillAhead();
  }

  /** Vitesse prévue dans `ahead` secondes (la Fugue retombe en douceur). */
  speedIn(ahead: number): number {
    const p = this.player;
    const base = speedAt(p.z + ahead * this.speed) * (this.cfg.modifiers.includes('vent') ? 1.12 : 1);
    const f = this.fugueT - ahead;
    return f > 0 ? base * (1 + (RULES.fugueSpeedBoost - 1) * Math.min(1, f / 0.6)) : base;
  }

  private tryFugue(): void {
    if (this.elan < 1 || this.fugueT > 0) return;
    this.elan = 0;
    this.fugueT = RULES.fugueDuration;
    this.stats.fugues++;
    this.events.push({ type: 'fugue' });
  }

  private smash(): void {
    const p = this.player;
    for (const o of this.obstacles) {
      if (o.broken || o.kind === 'trou' || o.kind === 'rampe' || o.kind === 'caisses') continue;
      if (o.z < p.z + 1.2 && o.z + o.len > p.z - 0.4 && Math.abs((o.lane - 1) * PHYS.laneWidth - p.x) < 1.4 && p.y < o.height && p.y + 1.7 > o.bottom) {
        o.broken = true;
        this.events.push({ type: 'brise', obstacle: o });
      }
    }
  }

  private onPlayerEvent(e: PlayerEvent): void {
    this.events.push(e);
    switch (e.type) {
      case 'choc': {
        if (this.ghost) return;
        if (this.powers.parapluie > 0) {
          this.powers.parapluie = 0;
          e.obstacle.broken = true;
          this.graceT = 1;
          this.events.push({ type: 'parapluie' }, { type: 'finBonus', kind: 'parapluie' });
          return;
        }
        this.end('choc');
        return;
      }
      case 'trebuche': {
        this.stats.trebuchements++;
        if (this.t - this.lastStumble < this.brumeMemory) {
          this.end('brume');
          return;
        }
        this.lastStumble = this.t;
        this.events.push({ type: 'brumeAlerte' });
        return;
      }
      case 'chute':
        this.end('chute');
        return;
      default:
        return;
    }
  }

  private end(cause: EndCause): void {
    this.over = true;
    this.cause = cause;
    this.stats.score = Math.floor(this.stats.score);
    this.events.push({ type: 'fin', cause });
  }

  /** Coût de la prochaine relance (en sceaux). */
  get reviveCost(): number {
    return RULES.reviveBaseCost * 2 ** this.revives;
  }

  /** Relance après une fin de course : on dégage la voie et on repart. */
  revive(): void {
    if (!this.over) return;
    const p = this.player;
    this.revives++;
    this.over = false;
    this.cause = null;
    this.lastStumble = -Infinity;
    // Après une chute, on repart au-delà du trou.
    const zFree = p.z;
    let reprise = zFree;
    for (const o of this.obstacles) if (o.kind === 'trou' && o.z <= zFree + 2 && o.z + o.len >= zFree - 2) reprise = Math.max(reprise, o.z + o.len + 1);
    p.z = reprise;
    p.y = 0;
    p.vy = 0;
    p.grounded = true;
    p.slideT = 0;
    p.diving = false;
    p.x = (p.lane - 1) * PHYS.laneWidth;
    this.obstacles = this.obstacles.filter((o) => o.z + o.len < p.z - 3 || o.z > p.z + 30);
    this.graceT = RULES.graceAfterRevive;
    this.events.push({ type: 'relance' });
  }

  private tickPowers(dt: number): void {
    for (const k of POWER_KINDS) {
      if (this.powers[k] <= 0) continue;
      this.powers[k] -= dt;
      if (this.powers[k] <= 0) {
        this.powers[k] = 0;
        this.events.push({ type: 'finBonus', kind: k });
        if (k === 'cerfvolant') {
          this.player.flying = false;
          this.graceT = Math.max(this.graceT, 1.4);
        }
      }
    }
  }

  private collect(): void {
    const p = this.player;
    const cy = p.y + 0.9;
    const magnet = this.powers.aimant > 0;
    for (const c of this.pickups) {
      if (c.taken) continue;
      const dz = c.z - p.z;
      if (dz > 30) break;
      if (magnet && c.kind === 'plume' && dz < 16 && dz > -2) c.pulled = true;
      if (c.pulled) {
        const k = Math.min(1, DT * 9);
        c.x += (p.x - c.x) * k;
        c.y += (cy - c.y) * k;
        c.z += (p.z + 0.2 - c.z) * k;
      }
      if (Math.abs(c.z - p.z) < 0.95 && Math.abs(c.x - p.x) < 1.0 && Math.abs(c.y - cy) < 1.4) {
        c.taken = true;
        if (c.kind === 'plume') this.gainPlume();
        else this.activate(c.kind);
      }
    }
  }

  private gainPlume(): void {
    let gain = this.cfg.perks.plumes * (this.powers.double > 0 ? 2 : 1) * (this.cfg.modifiers.includes('plumesOr') ? 2 : 1);
    gain += this.plumeFrac;
    const n = Math.floor(gain);
    this.plumeFrac = gain - n;
    this.stats.plumes += n;
    this.stats.score += n * RULES.scorePerPlume * this.cfg.multiplier * this.cfg.perks.score * 0.5;
    this.addElan(RULES.elanPerPlume * this.cfg.perks.elan);
    if (n > 0) this.events.push({ type: 'plume', n });
  }

  private addElan(v: number): void {
    if (this.fugueT > 0) return;
    const avant = this.elan;
    this.elan = Math.min(1, this.elan + v);
    if (avant < 1 && this.elan >= 1) this.events.push({ type: 'elanPlein' });
  }

  activate(kind: PowerKind): void {
    const bonus = kind === 'aimant' ? this.cfg.perks.aimant : kind === 'cerfvolant' ? this.cfg.perks.cerfvolant : 1;
    const d = powerDuration(kind, this.cfg.upgrades[kind], bonus);
    this.powers[kind] = d;
    this.stats.bonus[kind]++;
    this.events.push({ type: 'bonus', kind });
    if (kind === 'cerfvolant') {
      const p = this.player;
      p.flying = true;
      p.slideT = 0;
      p.diving = false;
      const fin = p.z + d * this.speed * 1.05;
      this.kiteLanding = fin;
      this.quiet.push([fin - 25, fin + 45]);
      this.obstacles = this.obstacles.filter((o) => o.z + o.len < fin - 25 || o.z > fin + 45);
      // Une rivière de plumes dans le ciel.
      for (let z = p.z + 12; z < fin - 8; z += 3.2) {
        const lane = Math.round(1 + Math.sin(z / 18));
        this.addPickup('plume', lane, PHYS.kiteHeight + 0.9, z);
      }
      this.pickups.sort((a, b) => a.z - b.z);
    }
  }

  private checkPassed(): void {
    const p = this.player;
    for (const o of this.obstacles) {
      if (o.passed) continue;
      if (o.z + o.len > p.z - PHYS.halfDepth) continue;
      o.passed = true;
      if (o.broken || p.flying || this.fugueT > 0) continue;
      let style: 'saut' | 'glisse' | 'frole' | null = null;
      if (o.kind === 'trou') style = 'saut';
      else if (o.lane === p.lane && o.kind === 'muret') style = 'saut';
      else if (o.lane === p.lane && o.kind === 'banniere') style = 'glisse';
      else if (isWall(o.kind) && Math.abs(o.lane - p.lane) === 1 && p.laneT < 0.75) style = 'frole';
      if (style) {
        this.stats.esquives++;
        this.addElan(RULES.nearMissElan * this.cfg.perks.elan);
        this.events.push({ type: 'esquive', style });
      }
    }
  }

  private prune(): void {
    const zMin = this.player.z - 12;
    if (this.obstacles.length && (this.obstacles[0] as Obstacle).z + 30 < zMin) {
      this.obstacles = this.obstacles.filter((o) => o.z + o.len > zMin);
    }
    if (this.pickups.length > 80) this.pickups = this.pickups.filter((c) => !c.taken && c.z > zMin);
    this.quiet = this.quiet.filter(([, b]) => b > zMin);
  }

  private addObstacle(kind: Obstacle['kind'], lane: number, z: number, len?: number): Obstacle {
    const s = SPECS[kind];
    const o: Obstacle = {
      id: this.nextId++, kind, lane, z, len: len ?? s.len, bottom: s.bottom, height: s.height, slope: !!s.slope,
      vz: s.vz ?? 0, broken: false, passed: false, look: this.rng.int(0, 3),
    };
    this.obstacles.push(o);
    return o;
  }

  private addPickup(kind: Pickup['kind'], lane: number, y: number, z: number): void {
    this.pickups.push({ id: this.nextId++, kind, x: (lane - 1) * PHYS.laneWidth, y, z, taken: false, pulled: false });
  }

  private forcedIndex = 0;

  private choosePattern(): Pattern {
    if (this.cfg.patterns?.length) return this.cfg.patterns[this.forcedIndex++ % this.cfg.patterns.length] as Pattern;
    const w = tierWeights(this.spawnZ);
    for (let essai = 0; essai < 8; essai++) {
      const tier = this.rng.weighted(w);
      const pool = PATTERNS.filter((p) => p.tier === tier);
      if (!pool.length) continue;
      const p = this.rng.pick(pool);
      if (p.id === this.lastPatternId && essai < 7) continue;
      this.lastPatternId = p.id;
      return this.rng.chance(0.5) ? mirror(p) : p;
    }
    return PATTERNS[0] as Pattern;
  }

  private inQuiet(z0: number, z1: number): boolean {
    return this.quiet.some(([a, b]) => z1 > a && z0 < b);
  }

  /** Pose des motifs jusqu'à l'horizon. */
  private fillAhead(): void {
    while (this.spawnZ < this.player.z + VIEW_AHEAD) {
      const v = speedAt(this.spawnZ) * (this.cfg.modifiers.includes('vent') ? 1.12 : 1);
      const pat = this.choosePattern();
      const longueur = pat.duree * v + 30;
      if (this.inQuiet(this.spawnZ, this.spawnZ + longueur) || (this.kiteLanding > 0 && this.spawnZ < this.kiteLanding + 45 && this.spawnZ > this.kiteLanding - 25)) {
        // Zone calme (atterrissage du cerf-volant) : quelques plumes seulement.
        for (let i = 0; i < 6; i++) this.addPickup('plume', 1, 0.9, this.spawnZ + i * 2.4);
        this.spawnZ += 22;
        continue;
      }
      this.placePattern(pat, v);
      const pause = Math.max(0.55, 1.0 - this.spawnZ / 6000);
      this.spawnZ += pat.duree * v + pause * v;
    }
  }

  private placePattern(pat: Pattern, v: number): void {
    const z0 = this.spawnZ;
    this.lastPattern = pat.id;
    for (const it of pat.items) {
      const z = z0 + it.t * v;
      if (it.kind === 'trou') {
        this.addObstacle('trou', -1, z, it.len);
        continue;
      }
      const lanes = it.lane === 'tous' ? [0, 1, 2] : [it.lane];
      for (const l of lanes) {
        if (it.kind === 'navette') {
          // Elle attend plus loin et part au dernier moment vers le coureur.
          const o = this.addObstacle('navette', l, z + NAVETTE_SPEED * NAVETTE_LEAD, it.len);
          o.meet = z;
        } else if (it.kind === 'rampe') {
          // Une rampe mène toujours à une rangée de caisses.
          const r = this.addObstacle('rampe', l, z);
          this.addObstacle('caisses', l, z + r.len, it.len);
        } else this.addObstacle(it.kind, l, z, it.len);
      }
    }
    for (const pl of pat.plumes) {
      const base = pl.y ?? 0;
      for (let i = 0; i < pl.n; i++) {
        const t = pl.t + i * 0.11;
        let y = base + 0.9;
        if (pl.trail === 'arc') {
          const mid = (pl.n - 1) / 2;
          const u = mid > 0 ? (i - mid) / (mid + 0.6) : 0;
          y = 0.9 + 2.0 * (1 - u * u);
        }
        this.addPickup('plume', pl.lane, y, z0 + t * v);
      }
    }
    this.pickups.sort((a, b) => a.z - b.z);
    this.sinceBonus += pat.duree * v;
    if (!this.cfg.modifiers.includes('sansBonus') && this.sinceBonus > 380 && pat.bonus !== undefined) {
      this.sinceBonus = 0;
      const kinds: PowerKind[] = ['aimant', 'parapluie', 'cerfvolant', 'double'];
      const kind = kinds[this.rng.weighted([3, 2, 1.6, 2.2])] as PowerKind;
      this.addPickup(kind, pat.bonus, 1.1, z0 + 0.15 * v);
      this.pickups.sort((a, b) => a.z - b.z);
    }
  }
}
