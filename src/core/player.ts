import { laneX, PHYS } from './config';
import { coversX, isWall, overlapsZ, topAt, type Obstacle } from './obstacles';

export type Action = 'gauche' | 'droite' | 'saut' | 'glisse';

export interface PlayerState {
  lane: number;
  /** Couloir quitté lors du dernier changement (pour rebondir en cas de choc latéral). */
  prevLane: number;
  x: number;
  y: number;
  vy: number;
  z: number;
  grounded: boolean;
  /** Temps de glissade restant. */
  slideT: number;
  /** Glissade demandée en l'air : on plonge et on glisse à l'atterrissage. */
  diving: boolean;
  /** Temps depuis le dernier contact au sol (saut tolérant). */
  airT: number;
  /** Temps depuis le dernier changement de couloir. */
  laneT: number;
  /** Vol du cerf-volant. */
  flying: boolean;
}

export type PlayerEvent =
  | { type: 'saut' }
  | { type: 'glisse' }
  | { type: 'couloir'; lane: number }
  | { type: 'atterrit'; hauteur: number }
  | { type: 'choc'; obstacle: Obstacle }
  | { type: 'trebuche'; obstacle: Obstacle }
  | { type: 'chute' }
  | { type: 'refus' };

export function newPlayer(): PlayerState {
  return { lane: 1, prevLane: 1, x: 0, y: 0, vy: 0, z: 0, grounded: true, slideT: 0, diving: false, airT: 0, laneT: 9, flying: false };
}

export function clonePlayer(p: PlayerState): PlayerState {
  return { ...p };
}

export function bodyHeight(p: PlayerState): number {
  return p.slideT > 0 || p.diving ? PHYS.slideHeight : PHYS.bodyHeight;
}

/** Monde vu par le coureur : obstacles proches, avec un décalage temporel pour les objets mobiles. */
export interface Env {
  obstacles: readonly Obstacle[];
  /** Temps écoulé depuis l'état des obstacles (simulation anticipée du robot). */
  tOff: number;
  /** Obstacles traversés sans collision (Fugue). */
  ghost: boolean;
}

function dzOf(o: Obstacle, tOff: number): number {
  return o.vz * tOff;
}

/** Plus haute surface sur laquelle le coureur peut poser les pieds. */
export function supportHeight(p: PlayerState, env: Env, yRef = p.y): number {
  const zMin = p.z - PHYS.halfDepth;
  const zMax = p.z + PHYS.halfDepth;
  let ground = 0;
  let inGap = false;
  let best = -Infinity;
  for (const o of env.obstacles) {
    if (o.broken && o.kind !== 'trou') continue;
    const dz = dzOf(o, env.tOff);
    if (!overlapsZ(o, zMin, zMax, dz)) continue;
    if (o.kind === 'trou') {
      if (env.ghost) continue;
      // Le vide ne compte que si tout le corps est au-dessus.
      if (p.z - PHYS.halfDepth * 0.2 > o.z + dz && p.z + PHYS.halfDepth * 0.2 < o.z + dz + o.len) inGap = true;
      continue;
    }
    if (o.kind === 'banniere') continue;
    if (!coversX(o, p.x, 0)) continue;
    const top = o.slope ? topAt(o, zMax - dz) : o.height;
    if (top <= yRef + PHYS.stepUp + 1e-6 && top > best) best = top;
  }
  if (!inGap) best = Math.max(best, ground);
  return best;
}

/** Espace libre au-dessus du coureur (bannière, nacelle...). */
export function headroom(p: PlayerState, env: Env): number {
  let room = Infinity;
  for (const o of env.obstacles) {
    if (o.broken || o.kind === 'trou') continue;
    const dz = dzOf(o, env.tOff);
    if (!overlapsZ(o, p.z - PHYS.halfDepth, p.z + PHYS.halfDepth + 0.6, dz)) continue;
    if (!coversX(o, p.x, PHYS.halfWidth)) continue;
    if (o.bottom > p.y + 0.01) room = Math.min(room, o.bottom - p.y);
  }
  return room;
}

/** Applique une action du joueur. Renvoie false si elle est refusée. */
export function applyAction(p: PlayerState, a: Action, env: Env, events: PlayerEvent[]): boolean {
  switch (a) {
    case 'gauche':
    case 'droite': {
      const cible = p.lane + (a === 'gauche' ? -1 : 1);
      if (cible < 0 || cible > 2) {
        events.push({ type: 'refus' });
        return false;
      }
      p.prevLane = p.lane;
      p.lane = cible;
      p.laneT = 0;
      events.push({ type: 'couloir', lane: cible });
      return true;
    }
    case 'saut': {
      if (p.flying) return false;
      if (!(p.grounded || p.airT < 0.1) || p.vy > 0) return false;
      if (headroom(p, env) < PHYS.bodyHeight + 0.15) {
        events.push({ type: 'refus' });
        return false;
      }
      p.vy = PHYS.jumpVelocity;
      p.grounded = false;
      p.slideT = 0;
      p.diving = false;
      p.airT = 1;
      events.push({ type: 'saut' });
      return true;
    }
    case 'glisse': {
      if (p.flying) return false;
      if (p.grounded) {
        p.slideT = PHYS.slideDuration;
      } else {
        p.diving = true;
        p.vy = Math.min(p.vy, -6);
      }
      events.push({ type: 'glisse' });
      return true;
    }
  }
}

