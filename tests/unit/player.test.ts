import { describe, expect, it } from 'vitest';
import { PHYS } from '../../src/core/config';
import { applyAction, newPlayer, stepPlayer, supportHeight, type Action, type PlayerEvent } from '../../src/core/player';
import { DT } from '../../src/core/run';
import { env, obst } from './aide';

function courir(obstacles = [] as ReturnType<typeof obst>[], actions: Record<number, Action> = {}, secondes = 3, speed = 12) {
  const p = newPlayer();
  const e = env(obstacles);
  const ev: PlayerEvent[] = [];
  for (let i = 0; i < secondes / DT; i++) {
    const a = actions[i];
    if (a) applyAction(p, a, e, ev);
    stepPlayer(p, DT, speed, e, ev);
    for (const o of obstacles) o.z += o.vz * DT;
    if (ev.some((x) => x.type === 'choc' || x.type === 'chute' || x.type === 'trebuche')) break;
  }
  return { p, ev, types: ev.map((x) => x.type) };
}

describe('physique du coureur', () => {
  it('avance à la vitesse donnée', () => {
    const { p } = courir([], {}, 1, 12);
    expect(p.z).toBeCloseTo(12, 0);
  });

  it('un saut monte à environ 2,2 m et retombe', () => {
    const p = newPlayer();
    const e = env([]);
    const ev: PlayerEvent[] = [];
    applyAction(p, 'saut', e, ev);
    let max = 0;
    for (let i = 0; i < 60; i++) {
      stepPlayer(p, DT, 12, e, ev);
      max = Math.max(max, p.y);
    }
    expect(max).toBeGreaterThan(2);
    expect(max).toBeLessThan(2.4);
    expect(p.grounded).toBe(true);
    expect(ev.map((x) => x.type)).toContain('atterrit');
  });

  it('on ne saute pas en plein vol', () => {
    const p = newPlayer();
    const e = env([]);
    const ev: PlayerEvent[] = [];
    expect(applyAction(p, 'saut', e, ev)).toBe(true);
    stepPlayer(p, DT, 12, e, ev);
    stepPlayer(p, DT, 12, e, ev);
    expect(applyAction(p, 'saut', e, ev)).toBe(false);
  });

  it('change de couloir en 0,15 s et refuse de sortir du toit', () => {
    const p = newPlayer();
    const e = env([]);
    const ev: PlayerEvent[] = [];
    applyAction(p, 'gauche', e, ev);
    for (let i = 0; i < 10; i++) stepPlayer(p, DT, 12, e, ev);
    expect(p.x).toBeCloseTo(-PHYS.laneWidth, 5);
    expect(applyAction(p, 'gauche', e, ev)).toBe(false);
  });

  it('percuter une cheminée de face est un choc', () => {
    expect(courir([obst('cheminee', 1, 10)]).types).toContain('choc');
  });

  it('contourner une cheminée est sans danger', () => {
    expect(courir([obst('cheminee', 1, 10)], { 5: 'gauche' }).types).not.toContain('choc');
  });

  it('sauter par-dessus un muret', () => {
    const r = courir([obst('muret', 1, 10)], { 40: 'saut' });
    expect(r.types).not.toContain('choc');
    expect(r.p.z).toBeGreaterThan(20);
  });

  it('un muret sans sauter est un choc', () => {
    expect(courir([obst('muret', 1, 10)]).types).toContain('choc');
  });

  it('glisser sous une bannière, mais pas la traverser debout ou en sautant', () => {
    expect(courir([obst('banniere', 1, 10)], { 35: 'glisse' }).types).not.toContain('choc');
    expect(courir([obst('banniere', 1, 10)]).types).toContain('choc');
    expect(courir([obst('banniere', 1, 10)], { 40: 'saut' }).types).toContain('choc');
  });

  it('on monte sur les caisses d\'un saut et on y court', () => {
    const r = courir([obst('caisses', 1, 10, 30)], { 35: 'saut' }, 2.5);
    expect(r.types).not.toContain('choc');
    expect(r.p.y).toBeCloseTo(1.45, 2);
  });

  it('la rampe fait monter sans sauter', () => {
    const r = courir([obst('rampe', 1, 8), obst('caisses', 1, 8 + 4.5, 20)], {}, 1.8);
    expect(r.types).not.toContain('choc');
    expect(r.p.y).toBeCloseTo(1.45, 2);
  });

  it('tomber dans un trou met fin à la course ; le sauter, non', () => {
    expect(courir([obst('trou', -1, 10, 4)]).types).toContain('chute');
    expect(courir([obst('trou', -1, 10, 4)], { 42: 'saut' }).types).not.toContain('chute');
  });

  it('changer de couloir contre une palissade fait trébucher et rebondir', () => {
    const r = courir([obst('palissade', 0, 2, 30)], { 30: 'gauche' }, 1.5);
    expect(r.types).toContain('trebuche');
    expect(r.p.lane).toBe(1);
  });

  it('glisser en l\'air fait plonger vers le sol', () => {
    const p = newPlayer();
    const e = env([]);
    const ev: PlayerEvent[] = [];
    applyAction(p, 'saut', e, ev);
    for (let i = 0; i < 10; i++) stepPlayer(p, DT, 12, e, ev);
    applyAction(p, 'glisse', e, ev);
    let n = 0;
    while (!p.grounded && n++ < 100) stepPlayer(p, DT, 12, e, ev);
    expect(n).toBeLessThan(20);
    expect(p.slideT).toBeGreaterThan(0);
  });

  it('les surfaces portantes ignorent ce qui est trop haut', () => {
    const p = newPlayer();
    p.z = 12;
    expect(supportHeight(p, env([obst('caisses', 1, 10, 10)]))).toBe(0);
    p.y = 1.5;
    expect(supportHeight(p, env([obst('caisses', 1, 10, 10)]))).toBeCloseTo(1.45);
  });

  it('la navette avance vers le coureur', () => {
    const n = obst('navette', 1, 40);
    n.vz = -7;
    const r = courir([n], {}, 3);
    expect(r.types).toContain('choc');
    expect(r.p.z).toBeLessThan(35);
  });
});
