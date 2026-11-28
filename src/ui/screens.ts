import { CHARACTERS, characterById, type Character, type CharacterId } from '../core/characters';
import { POWER_KINDS, POWERS, powerDuration, UPGRADE_MAX, type PowerKind } from '../core/config';
import { MODIFIER_TEXT, type Daily } from '../core/daily';
import { liveProgress, missionText, RANK_MAX, templateById } from '../core/missions';
import { multiplier, upgradeCost, type Profile, type RunReport } from '../core/profile';
import type { RunStats } from '../core/run';
import { drawPortrait } from '../render/runner';
import { drawPowerIcon } from '../render/sprites';
import { fmt, h, icone } from './dom';

/** Ce dont les écrans ont besoin de l'application. */
export interface Ctx {
  profile: Profile;
  daily: Daily;
  courir(daily?: boolean): void;
  ouvrir(ecran: 'titre' | 'boutique' | 'missions' | 'defi' | 'reglages'): void;
  acheterPerso(id: CharacterId): void;
  choisirPerso(id: CharacterId): void;
  acheterAmelioration(k: PowerKind): void;
  reglage(k: 'son' | 'musique' | 'vibrations', v: boolean): void;
  qualite(v: Profile['reglages']['qualite']): void;
  exporter(): string;
  importer(code: string): boolean;
  clic(): void;
}

const FONDS: Record<CharacterId, [string, string]> = {
  lou: ['#ffb36b', '#6b2f5c'],
  tiago: ['#9fe0a8', '#1f4a3c'],
  maia: ['#9fd8ff', '#2c3a6b'],
  sacha: ['#ffe27a', '#7a2a2a'],
  noor: ['#7fe0d0', '#1d3a4a'],
  gus: ['#c9d4ff', '#2a2f52'],
  fil: ['#c9b0ff', '#2a2238'],
};

export function portrait(c: Character, size = 220): HTMLCanvasElement {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cv = h('canvas', { class: 'portrait', width: Math.round(size * dpr), height: Math.round(size * 1.15 * dpr), 'aria-label': `Portrait de ${c.nom}` });
  const g = cv.getContext('2d');
  if (g) drawPortrait(g, cv.width, cv.height, c.look, FONDS[c.id]);
  return cv;
}

function entete(ctx: Ctx, titre: string): HTMLElement {
  return h('header', { class: 'ecran-tete' },
    h('button', { class: 'icon-btn', 'aria-label': 'Retour', 'data-action': 'retour', onclick: () => { ctx.clic(); ctx.ouvrir('titre'); } }, icone('retour')),
    h('h2', {}, titre),
    h('div', { class: 'bourse' }, h('span', { class: 'chip' }, icone('plume'), fmt(ctx.profile.plumes)), h('span', { class: 'chip' }, icone('sceau'), String(ctx.profile.sceaux))),
  );
}

export function logo(): HTMLElement {
  return h('div', { class: 'logo' },
    h('div', { class: 'logo-kev' }, 'KEV'),
    h('div', { class: 'logo-fugue' }, 'FUGUE'),
    h('div', { class: 'logo-plume', html: '<svg viewBox="0 0 120 40" aria-hidden="true"><path d="M4 30 C40 34 80 22 116 6 C96 22 70 32 40 34 C28 35 14 34 4 30z" fill="url(#lg)"/><path d="M8 30 C44 30 82 18 112 8" stroke="#8a4a14" stroke-width="1.5" fill="none"/><defs><linearGradient id="lg" x1="0" x2="1"><stop offset="0" stop-color="#e08a1e"/><stop offset=".6" stop-color="#ffd25a"/><stop offset="1" stop-color="#fff6c8"/></linearGradient></defs></svg>' }),
    h('div', { class: 'logo-sous' }, 'la Course des toits'),
  );
}

