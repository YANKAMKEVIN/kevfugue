import { PHYS } from './config';
import { NAVETTE_LEAD, NAVETTE_SPEED, type Obstacle } from './obstacles';
import { applyAction, clonePlayer, stepPlayer, type Action, type Env, type PlayerEvent } from './player';
import { DT, type Run } from './run';

/**
 * Robot coureur : à chaque décision, il simule quelques plans courts sur une copie du coureur
 * (même physique que le jeu) et garde celui qui survit le plus longtemps.
 * Sert aux tests de franchissabilité, au parcours automatisé et à la démo de l'écran titre.
 */
const ACTIONS: readonly Action[] = ['gauche', 'droite', 'saut', 'glisse'];
const HORIZON = 2.5;
const DECISION_FRAMES = 5;

interface Plan {
  first: Action | null;
  second: Action | null;
  delay: number;
}

const PLANS: Plan[] = (() => {
  const out: Plan[] = [{ first: null, second: null, delay: 0 }];
  for (const a of ACTIONS) out.push({ first: a, second: null, delay: 0 });
  for (const a of ACTIONS) for (const b of ACTIONS) for (const d of [0.12, 0.3, 0.55]) out.push({ first: a, second: b, delay: d });
  for (const b of ACTIONS) for (const d of [0.2, 0.45]) out.push({ first: null, second: b, delay: d });
  return out;
})();

export class Bot {
  private frame = 0;
  /** Action différée prévue par le plan retenu. */
  decisions = 0;
  greedy: boolean;

  constructor(greedy = true) {
    this.greedy = greedy;
  }

  /** Appelé avant chaque pas de la course ; pousse au plus une entrée. */
  tick(run: Run): void {
    if (run.over) return;
    if (run.elan >= 1 && run.fugueT <= 0) {
      run.input('fugue');
      return;
    }
    if (this.frame++ % DECISION_FRAMES !== 0) return;
    this.decisions++;
    if (run.player.flying) {
      // En vol : on suit la rivière de plumes.
      const p = run.player;
      const c = run.pickups.find((k) => !k.taken && k.z > p.z + 4 && k.z < p.z + 20);
      if (c) {
        const lane = Math.round(c.x / PHYS.laneWidth) + 1;
        if (lane < p.lane) run.input('gauche');
        else if (lane > p.lane) run.input('droite');
      }
      return;
    }
    const a = this.decide(run);
    if (a) run.input(a);
  }

  decide(run: Run): Action | null {
    const p = run.player;
    const local: Obstacle[] = run.obstacles
      .filter((o) => o.z + o.len > p.z - 6 && o.z - NAVETTE_SPEED * HORIZON < p.z + run.speed * HORIZON + 8)
      .map((o) => (o.meet !== undefined ? anticipate(o, p.z, run.speed) : o));
    const env: Env = { obstacles: local, tOff: 0, ghost: false };
    let best: Plan = PLANS[0] as Plan;
    let bestScore = this.evaluate(run, best, env);
    // Voie libre : on ne cherche mieux (plumes) qu'une décision sur trois.
    const plein = Math.round(HORIZON / DT) * 10;
    if (bestScore >= plein - 1 && (!this.greedy || this.decisions % 3 !== 0)) return null;
    for (const plan of PLANS) {
      if (plan === PLANS[0]) continue;
      const s = this.evaluate(run, plan, env);
      if (s > bestScore) {
        bestScore = s;
        best = plan;
      }
    }
    return best.first;
  }

  private evaluate(run: Run, plan: Plan, env: Env): number {
    const q = clonePlayer(run.player);
    const ev: PlayerEvent[] = [];
    const steps = Math.round(HORIZON / DT);
    const secondAt = Math.round(plan.delay / DT);
    env.tOff = 0;
    let cost = 0;
    if (plan.first) {
      if (!applyAction(q, plan.first, env, ev)) return -1e9;
      cost += 0.05;
    }
    let survived = steps;
    let plumes = 0;
    for (let i = 0; i < steps; i++) {
      env.tOff = i * DT;
      if (plan.second && i === secondAt) {
        if (!applyAction(q, plan.second, env, ev)) return -1e9;
        cost += 0.06;
      }
      stepPlayer(q, DT, run.speedIn(i * DT), env, ev);
      if (ev.some((e) => e.type === 'choc' || e.type === 'trebuche' || e.type === 'chute')) {
        survived = i;
        break;
      }
      ev.length = 0;
      if (this.greedy && i % 6 === 0) plumes += countPlumesNear(run, q.x, q.y, q.z);
    }
    if (ev.some((e) => e.type === 'refus')) cost += 0.3;
    // Rester au centre laisse plus d'options.
    const centre = q.lane === 1 ? 0.04 : 0;
    return survived * 10 + plumes * 0.4 + centre - cost * 10;
  }
}

function countPlumesNear(run: Run, x: number, y: number, z: number): number {
  let n = 0;
  for (const c of run.pickups) {
    if (c.taken) continue;
    if (c.z > z + 1) break;
    if (c.z < z - 1) continue;
    if (Math.abs(c.x - x) < PHYS.laneWidth * 0.45 && Math.abs(c.y - (y + 0.9)) < 1.4) n += c.kind === 'plume' ? 1 : 3;
  }
  return n;
}

/** Joue une course entière avec le robot ; renvoie la course (finie ou arrêtée à maxDistance). */
export function autoplay(run: Run, maxDistance: number, bot = new Bot(), maxSeconds = 2000): Run {
  while (!run.over && run.player.z < maxDistance && run.t < maxSeconds) {
    bot.tick(run);
    run.step();
    run.events.length = 0;
  }
  return run;
}

/**
 * Navette encore immobile : le robot prévoit son départ (comme un joueur qui l'a déjà vue filer).
 * On la remplace par une navette « virtuelle » déjà lancée, au même point de rencontre.
 */
function anticipate(o: Obstacle, pz: number, speed: number): Obstacle {
  const meet = o.meet as number;
  const t = Math.max(0, (meet - pz) / speed);
  if (t > NAVETTE_LEAD + HORIZON) return o;
  return { ...o, meet: undefined, z: meet + NAVETTE_SPEED * t, vz: -NAVETTE_SPEED };
}
