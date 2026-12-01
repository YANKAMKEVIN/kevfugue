/** Écrans de fin : la chute (courte, qui dit pourquoi, relance en un toucher) et les résultats. */
import { multiplier, type RunReport } from '../core/profile';
import { echec, estVictoire, phrasePerformance, prochaineRecompense, titreFin } from '../core/praise';
import type { Run, RunStats } from '../core/run';
import { fmt, h, icone } from './dom';
import { listeMissions, type Ctx } from './screens';

export interface ActionsRelance {
  relancer(): void;
  rejouer(): void;
  terminer(): void;
}

export function ecranRelance(ctx: Ctx, run: Run, a: ActionsRelance): HTMLElement {
  const cout = run.reviveCost;
  const peut = ctx.profile.sceaux >= cout;
  const e = echec(run.cause);
  return h('section', { class: 'ecran relance' },
    h('div', { class: 'panneau' },
      h('h2', {}, e.titre),
      h('p', { class: 'relance-raison' }, e.raison),
      h('div', { class: 'pause-stats' }, `${fmt(run.stats.score)} points · ${fmt(run.stats.distance)} m`),
      peut ? h('div', { class: 'compte' }) : h('p', { class: 'note' }, 'Plus de sceau de cire pour repartir d\'ici : les missions et le défi du jour en donnent.'),
      h('div', { class: 'boutons colonne' },
        peut
          ? h('button', { class: 'btn btn-principal', 'data-action': 'relancer', onclick: () => a.relancer() }, h('span', { class: 'btn-titre' }, 'Repartir'), h('span', { class: 'btn-sous' }, icone('sceau', 'ico mini'), `${cout} sceau${cout > 1 ? 'x' : ''}`))
          : h('button', { class: 'btn btn-principal', 'data-action': 'rejouer-vite', onclick: () => a.rejouer() }, h('span', { class: 'btn-titre' }, 'Rejouer')),
        h('button', { class: 'btn btn-secondaire', 'data-action': 'terminer', onclick: () => a.terminer() }, 'Voir le résultat'),
      ),
    ),
  );
}

/** Chaque bloc arrive à son tour : `--i` règle son délai (0,3 s par rang, voir fin.css). */
function file(i: number, el: HTMLElement): HTMLElement {
  el.classList.add('file');
  el.style.setProperty('--i', String(i));
  return el;
}

export function ecranResultats(ctx: Ctx, stats: RunStats, rep: RunReport, daily: boolean, onRejouer: () => void): HTMLElement {
  const p = ctx.profile;
  const victoire = estVictoire(rep);
  let i = 0;
  return h('section', { class: `ecran resultats ${victoire ? 'victoire' : ''}` },
    h('div', { class: 'panneau' },
      file(i++, h('div', { class: 'res-tete' },
        daily ? h('div', { class: 'res-sur' }, `Défi du jour · ${ctx.daily.titre}`) : null,
        h('h2', { class: 'res-titre' }, titreFin(rep, p.totaux.courses)),
      )),
      file(i++, h('div', { class: 'res-marque' },
        rep.nouveauRecord ? h('div', { class: 'record-badge' }, icone('couronne', 'ico mini'), 'Nouveau record !') : null,
        h('div', { class: 'res-score', 'data-score': rep.score }, fmt(rep.score)),
      )),
      file(i++, h('p', { class: 'res-phrase' }, phrasePerformance(stats, rep))),
      file(i++, h('div', { class: 'res-stats' },
        h('div', {}, h('b', {}, `${fmt(stats.distance)} m`), h('small', {}, 'parcourus')),
        h('div', {}, h('b', {}, h('span', {}, icone('plume', 'ico mini'), fmt(stats.plumes))), h('small', {}, 'plumes')),
        h('div', {}, h('b', {}, String(stats.esquives)), h('small', {}, 'esquives')),
      )),
      file(i++, h('div', { class: 'res-details defile' },
        daily ? h('div', { class: `defi-res ${rep.defiReussi || p.defi.reussi ? 'ok' : ''}` }, rep.defiReussi ? 'Défi réussi : +2 sceaux !' : p.defi.reussi ? 'Défi déjà réussi aujourd\'hui.' : `Objectif : ${fmt(ctx.daily.objectif)} points`) : null,
        rep.rangAtteint ? h('div', { class: 'rang-up' }, h('b', {}, `Rang ${rep.rangAtteint} !`), h('span', {}, `Multiplicateur ×${multiplier(p)} · +1 sceau`)) : null,
        h('h3', {}, 'Missions'),
        listeMissions(ctx),
      )),
      file(i++, h('p', { class: 'res-suite' }, icone('cible', 'ico mini'), h('span', {}, prochaineRecompense(p, rep)))),
      h('div', { class: 'boutons colonne' },
        h('button', { class: 'btn btn-principal', 'data-action': 'rejouer', onclick: onRejouer }, h('span', { class: 'btn-titre' }, 'Rejouer')),
        h('button', { class: 'btn btn-discret', 'data-action': 'accueil', onclick: () => { ctx.clic(); ctx.ouvrir('titre'); } }, 'Accueil'),
      ),
    ),
  );
}