export function ecranTitre(ctx: Ctx): HTMLElement {
  const p = ctx.profile;
  const perso = characterById(p.selected);
  const defiFait = p.defi.date === ctx.daily.date && p.defi.reussi;
  return h('section', { class: 'ecran titre' },
    h('div', { class: 'titre-haut' },
      h('div', { class: 'bourse' }, h('span', { class: 'chip' }, icone('plume'), fmt(p.plumes)), h('span', { class: 'chip' }, icone('sceau'), String(p.sceaux))),
      h('button', { class: 'icon-btn', 'aria-label': 'Réglages', 'data-action': 'reglages', onclick: () => { ctx.clic(); ctx.ouvrir('reglages'); } }, icone('reglages')),
    ),
    logo(),
    h('div', { class: 'record' }, p.meilleurScore > 0 ? h('span', {}, icone('couronne', 'ico mini'), `Record ${fmt(p.meilleurScore)}`) : h('span', {}, 'Ombrelune attend son messager')),
    h('div', { class: 'titre-bas' },
      h('button', { class: 'btn btn-principal', 'data-action': 'courir', onclick: () => ctx.courir() }, h('span', { class: 'btn-titre' }, 'Courir'), h('span', { class: 'btn-sous' }, `avec ${perso.nom}`)),
      h('div', { class: 'titre-menu' },
        h('button', { class: 'tuile', 'data-action': 'missions', onclick: () => { ctx.clic(); ctx.ouvrir('missions'); } }, icone('cible'), h('b', {}, 'Missions'), h('small', {}, `×${multiplier(p)}`)),
        h('button', { class: 'tuile', 'data-action': 'boutique', onclick: () => { ctx.clic(); ctx.ouvrir('boutique'); } }, icone('personnage'), h('b', {}, 'Messagers'), h('small', {}, `${p.owned.length}/${CHARACTERS.length}`)),
        h('button', { class: `tuile ${defiFait ? '' : 'pulse'}`, 'data-action': 'defi', onclick: () => { ctx.clic(); ctx.ouvrir('defi'); } }, icone('calendrier'), h('b', {}, 'Défi'), h('small', {}, defiFait ? 'réussi' : 'du jour')),
      ),
    ),
  );
}

export function listeMissions(ctx: Ctx, stats?: RunStats): HTMLElement {
  const p = ctx.profile;
  return h('ul', { class: 'missions' }, ...p.missions.map((m) => {
    const t = templateById(m.id);
    const v = stats ? liveProgress(m, stats, false) : m.progres;
    const frac = Math.min(1, v / m.cible);
    return h('li', { class: `mission ${m.faite ? 'faite' : ''}`, 'data-mission': m.id },
      h('div', { class: 'mission-coche' }, m.faite ? icone('coche') : ''),
      h('div', { class: 'mission-corps' },
        h('div', { class: 'mission-texte' }, missionText(m)),
        h('div', { class: 'jauge' }, h('div', { class: 'jauge-fill', style: { transform: `scaleX(${frac})` } })),
        h('div', { class: 'mission-progres' }, `${fmt(Math.min(v, m.cible))} / ${fmt(m.cible)}${t?.scope === 'total' ? ' · au total' : ''}`),
      ),
    );
  }));
}

export function ecranMissions(ctx: Ctx): HTMLElement {
  const p = ctx.profile;
  return h('section', { class: 'ecran panneau-ecran' },
    entete(ctx, 'Missions'),
    h('div', { class: 'panneau' },
      h('div', { class: 'rang' },
        h('div', { class: 'rang-badge' }, h('small', {}, 'score'), h('b', {}, `×${multiplier(p)}`)),
        h('p', {}, p.rang >= RANK_MAX ? 'Tu as atteint le rang maximal. Ombrelune te salue !' : 'Accomplis les trois missions pour augmenter ton multiplicateur de score, gagner un sceau et des plumes.'),
      ),
      listeMissions(ctx),
      h('p', { class: 'note' }, 'Les sceaux de cire permettent de te relancer quand la course tourne mal.'),
    ),
  );
}

