/**
 * Main fantôme du tout premier geste : elle mime le glissement dans un halo de lumière, le reste de
 * l'écran s'assombrit. Elle ne prend aucun toucher : le doigt du joueur passe « à travers ».
 */
import type { Direction } from '../core/guide';
import { h } from './dom';

const MAIN = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M27 7a5 5 0 0 1 10 0v21l9.6 2.4a7 7 0 0 1 5.2 7.8l-1.9 12.6A10 10 0 0 1 40 59.3H29.6a10 10 0 0 1-8-4L11.9 42.2a4.6 4.6 0 0 1 7-5.9l8.1 7.4z" fill="#fff4e3" stroke="#3a1608" stroke-width="2.6" stroke-linejoin="round"/><path d="M37 31v9M44.5 33v8" stroke="#3a1608" stroke-width="2" stroke-linecap="round" opacity=".45"/></svg>';
const FLECHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 14l7-7 7 7" stroke="currentColor" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export class MainFantome {
  readonly root: HTMLDivElement;
  private texte: HTMLDivElement;
  private direction: Direction | null = null;

  constructor() {
    this.texte = h('div', { class: 'guide-texte' });
    this.root = h('div', { class: 'guide', 'aria-live': 'polite' },
      h('div', { class: 'guide-voile' }),
      h('div', { class: 'guide-scene' },
        h('div', { class: 'guide-piste' }, h('span', { class: 'guide-fleche', html: FLECHE })),
        h('div', { class: 'main-fantome', html: MAIN }),
      ),
      this.texte,
    );
  }

  get visible(): boolean {
    return this.direction !== null;
  }

  /** Montre le glissement à faire. Sans effet si la consigne n'a pas changé. */
  montrer(direction: Direction, texte: string): void {
    if (this.direction !== direction) {
      this.direction = direction;
      this.root.className = `guide on vers-${direction}`;
    }
    if (this.texte.textContent !== texte) this.texte.textContent = texte;
  }

  cacher(): void {
    if (this.direction === null) return;
    this.direction = null;
    this.root.className = 'guide';
  }
}
