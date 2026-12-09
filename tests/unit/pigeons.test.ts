// Pigeons d'Ombrelune : des nuées posées sur le toit s'envolent au passage du messager, dès la première seconde.
import { describe, expect, it } from 'vitest';
import { DEUXIEME, ENVOL, envolee, nuees, oiseau, PAS, PREMIERE } from '../../src/render/pigeons';

describe('nuées de pigeons', () => {
  it('une nuée attend juste devant le messager au départ, une autre vers la quatrième seconde', () => {
    const n = nuees(42, 0, 40);
    expect(n.map((x) => x.z).slice(0, 2)).toEqual([PREMIERE, DEUXIEME]);
    expect(PREMIERE - ENVOL).toBeLessThanOrEqual(0);
    expect(n[0]!.n).toBeGreaterThanOrEqual(10);
  });

  it('puis une nuée environ tous les PAS mètres, sans trou ni doublon, sur toute la course', () => {
    const n = nuees(7, 0, 3000);
    const ids = n.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (let i = 2; i < n.length; i++) {
      const ecart = n[i]!.z - n[i - 1]!.z;
      expect(ecart).toBeGreaterThan(PAS - 35);
      expect(ecart).toBeLessThan(PAS + 35);
    }
    expect(n.at(-1)!.z).toBeGreaterThan(2900);
  });

  it('une fenêtre de la course donne les mêmes nuées que la course entière (dessin par tranches)', () => {
    const tout = nuees(9, 0, 2000);
    const tranche = nuees(9, 600, 900);
    expect(tranche).toEqual(tout.filter((x) => x.z >= 600 && x.z <= 900));
  });

  it('les nuées restent sur le toit, entre les bords', () => {
    for (const nu of nuees(3, 0, 5000)) {
      expect(Math.abs(nu.x)).toBeLessThanOrEqual(2.8);
      for (let i = 0; i < nu.n; i++) expect(Math.abs(oiseau(nu, i, -50, 0).x)).toBeLessThan(3.7);
    }
  });
});

describe('envol', () => {
  const nu = nuees(42, 0, 40)[1]!;

  it('posés tant que le messager est loin, ils picorent sans quitter le toit', () => {
    for (let i = 0; i < nu.n; i++) {
      const o = oiseau(nu, i, nu.z - ENVOL - 5, 1.3);
      expect(o.vole).toBe(false);
      expect(o.y).toBeLessThanOrEqual(0.05);
      expect(o.aile).toBe(0);
    }
    expect(envolee(nu, nu.z - ENVOL - 0.1)).toBe(false);
  });

  it('à son approche, toute la nuée s’envole, monte et s’écarte de part et d’autre', () => {
    expect(envolee(nu, nu.z - ENVOL)).toBe(true);
    const loin = Array.from({ length: nu.n }, (_, i) => oiseau(nu, i, nu.z + 4, 0.5));
    expect(loin.every((o) => o.vole && o.y > 2)).toBe(true);
    for (const [i, o] of loin.entries()) expect(Math.sign(o.x - oiseau(nu, i, -99, 0).x)).toBe(o.cote);
  });

  it('ne dépend que de la distance : même position au ralenti comme en Fugue', () => {
    const a = oiseau(nu, 2, nu.z, 0.1);
    const b = oiseau(nu, 2, nu.z, 9.7);
    expect([a.x, a.y, a.z]).toEqual([b.x, b.y, b.z]);
  });

  it('les oiseaux ne partent pas tous à la même image : l’envol s’égrène', () => {
    const pz = nu.z - ENVOL + 1.2;
    const volent = Array.from({ length: nu.n }, (_, i) => oiseau(nu, i, pz, 0).vole).filter(Boolean).length;
    expect(volent).toBeGreaterThan(0);
    expect(volent).toBeLessThan(nu.n);
  });
});