export function ecranBoutique(ctx: Ctx, onglet: 'persos' | 'ameliorations', changerOnglet: (o: 'persos' | 'ameliorations') => void): HTMLElement {
  const p = ctx.profile;
  const tabs = h('div', { class: 'onglets', role: 'tablist' },
    h('button', { class: onglet === 'persos' ? 'on' : '', role: 'tab', 'data-onglet': 'persos', onclick: () => changerOnglet('persos') }, 'Messagers'),
    h('button', { class: onglet === 'ameliorations' ? 'on' : '', role: 'tab', 'data-onglet': 'ameliorations', onclick: () => changerOnglet('ameliorations') }, 'Améliorations'),
  );
  let corps: HTMLElement;
  if (onglet === 'persos') {
    corps = h('div', { class: 'cartes' }, ...CHARACTERS.map((c) => {
      const possede = p.owned.includes(c.id);
      const choisi = p.selected === c.id;
      let action: HTMLElement;
      if (choisi) action = h('div', { class: 'etat choisi' }, icone('coche', 'ico mini'), 'En course');
      else if (possede) action = h('button', { class: 'btn btn-petit', 'data-choisir': c.id, onclick: () => ctx.choisirPerso(c.id) }, 'Choisir');
      else if (c.rangRequis !== undefined) action = h('div', { class: 'etat verrou' }, icone('cadenas', 'ico mini'), `Rang ${c.rangRequis}`);
      else action = h('button', { class: `btn btn-petit btn-or ${p.plumes < c.prix ? 'trop-cher' : ''}`, 'data-acheter': c.id, onclick: () => ctx.acheterPerso(c.id) }, icone('plume', 'ico mini'), fmt(c.prix));
      return h('article', { class: `carte ${choisi ? 'choisie' : ''} ${possede ? '' : 'verrouillee'}`, 'data-perso': c.id },
        portrait(c, 150),
        h('div', { class: 'carte-corps' },
          h('div', { class: 'carte-nom' }, c.nom),
          h('div', { class: 'carte-titre' }, c.titre),
          h('div', { class: 'carte-pouvoir' }, c.pouvoir),
          h('p', { class: 'carte-bio' }, c.bio),
          action,
        ),
      );
    }));
  } else {
    corps = h('div', { class: 'ameliorations' }, ...POWER_KINDS.map((k) => {
      const n = p.upgrades[k];
      const cout = upgradeCost(p, k);
      const ic = h('canvas', { width: 96, height: 96, class: 'amelio-ico' });
      const g = ic.getContext('2d');
      if (g) {
        g.translate(48, 50);
        drawPowerIcon(g, k, 44);
      }
      return h('div', { class: 'amelio', 'data-amelio': k },
        ic,
        h('div', { class: 'amelio-corps' },
          h('b', {}, POWERS[k].nom),
          h('small', {}, `${POWERS[k].desc} ${k === 'parapluie' ? 'Reste ouvert' : 'Dure'} ${powerDuration(k, n).toFixed(1).replace('.', ',')} s.`),
          h('div', { class: 'pips' }, ...Array.from({ length: UPGRADE_MAX }, (_, i) => h('span', { class: i < n ? 'on' : '' }))),
        ),
        cout === null
          ? h('div', { class: 'etat choisi' }, 'Max')
          : h('button', { class: `btn btn-petit btn-or ${p.plumes < cout ? 'trop-cher' : ''}`, 'data-ameliorer': k, onclick: () => ctx.acheterAmelioration(k) }, icone('plume', 'ico mini'), fmt(cout)),
      );
    }));
  }
  return h('section', { class: 'ecran panneau-ecran' }, entete(ctx, 'Messagers'), tabs, h('div', { class: 'panneau defile' }, corps));
}

export function ecranDefi(ctx: Ctx): HTMLElement {
  const d = ctx.daily;
  const p = ctx.profile;
  const aujourdhui = p.defi.date === d.date;
  const [a, m, j] = d.date.split('-');
  return h('section', { class: 'ecran panneau-ecran' },
    entete(ctx, 'Défi du jour'),
    h('div', { class: 'panneau' },
      h('div', { class: 'defi-date' }, `${j}/${m}/${a}`),
      h('h3', { class: 'defi-titre' }, d.titre),
      h('p', {}, 'La même course pour tous les messagers d\'Ombrelune, avec ses règles du jour.'),
      h('div', { class: 'modifs' }, ...d.modifiers.map((k) => h('div', { class: 'modif' }, h('b', {}, MODIFIER_TEXT[k].nom), h('small', {}, MODIFIER_TEXT[k].desc)))),
      h('div', { class: 'defi-objectif' }, h('small', {}, 'Objectif'), h('b', {}, `${fmt(d.objectif)} points`), h('span', { class: 'chip' }, '+2 ', icone('sceau'))),
      h('div', { class: 'defi-etat' }, aujourdhui && p.defi.reussi ? 'Défi réussi ! Tu peux encore battre ton score.' : aujourdhui ? `Ton meilleur aujourd'hui : ${fmt(p.defi.meilleur)}` : 'Pas encore tenté aujourd\'hui.'),
      h('button', { class: 'btn btn-principal', 'data-action': 'lancer-defi', onclick: () => ctx.courir(true) }, h('span', { class: 'btn-titre' }, 'Relever le défi')),
    ),
  );
}

