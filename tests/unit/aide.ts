import type { Obstacle, ObstacleKind } from '../../src/core/obstacles';
import { SPECS } from '../../src/core/obstacles';
import type { Env } from '../../src/core/player';

let id = 1;
export function obst(kind: ObstacleKind, lane: number, z: number, len?: number): Obstacle {
  const s = SPECS[kind];
  return { id: id++, kind, lane, z, len: len ?? s.len, bottom: s.bottom, height: s.height, slope: !!s.slope, vz: s.vz ?? 0, broken: false, passed: false, look: 0 };
}

export function env(obstacles: Obstacle[]): Env {
  return { obstacles, tOff: 0, ghost: false };
}
