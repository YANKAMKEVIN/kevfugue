import { POWER_KINDS, POWERS, type PowerKind } from '../core/config';
import type { Guidage } from '../core/guide';
import type { Run } from '../core/run';
import { fmt, h, icone } from './dom';
import { MainFantome } from './main-fantome';

/** Affichage tête haute pendant la course. Mises à jour sans recréer le DOM. */
export class Hud {
  readonly root: HTMLDivElement;
  private score: HTMLDivElement;
  private distance: HTMLDivElement;
  private plumes: HTMLSpanElement;
  private mult: HTMLDivElement;
  private elanFill: HTMLDivElement;
  private fugueBtn: HTMLButtonElement;
  private powers: Record<PowerKind, { el: HTMLDivElement; ring: SVGCircleElement }>;
  private toasts: HTMLDivElement;
  private banner: HTMLDivElement;
  private hint: HTMLDivElement;
  private hintCle = '';
  private main = new MainFantome();
  private last = { score: -1, dist: -1, plumes: -1, elan: -1 };

  constructor(onPause: () => void, onFugue: () => void) {
    this.score = h('div', { class: 'hud-score' }, '0');
    this.distance = h('div', { class: 'hud-dist' }, '0 m');
    this.plumes = h('span', {}, '0');
    this.mult = h('div', { class: 'hud-mult' }, '×1');
    this.elanFill = h('div', { class: 'elan-fill' });
    this.fugueBtn = h('button', { class: 'fugue-btn', 'aria-label': 'Déclencher la Fugue', onclick: (e: Event) => { e.stopPropagation(); onFugue(); } }, h('span', {}, 'FUGUE'));
    this.toasts = h('div', { class: 'toasts' });
    this.banner = h('div', { class: 'banner' });
    this.hint = h('div', { class: 'hint' });
    const pw = h('div', { class: 'hud-powers' });
    this.powers = {} as Hud['powers'];
    for (const k of POWER_KINDS) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 40 40');
      const bg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      bg.setAttribute('cx', '20');
      bg.setAttribute('cy', '20');
      bg.setAttribute('r', '17');
      bg.setAttribute('class', 'ring-bg');
      const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      ring.setAttribute('cx', '20');
      ring.setAttribute('cy', '20');
      ring.setAttribute('r', '17');
      ring.setAttribute('class', 'ring');
      ring.setAttribute('stroke-dasharray', `${2 * Math.PI * 17}`);
      svg.append(bg, ring);
      const el = h('div', { class: `pw pw-${k}`, title: POWERS[k].nom }, h('canvas', { width: 64, height: 64, 'data-power': k }));
      el.prepend(svg as unknown as Node);
      pw.append(el);
      this.powers[k] = { el, ring };
    }
    // La main et son voile passent sous le reste du HUD : score et pause restent bien lisibles.
    this.root = h('div', { class: 'hud' },
      this.main.root,
      h('div', { class: 'hud-top' },
        h('div', { class: 'hud-left' }, this.score, h('div', { class: 'hud-row' }, this.distance, this.mult)),
        h('div', { class: 'hud-right' },
          h('div', { class: 'chip chip-plumes' }, icone('plume'), this.plumes),
          h('button', { class: 'icon-btn pause-btn', 'aria-label': 'Pause', onclick: (e: Event) => { e.stopPropagation(); onPause(); } }, icone('pause')),
        ),
      ),
      pw,
      this.banner,
      this.toasts,
      this.hint,
      h('div', { class: 'hud-bottom' }, h('div', { class: 'elan' }, h('div', { class: 'elan-label' }, 'Élan'), h('div', { class: 'elan-bar' }, this.elanFill)), this.fugueBtn),
    );
  }

  /** Dessine les icônes de bonus une fois les sprites prêts. */
  paintIcons(draw: (g: CanvasRenderingContext2D, k: PowerKind) => void): void {
    for (const k of POWER_KINDS) {
      const c = this.powers[k].el.querySelector('canvas');
      const g = c?.getContext('2d');
      if (g) draw(g, k);
    }
  }

  reset(mult: number): void {
    this.last = { score: -1, dist: -1, plumes: -1, elan: -1 };
    this.mult.textContent = `×${mult}`;
    this.toasts.replaceChildren();
    this.banner.className = 'banner';
    this.setGuide(null);
  }

  update(run: Run, durees: Record<PowerKind, number>): void {
    const s = Math.floor(run.stats.score);
    if (s !== this.last.score) {
      this.last.score = s;
      this.score.textContent = fmt(s);
    }
    const d = Math.floor(run.stats.distance);
    if (d !== this.last.dist) {
      this.last.dist = d;
      this.distance.textContent = `${fmt(d)} m`;
    }
    if (run.stats.plumes !== this.last.plumes) {
      this.last.plumes = run.stats.plumes;
      this.plumes.textContent = fmt(run.stats.plumes);
    }
    const e = Math.round(run.elan * 100);
    if (e !== this.last.elan) {
      this.last.elan = e;
      this.elanFill.style.transform = `scaleX(${run.fugueT > 0 ? 0 : run.elan})`;
      this.fugueBtn.classList.toggle('pret', run.elan >= 1 && run.fugueT <= 0);
    }
    this.root.classList.toggle('en-fugue', run.fugueT > 0);
    for (const k of POWER_KINDS) {
      const { el, ring } = this.powers[k];
      const left = run.powers[k];
      const on = left > 0;
      el.classList.toggle('on', on);
      if (on) {
        const frac = Math.min(1, left / Math.max(0.1, durees[k]));
        ring.setAttribute('stroke-dashoffset', `${(1 - frac) * 2 * Math.PI * 17}`);
        el.classList.toggle('fin', left < 2);
      }
    }
  }

  toast(texte: string, cls = ''): void {
    const t = h('div', { class: `toast ${cls}` }, texte);
    this.toasts.append(t);
    window.setTimeout(() => t.classList.add('sort'), 2200);
    window.setTimeout(() => t.remove(), 2700);
  }

  showBanner(titre: string, sous: string): void {
    this.banner.replaceChildren(h('div', { class: 'banner-sous' }, sous), h('div', { class: 'banner-titre' }, titre));
    this.banner.className = 'banner';
    void this.banner.offsetWidth;
    this.banner.className = 'banner on';
  }

  /** Affiche ce que le guide désigne : main fantôme pour le premier geste, simple consigne ensuite. */
  setGuide(g: Guidage | null): void {
    if (g?.main && g.texte && g.direction) {
      this.main.montrer(g.direction, g.texte);
      this.setHint(null);
      return;
    }
    this.main.cacher();
    this.setHint(g?.texte ?? null, g?.direction ?? '');
  }

  get mainVisible(): boolean {
    return this.main.visible;
  }

  private setHint(texte: string | null, geste = ''): void {
    const cle = texte ? `${geste}|${texte}` : '';
    if (cle === this.hintCle) return;
    this.hintCle = cle;
    if (!texte) {
      this.hint.className = 'hint';
      return;
    }
    this.hint.replaceChildren(h('div', { class: `geste ${geste}` }), h('div', { class: 'hint-texte' }, texte));
    this.hint.className = 'hint on';
  }
}
