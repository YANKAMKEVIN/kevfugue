import { describe, expect, it } from 'vitest';
import { avancer, DEPART_CONSIGNES, DEPART_MAIN, ETAPES, guider, GUIDE_FINI, premierGesteFait, RALENTI, type Progres } from '../../src/core/guide';

const p = (o: Partial<Progres> = {}): Progres => ({ distance: 30, sauts: 0, glissades: 0, couloirs: 0, elan: 0, ...o });
const neuf = { etape: 0, premierGeste: false };

describe('guide : le tout premier geste', () => {
  it('rien pendant les premiers mètres, puis la main montre le saut, monde ralenti', () => {
    expect(guider(neuf, p({ distance: DEPART_MAIN - 1 }))).toMatchObject({ main: false, texte: null, ralenti: 1 });
    const g = guider(neuf, p({ distance: DEPART_MAIN }));
    expect(g).toMatchObject({ main: true, direction: 'haut', ralenti: RALENTI, etape: 0 });
    expect(g.texte).toBe('Glisse vers le haut pour sauter');
    expect(RALENTI).toBeGreaterThan(0.2);
    expect(RALENTI).toBeLessThan(0.6);
  });

  it('un obstacle qui arrive décide du geste montré', () => {
    expect(guider(neuf, p(), 'glisse')).toMatchObject({ main: true, direction: 'bas' });
    expect(guider(neuf, p(), 'gauche')).toMatchObject({ main: true, direction: 'gauche' });
    expect(guider(neuf, p(), 'droite')).toMatchObject({ main: true, direction: 'droite' });
    expect(guider(neuf, p(), 'saut')).toMatchObject({ main: true, direction: 'haut' });
    for (const a of ['saut', 'glisse', 'gauche', 'droite'] as const) expect(guider(neuf, p(), a).texte).toMatch(/^Glisse vers /);
  });

  it('la main disparaît au premier geste, quel qu\'il soit, et le monde reprend sa vitesse', () => {
    for (const fait of [{ sauts: 1 }, { glissades: 1 }, { couloirs: 1 }]) {
      expect(premierGesteFait(p(fait))).toBe(true);
      expect(guider(neuf, p(fait))).toMatchObject({ main: false, ralenti: 1 });
    }
    expect(premierGesteFait(p())).toBe(false);
  });

  it('elle ne revient jamais une fois le drapeau de la sauvegarde levé', () => {
    const g = guider({ etape: 0, premierGeste: true }, p({ distance: DEPART_MAIN + 1 }), 'saut');
    expect(g.main).toBe(false);
    expect(g.ralenti).toBe(1);
    expect(g.texte).toBeNull();
  });
});

describe('guide : une règle à la fois', () => {
  const connu = { etape: 0, premierGeste: true };

  it('les consignes attendent quelques mètres, puis suivent l\'ordre saut, glissade, couloir, élan', () => {
    expect(guider(connu, p({ distance: DEPART_CONSIGNES - 1 })).texte).toBeNull();
    expect(guider(connu, p())).toMatchObject({ etape: 0, direction: 'haut', main: false });
    expect(guider(connu, p({ sauts: 1 }))).toMatchObject({ etape: 1, direction: 'bas' });
    expect(guider(connu, p({ sauts: 1, glissades: 1 }))).toMatchObject({ etape: 2, direction: 'droite' });
    const elan = guider(connu, p({ sauts: 1, glissades: 1, couloirs: 1 }));
    expect(elan).toMatchObject({ etape: 3, direction: null });
    expect(elan.texte).toContain('élan');
  });

  it('une glissade faite en premier ne dispense pas d\'apprendre le saut', () => {
    expect(guider(neuf, p({ glissades: 1 }))).toMatchObject({ etape: 0, direction: 'haut', main: false });
  });

  it('tout est appris : plus aucune consigne', () => {
    const tout = p({ sauts: 2, glissades: 1, couloirs: 3, elan: 0.4 });
    expect(avancer(0, tout)).toBe(GUIDE_FINI);
    expect(guider(connu, tout)).toMatchObject({ etape: GUIDE_FINI, texte: null, main: false });
    expect(guider({ etape: GUIDE_FINI, premierGeste: true }, p()).texte).toBeNull();
  });

  it('l\'étape ne recule jamais (l\'élan retombe après une Fugue)', () => {
    expect(avancer(GUIDE_FINI, p())).toBe(GUIDE_FINI);
    expect(avancer(3, p({ distance: 500 }))).toBe(GUIDE_FINI);
    expect(avancer(2, p())).toBe(2);
  });

  it('chaque étape a un texte court, en français', () => {
    expect(ETAPES).toHaveLength(4);
    for (const e of ETAPES) {
      expect(e.texte.length).toBeGreaterThan(10);
      expect(e.texte.length).toBeLessThanOrEqual(44);
    }
  });
});
