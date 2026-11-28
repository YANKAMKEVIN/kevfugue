import { describe, expect, it } from 'vitest';
import { autoplay, Bot } from '../../src/core/bot';
import { characterById } from '../../src/core/characters';
import { speedAt, PHYS } from '../../src/core/config';
import { defaultConfig, Run, type RunEvent } from '../../src/core/run';

function jusqua(r: Run, pred: (e: RunEvent[]) => boolean, max = 6000): RunEvent[] {
  const tous: RunEvent[] = [];
  for (let i = 0; i < max && !r.over; i++) {
    r.step();
    tous.push(...r.events);
    const fini = pred(r.events);
    r.events.length = 0;
    if (fini) break;
  }
  return tous;
}

describe('course', () => {
  it('la vitesse monte de 11 à 28 m/s', () => {
    expect(speedAt(0)).toBeCloseTo(PHYS.speedMin);
    expect(speedAt(1000)).toBeGreaterThan(15);
    expect(speedAt(50000)).toBeCloseTo(PHYS.speedMax, 1);
  });

  it('même graine, même course', () => {
    const a = new Run(defaultConfig(42));
    const b = new Run(defaultConfig(42));
    expect(a.obstacles.map((o) => [o.kind, o.lane, o.z])).toEqual(b.obstacles.map((o) => [o.kind, o.lane, o.z]));
    const c = new Run(defaultConfig(43));
    expect(c.obstacles.map((o) => o.z)).not.toEqual(a.obstacles.map((o) => o.z));
  });

  it('le départ est dégagé', () => {
    const r = new Run(defaultConfig(7));
    expect(Math.min(...r.obstacles.map((o) => o.z))).toBeGreaterThan(40);
  });

  it('sans rien faire, la course finit vite', () => {
    const r = new Run(defaultConfig(3));
    jusqua(r, () => false, 60 * 60);
    expect(r.over).toBe(true);
    expect(r.cause).not.toBeNull();
  });

  it('deux trébuchements rapprochés livrent le coureur à la Brume', () => {
    const r = new Run(defaultConfig(3));
    r.obstacles = [];
    (r as unknown as { quiet: Array<[number, number]> }).quiet.push([0, 1e9]);
    r.lastStumble = -Infinity;
    // Simule deux trébuchements via l'API interne d'événements.
    const ev = (r as unknown as { onPlayerEvent(e: unknown): void });
    const o = { id: 1, kind: 'palissade', lane: 0, z: 0, len: 1, bottom: 0, height: 3, slope: false, vz: 0, broken: false, passed: false, look: 0 };
    ev.onPlayerEvent({ type: 'trebuche', obstacle: o });
    expect(r.over).toBe(false);
    expect(r.brumeProche).toBeGreaterThan(0.9);
    r.t += 2;
    ev.onPlayerEvent({ type: 'trebuche', obstacle: o });
    expect(r.over).toBe(true);
    expect(r.cause).toBe('brume');
  });

  it('le parapluie encaisse un choc', () => {
    const r = new Run(defaultConfig(5));
    r.activate('parapluie');
    const tous = jusqua(r, (e) => e.some((x) => x.type === 'parapluie'), 60 * 30);
    expect(tous.some((x) => x.type === 'parapluie')).toBe(true);
    expect(r.powers.parapluie).toBe(0);
  });

  it('le cerf-volant fait survoler les obstacles puis redescendre', () => {
    const r = new Run(defaultConfig(9));
    r.activate('cerfvolant');
    const fin = r.powers.cerfvolant;
    const bot = new Bot();
    for (let i = 0; i < Math.round((fin + 3) * 60); i++) {
      bot.tick(r);
      r.step();
      r.events.length = 0;
    }
    expect(r.over).toBe(false);
    expect(r.player.flying).toBe(false);
    expect(r.stats.plumes).toBeGreaterThan(20);
  });

  it('l\'aimant attire les plumes des autres couloirs', () => {
    const avec = new Run(defaultConfig(11));
    avec.activate('aimant');
    const sans = new Run(defaultConfig(11));
    const bot = new Bot(false);
    const bot2 = new Bot(false);
    autoplay(avec, 300, bot);
    autoplay(sans, 300, bot2);
    expect(avec.stats.plumes).toBeGreaterThan(sans.stats.plumes);
  });

  it('les plumes ×2 doublent le gain', () => {
    const r = new Run(defaultConfig(12));
    r.activate('double');
    autoplay(r, 100);
    const s = new Run(defaultConfig(12));
    autoplay(s, 100);
    expect(r.stats.plumes).toBeGreaterThan(s.stats.plumes * 1.5);
  });

  it('l\'élan plein permet une Fugue qui brise les obstacles', () => {
    const r = new Run(defaultConfig(13));
    r.elan = 1;
    r.input('fugue');
    const tous = jusqua(r, () => false, 60 * 3);
    expect(tous.some((x) => x.type === 'fugue')).toBe(true);
    expect(r.over).toBe(false);
    expect(r.elan).toBe(0);
    expect(r.stats.fugues).toBe(1);
  });

  it('sans élan, pas de Fugue', () => {
    const r = new Run(defaultConfig(13));
    r.input('fugue');
    r.step();
    expect(r.fugueT).toBe(0);
  });

  it('la relance dégage la voie et double son prix', () => {
    const r = new Run(defaultConfig(3));
    jusqua(r, () => false, 60 * 60);
    expect(r.over).toBe(true);
    expect(r.reviveCost).toBe(1);
    r.revive();
    expect(r.over).toBe(false);
    expect(r.reviveCost).toBe(2);
    const z = r.player.z;
    expect(r.obstacles.every((o) => o.z + o.len < z - 3 || o.z > z + 30)).toBe(true);
  });

  it('les perks du personnage s\'appliquent', () => {
    const cfg = { ...defaultConfig(21), perks: characterById('sacha').perks };
    expect(new Run(cfg).powers.parapluie).toBeGreaterThan(0);
    const tiago = new Run({ ...defaultConfig(21), perks: characterById('tiago').perks });
    const lou = new Run(defaultConfig(21));
    autoplay(tiago, 600, new Bot());
    autoplay(lou, 600, new Bot());
    expect(tiago.stats.plumes).toBeGreaterThan(lou.stats.plumes);
  });

  it('le multiplicateur gonfle le score', () => {
    const a = autoplay(new Run({ ...defaultConfig(4), multiplier: 3 }), 500);
    const b = autoplay(new Run(defaultConfig(4)), 500);
    expect(a.stats.score).toBeGreaterThan(b.stats.score * 2.5);
  });

  it('un nouveau quartier est annoncé tous les 1 200 m', () => {
    const r = new Run({ ...defaultConfig(8), startZ: 1150 });
    const tous: RunEvent[] = [];
    const bot = new Bot();
    while (r.player.z < 1300 && !r.over) {
      bot.tick(r);
      r.step();
      tous.push(...r.events);
      r.events.length = 0;
    }
    expect(tous.find((e) => e.type === 'quartier')).toEqual({ type: 'quartier', index: 1 });
  });
});
