// Les jalons des toits : banderoles de distance et banderole rouge du record.
import { describe, expect, it } from 'vitest';
import { flotte, franchis, JALON_PAS, jalons, PREMIER_JALON, RECORD_MIN } from '../../src/render/jalons';

describe('banderoles de distance', () => {
  it('une première banderole proche, puis une tous les 100 m', () => {
    const j = jalons(0, 450, 0);
    expect(j.map((x) => x.z)).toEqual([PREMIER_JALON, 100, 200, 300, 400]);
    expect(j.every((x) => !x.record)).toBe(true);
    expect(j[0]!.texte).toBe('50 m');
    expect(JALON_PAS).toBe(100);
  });

  it('la première se franchit vers la cinquième seconde, à la vitesse de départ', () => {
    expect(PREMIER_JALON / 11).toBeGreaterThan(3);
    expect(PREMIER_JALON / 11).toBeLessThan(6);
  });

  it('les milliers sont espacés comme sur le compteur', () => {
    expect(jalons(990, 1000, 0)[0]!.texte).toBe('1 000 m');
  });
});

describe('banderole du record', () => {
  it('plantée à la meilleure distance, en rouge, et les jalons trop proches s’effacent', () => {
    const j = jalons(0, 450, 205);
    const r = j.find((x) => x.record)!;
    expect(r.z).toBe(205);
    expect(r.texte).toBe('Record 205 m');
    expect(j.some((x) => x.z === 200)).toBe(false);
    expect(j.some((x) => x.z === 300)).toBe(true);
  });

  it('pas de banderole de record pour une toute première petite course', () => {
    expect(jalons(0, 450, RECORD_MIN - 1).some((x) => x.record)).toBe(false);
  });

  it('une banderole est franchie une seule fois, au passage', () => {
    expect(franchis(98, 101, 0).map((x) => x.z)).toEqual([100]);
    expect(franchis(101, 104, 0)).toEqual([]);
    expect(franchis(179, 181, 180).map((x) => x.record)).toEqual([true]);
    expect(franchis(181, 179, 180)).toEqual([]);
  });
});

describe('ondulation', () => {
  it('la toile flotte doucement et claque juste après le passage', () => {
    let calme = 0;
    let claque = 0;
    for (let t = 0; t < 2; t += 0.05) {
      calme = Math.max(calme, Math.abs(flotte(t, -1)));
      claque = Math.max(claque, Math.abs(flotte(t, 0.05)));
    }
    expect(calme).toBeLessThanOrEqual(0.07);
    expect(claque).toBeGreaterThan(calme);
  });
});