/**
 * Avance le coureur d'un pas de temps.
 * Les chocs frontaux renvoient « choc », les chocs latéraux « trebuche » (et le coureur rebondit).
 */
export function stepPlayer(p: PlayerState, dt: number, speed: number, env: Env, events: PlayerEvent[]): void {
  const prevZ = p.z;
  const prevX = p.x;
  const prevY = p.y;

  // Déplacement latéral.
  const cibleX = laneX(p.lane);
  const vx = PHYS.laneWidth / PHYS.laneChangeDuration;
  const ecart = cibleX - p.x;
  p.x = Math.abs(ecart) <= vx * dt ? cibleX : p.x + Math.sign(ecart) * vx * dt;
  p.laneT += dt;

  p.z += speed * dt;

  // Vertical.
  if (p.flying) {
    p.y += (PHYS.kiteHeight - p.y) * Math.min(1, dt * 4);
    p.vy = 0;
    p.grounded = false;
    p.slideT = 0;
    p.diving = false;
  } else {
    const g = p.diving ? PHYS.diveGravity : PHYS.gravity;
    p.vy -= g * dt;
    if (p.vy < -32) p.vy = -32;
    p.y += p.vy * dt;
    const support = supportHeight(p, env, Math.max(p.y, Math.min(prevY, p.y + 0.7)));
    const wasGrounded = p.grounded;
    if (p.y <= support && prevY < support - PHYS.stepUp - 0.05 && !p.grounded) {
      // Sous le niveau du toit (au fond d'un trou) : on continue de tomber.
    } else if (p.y <= support) {
      if (!wasGrounded) events.push({ type: 'atterrit', hauteur: support });
      p.y = support;
      p.vy = 0;
      p.grounded = true;
      p.airT = 0;
      if (p.diving) {
        p.diving = false;
        p.slideT = PHYS.slideDuration;
      }
    } else {
      // Petite marche descendante : on reste collé au sol.
      if (wasGrounded && p.vy <= 0 && p.y - support < PHYS.stepUp && support > -Infinity) {
        p.y = support;
        p.vy = 0;
      } else {
        p.grounded = false;
        p.airT += dt;
      }
    }
    if (p.slideT > 0) {
      p.slideT -= dt;
      // On reste baissé tant qu'il y a quelque chose au-dessus de la tête.
      if (p.slideT <= 0 && headroom(p, env) < PHYS.bodyHeight) p.slideT = 0.05;
    }
    if (p.y < -2.5) {
      events.push({ type: 'chute' });
      return;
    }
  }

  if (env.ghost || p.flying) return;

  // Collisions.
  const h = bodyHeight(p);
  const zMin = p.z - PHYS.halfDepth;
  const zMax = p.z + PHYS.halfDepth;
  for (const o of env.obstacles) {
    if (o.broken || o.kind === 'trou') continue;
    const dz = dzOf(o, env.tOff);
    if (!overlapsZ(o, zMin, zMax, dz)) continue;
    if (!coversX(o, p.x, PHYS.halfWidth)) continue;
    const top = o.slope ? topAt(o, zMax - dz) : o.height;
    // Pieds au-dessus du sommet : on est dessus.
    if (p.y >= top - PHYS.stepUp - 1e-6) continue;
    // Tête sous le bas de l'obstacle : on passe dessous.
    if (p.y + h <= o.bottom) continue;
    const dzPrev = o.vz * (env.tOff - dt);
    const etaitDevant = !overlapsZ(o, prevZ - PHYS.halfDepth, prevZ + PHYS.halfDepth, dzPrev);
    const etaitACote = !coversX(o, prevX, PHYS.halfWidth);
    if (etaitACote && !etaitDevant) {
      // Choc latéral : rebond vers le couloir d'origine.
      p.lane = p.prevLane;
      p.x = prevX;
      events.push({ type: 'trebuche', obstacle: o });
      return;
    }
    if (!isWall(o.kind) && prevY >= top - 0.6 && etaitDevant === false) {
      // Arrivée par le dessus malgré un pas trop grand : on se pose.
      p.y = top;
      p.vy = 0;
      p.grounded = true;
      continue;
    }
    events.push({ type: 'choc', obstacle: o });
    return;
  }
}
