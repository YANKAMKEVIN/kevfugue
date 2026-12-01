import { describe, expect, it } from 'vitest';
import { newProfile, SAVE_VERSION } from '../../src/core/profile';
import { decode, encode, exportCode, importCode, KEY, KEY_BACKUP, load, memoryKV, save } from '../../src/core/save';

describe('sauvegarde', () => {
  it('aller-retour sans perte', () => {
    const kv = memoryKV();
    const p = newProfile();
    p.plumes = 1234;
    p.owned.push('maia');
    save(kv, p);
    const r = load(kv);
    expect(r.source).toBe('principale');
    expect(r.profile).toEqual(p);
  });

  it('première ouverture : profil neuf', () => {
    expect(load(memoryKV()).source).toBe('neuve');
  });

  it('une sauvegarde abîmée retombe sur la copie de secours', () => {
    const kv = memoryKV();
    const p = newProfile();
    p.plumes = 10;
    save(kv, p);
    p.plumes = 20;
    save(kv, p);
    kv.setItem(KEY, kv.getItem(KEY)!.replace('20', '99'));
    const r = load(kv);
    expect(r.source).toBe('secours');
    expect(r.profile.plumes).toBe(10);
  });

  it('tout est illisible : profil neuf signalé comme réparé', () => {
    const kv = memoryKV();
    kv.setItem(KEY, '{pas du json');
    kv.setItem(KEY_BACKUP, 'n\'importe quoi');
    const r = load(kv);
    expect(r.source).toBe('reparee');
    expect(r.profile.plumes).toBe(0);
  });

  it('la somme de contrôle détecte une modification', () => {
    const t = encode(newProfile()).replace('"plumes\\":0', '"plumes\\":99999');
    expect(() => decode(t)).toThrow();
  });

  it('migration depuis la v1 (pièces, sans enveloppe)', () => {
    const kv = memoryKV();
    kv.setItem(KEY, JSON.stringify({ coins: 777, best: 4200, chars: ['lou', 'noor', 'inconnu'], current: 'noor' }));
    const r = load(kv);
    expect(r.depuis).toBe(1);
    expect(r.source).toBe('reparee');
    expect(r.profile.version).toBe(SAVE_VERSION);
    expect(r.profile.plumes).toBe(777);
    expect(r.profile.meilleurScore).toBe(4200);
    expect(r.profile.owned).toEqual(['lou', 'noor']);
    expect(r.profile.selected).toBe('noor');
    expect(r.profile.missions).toHaveLength(3);
  });

  it('migration depuis la v2', () => {
    const data = JSON.stringify({ plumes: 50, meilleurScore: 10, owned: ['lou'], selected: 'lou', upgrades: { aimant: 2 }, sceaux: 0 });
    const kv = memoryKV();
    kv.setItem(KEY, JSON.stringify({ v: 2, sum: (await_hash(data)), data }));
    const r = load(kv);
    expect(r.depuis).toBe(2);
    expect(r.profile.upgrades.aimant).toBe(2);
    expect(r.profile.sceaux).toBe(1);
  });

  it('migration depuis la v3 : qui a déjà couru ne revoit pas la main fantôme', () => {
    const v3 = (champs: Record<string, unknown>) => {
      const { premierGeste: _, ...ancien } = { ...newProfile(), ...champs };
      const data = JSON.stringify(ancien);
      const kv = memoryKV();
      kv.setItem(KEY, JSON.stringify({ v: 3, sum: hash(data), data }));
      return load(kv);
    };
    const neuf = v3({});
    expect(neuf.depuis).toBe(3);
    expect(neuf.profile.version).toBe(4);
    expect(neuf.profile.premierGeste).toBe(false);
    expect(v3({ tutoriel: true }).profile.premierGeste).toBe(true);
    expect(v3({ totaux: { courses: 2, plumes: 0, distance: 0, sauts: 0, esquives: 0 } }).profile.premierGeste).toBe(true);
    expect(v3({ meilleurScore: 900 }).profile.premierGeste).toBe(true);
    expect(v3({ plumes: 77 }).profile.plumes).toBe(77);
  });

  it('un code de transfert de la version précédente (KF3) se charge encore', () => {
    const { premierGeste: _, ...ancien } = { ...newProfile(), plumes: 321, tutoriel: true };
    const data = JSON.stringify(ancien);
    const code = `KF3-${btoa(JSON.stringify({ v: 3, sum: hash(data), data }))}`;
    const p = importCode(code);
    expect(p?.plumes).toBe(321);
    expect(p?.premierGeste).toBe(true);
  });

  it('les valeurs absurdes sont corrigées', () => {
    const kv = memoryKV();
    const p = newProfile() as unknown as Record<string, unknown>;
    p.plumes = -50;
    p.selected = 'fantome';
    p.upgrades = { aimant: 99, parapluie: 'x' };
    p.rang = 1e9;
    kv.setItem(KEY, encode(p as never));
    const r = load(kv).profile;
    expect(r.plumes).toBe(0);
    expect(r.selected).toBe('lou');
    expect(r.upgrades.aimant).toBe(5);
    expect(r.upgrades.parapluie).toBe(0);
    expect(r.rang).toBe(30);
  });

  it('une version future n\'écrase rien', () => {
    const kv = memoryKV();
    kv.setItem(KEY, JSON.stringify({ v: 99, sum: 0, data: '{}' }));
    expect(load(kv).source).toBe('reparee');
  });

  it('un stockage qui refuse l\'écriture ne fait pas planter', () => {
    const kv = { getItem: () => null, setItem: () => { throw new Error('plein'); }, removeItem: () => {} };
    expect(save(kv, newProfile())).toBe(false);
  });

  it('code de transfert', () => {
    const p = newProfile();
    p.plumes = 4242;
    p.owned.push('gus');
    const code = exportCode(p);
    expect(code.startsWith('KF4-')).toBe(true);
    expect(importCode(code)).toEqual(p);
    expect(importCode('KF4-abîmé')).toBeNull();
    expect(importCode('bonjour')).toBeNull();
  });
});

import { hash } from '../../src/core/rng';
function await_hash(s: string): number {
  return hash(s);
}
