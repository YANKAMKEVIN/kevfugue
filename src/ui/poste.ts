/**
 * Papeterie du messager : tout ce que l'interface emprunte à la sacoche.
 * Le pli (bouton d'action), le timbre du titre, le cachet postal, le tampon des missions.
 * Rien ici ne tourne pendant la course : ces éléments sont construits à l'ouverture d'un écran.
 */
import { h } from './dom';

/** Le verbe du jeu : on ne « joue » pas, on livre. */
export const VERBE = 'Livrer';
/** Relancer une course : une nouvelle tournée. */
export const VERBE_ENCORE = 'Nouvelle tournée';

const PLUME_SCEAU = '<svg viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(24 12 12)"><path d="M12 3c3.6 2.8 4.2 7.8 0 13.6C7.8 10.8 8.4 5.8 12 3z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 5.5v15.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></g></svg>';

type Enfant = Node | string | null | false;

/**
 * Le pli à livrer : enveloppe au liseré « par avion », fermée d'un sceau de cire.
 * C'est le seul bouton d'action d'un écran.
 */
export function pli(verbe: string, sous: Enfant[] | null, attrs: Record<string, string>, onclick: () => void): HTMLButtonElement {
  return h('button', { class: 'btn btn-principal pli', ...attrs, onclick },
    h('span', { class: 'pli-texte' },
      h('span', { class: 'btn-titre' }, verbe),
      sous ? h('span', { class: 'btn-sous' }, ...sous) : null,
    ),
    h('span', { class: 'pli-sceau', 'aria-hidden': 'true', html: PLUME_SCEAU }),
  );
}

/** Cachet rond de la poste des toits, suivi de ses vagues d'oblitération. */
const CACHET = `<svg viewBox="0 0 196 96" aria-hidden="true">
<defs><path id="cachet-haut" d="M15 48a33 33 0 0 1 66 0"/><path id="cachet-bas" d="M8 48a40 40 0 0 0 80 0"/></defs>
<g fill="none" stroke="currentColor" stroke-linecap="round">
<circle cx="48" cy="48" r="44" stroke-width="2.4"/><circle cx="48" cy="48" r="28" stroke-width="1.4"/>
<path d="M96 22q12.5-8 25 0t25 0 25 0 25 0M100 35q12-8 24 0t24 0 24 0 24 0M100 48q12-8 24 0t24 0 24 0 24 0M100 61q12-8 24 0t24 0 24 0 24 0M96 74q12.5-8 25 0t25 0 25 0 25 0" stroke-width="2.2"/>
</g>
<g fill="currentColor" font-family="'Baloo 2', sans-serif" font-weight="800" text-anchor="middle">
<text font-size="9.5" letter-spacing="1.8"><textPath href="#cachet-haut" startOffset="50%">OMBRELUNE</textPath></text>
<text font-size="8" letter-spacing="1.2"><textPath href="#cachet-bas" startOffset="50%">POSTE DES TOITS</textPath></text>
<text x="48" y="46" font-size="11">TOURNÉE</text><text x="48" y="58" font-size="10">DU SOIR</text>
</g></svg>`;

/**
 * Le titre est un timbre : crépuscule violet sur Ombrelune, oblitéré par le cachet de la poste des toits.
 * Il bat doucement au vent (voir titre.css).
 */
export function timbreTitre(): HTMLElement {
  return h('div', { class: 'logo' },
    // Le cachet est frappé trois fois au même endroit : clair sur le ciel, sombre sur la marge du timbre, clair sur sa vue.
    h('div', { class: 'cachet-titre', 'aria-hidden': 'true', html: CACHET }),
    h('div', { class: 'timbre timbre-titre' },
      h('div', { class: 'timbre-marge', 'aria-hidden': 'true' }, h('div', { class: 'cachet-titre', html: CACHET })),
      h('div', { class: 'timbre-vue' },
        h('div', { class: 'cachet-titre', 'aria-hidden': 'true', html: CACHET }),
        h('div', { class: 'timbre-pays' }, 'Postes d\'Ombrelune'),
        h('div', { class: 'timbre-lune', 'aria-hidden': 'true' }),
        h('h1', { class: 'logo-fugue' }, 'Run Kev Run'),
        h('div', { class: 'timbre-toits', 'aria-hidden': 'true' }),
        h('div', { class: 'logo-sous' }, 'Cours, saute, ne t’arrête pas'),
      ),
    ),
  );
}

/** Coup de tampon à l'encre de cire : un mot, jamais la couleur seule. */
export function tampon(mot: string, cls = ''): HTMLSpanElement {
  return h('span', { class: `tampon ${cls}`.trim() }, mot);
}