export function ecranReglages(ctx: Ctx, message = ''): HTMLElement {
  const r = ctx.profile.reglages;
  const bascule = (k: 'son' | 'musique' | 'vibrations', label: string): HTMLElement =>
    h('label', { class: 'bascule' }, h('span', {}, label), h('input', { type: 'checkbox', checked: r[k], 'data-reglage': k, onchange: (e: Event) => ctx.reglage(k, (e.target as HTMLInputElement).checked) }), h('i', {}));
  const champ = h('textarea', { class: 'code', rows: 3, placeholder: 'Colle ici un code KF3-…', 'aria-label': 'Code de transfert' });
  const qualites: Array<[Profile['reglages']['qualite'], string]> = [['auto', 'Auto'], ['haute', 'Haute'], ['basse', 'Économe']];
  return h('section', { class: 'ecran panneau-ecran' },
    entete(ctx, 'Réglages'),
    h('div', { class: 'panneau defile' },
      bascule('son', 'Bruitages'),
      bascule('musique', 'Musique'),
      bascule('vibrations', 'Vibrations'),
      h('div', { class: 'reglage-ligne' }, h('span', {}, 'Qualité graphique'), h('div', { class: 'segments' }, ...qualites.map(([v, l]) => h('button', { class: r.qualite === v ? 'on' : '', 'data-qualite': v, onclick: () => ctx.qualite(v) }, l)))),
      h('h3', {}, 'Transférer ma progression'),
      h('p', { class: 'note' }, 'Copie ce code pour retrouver tes plumes et tes messagers sur un autre appareil.'),
      h('div', { class: 'boutons' },
        h('button', { class: 'btn btn-petit', 'data-action': 'exporter', onclick: () => { champ.value = ctx.exporter(); champ.select(); void navigator.clipboard?.writeText(champ.value).catch(() => {}); } }, 'Afficher mon code'),
        h('button', { class: 'btn btn-petit btn-or', 'data-action': 'importer', onclick: () => { ctx.importer(champ.value); } }, 'Charger un code'),
      ),
      champ,
      message ? h('p', { class: 'message' }, message) : null,
      h('h3', {}, 'Comment jouer'),
      h('ul', { class: 'aide' },
        h('li', {}, h('b', {}, 'Glisse'), ' à gauche ou à droite pour changer de couloir.'),
        h('li', {}, h('b', {}, 'Glisse vers le haut'), ' pour sauter, ', h('b', {}, 'vers le bas'), ' pour glisser sous les fanions.'),
        h('li', {}, 'Frôle les obstacles pour remplir ton ', h('b', {}, 'élan'), ', puis ', h('b', {}, 'tape deux fois'), ' pour la Fugue : tu traverses tout.'),
        h('li', {}, 'Deux trébuchements rapprochés et la ', h('b', {}, 'Brume'), ' te rattrape.'),
        h('li', {}, 'Clavier : flèches ou ZQSD, Maj pour la Fugue, P pour la pause.'),
      ),
      h('p', { class: 'note' }, 'KEVFUGUE · un jeu original de Kevin Creations.'),
    ),
  );
}

export function ecranResultats(ctx: Ctx, stats: RunStats, rep: RunReport, daily: boolean, onRejouer: () => void): HTMLElement {
  const p = ctx.profile;
  return h('section', { class: 'ecran resultats' },
    h('div', { class: 'panneau' },
      h('div', { class: 'res-sur' }, daily ? `Défi du jour · ${ctx.daily.titre}` : 'Course terminée'),
      rep.nouveauRecord ? h('div', { class: 'record-badge' }, icone('couronne', 'ico mini'), 'Nouveau record !') : null,
      h('div', { class: 'res-score', 'data-score': rep.score }, fmt(rep.score)),
      h('div', { class: 'res-stats' },
        h('div', {}, h('b', {}, `${fmt(stats.distance)} m`), h('small', {}, 'parcourus')),
        h('div', {}, h('b', {}, h('span', {}, icone('plume', 'ico mini'), fmt(stats.plumes))), h('small', {}, 'plumes')),
        h('div', {}, h('b', {}, String(stats.esquives)), h('small', {}, 'esquives')),
      ),
      daily ? h('div', { class: `defi-res ${rep.defiReussi || p.defi.reussi ? 'ok' : ''}` }, rep.defiReussi ? 'Défi réussi : +2 sceaux !' : p.defi.reussi ? 'Défi déjà réussi aujourd\'hui.' : `Objectif : ${fmt(ctx.daily.objectif)} points`) : null,
      rep.rangAtteint ? h('div', { class: 'rang-up' }, h('b', {}, `Rang ${rep.rangAtteint} !`), h('span', {}, `Multiplicateur ×${multiplier(p)} · +1 sceau`)) : null,
      h('h3', {}, 'Missions'),
      listeMissions(ctx),
      h('div', { class: 'boutons' },
        h('button', { class: 'btn btn-secondaire', 'data-action': 'accueil', onclick: () => { ctx.clic(); ctx.ouvrir('titre'); } }, 'Accueil'),
        h('button', { class: 'btn btn-principal', 'data-action': 'rejouer', onclick: onRejouer }, h('span', { class: 'btn-titre' }, 'Rejouer')),
      ),
    ),
  );
}
