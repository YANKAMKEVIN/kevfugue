/** Petit utilitaire de construction du DOM, typé. */
type Child = Node | string | number | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'number' ? String(c) : c);
  }
  return el;
}

export { fmt } from '../core/format';

/** Icônes SVG maison (pas de police d'icônes externe). */
export const ICONES = {
  plume: '<svg viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(20 12 12)"><path d="M12 1.5c4.6 3.4 5.4 9.6 0 17-5.4-7.4-4.6-13.6 0-17z" fill="#f7b267" stroke="#3a2a6b" stroke-width="1.2"/><path d="M12 3.5c2.3 2.6 2.6 6.5.2 11" stroke="#fdf3d8" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"/><path d="M12 3v20" stroke="#3a2a6b" stroke-width="1.4"/></g></svg>',
  sceau: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6c2-.5 3.3.9 5.1 1.7 1.8.8 3.7.9 4 2.9.3 1.9-1 3.2-1 5 0 1.9 1.3 3.3.7 5.1-.6 1.8-2.6 1.9-4 3.1-1.5 1.2-2.2 3.1-4.2 3-1.9-.1-2.8-1.9-4.5-2.7-1.7-.8-3.8-.5-4.7-2.2-.9-1.7.3-3.3.2-5.2C3.5 11.4 2 9.9 2.7 8.1c.7-1.8 2.8-1.7 4.3-2.7C8.5 4.4 10 3.1 12 2.6z" fill="#f25c54"/><circle cx="12" cy="12.3" r="5.8" fill="none" stroke="#a82a26" stroke-width="1.1"/><path d="M12 7.9l1.3 2.7 2.9.4-2.1 2 .5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.1-2 2.9-.4z" fill="#fbe3c8"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor"/></svg>',
  retour: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cible: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
  personnage: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21c0-5 4-8 8-8s8 3 8 8" fill="currentColor"/></svg>',
  calendrier: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  reglages: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z" fill="currentColor"/><path d="M19.4 13.5l1.6 1.2-1.8 3.1-1.9-.7a7 7 0 01-1.8 1l-.3 2H10.8l-.3-2a7 7 0 01-1.8-1l-1.9.7-1.8-3.1 1.6-1.2a7 7 0 010-2.1L5 10.2l1.8-3.1 1.9.7a7 7 0 011.8-1l.3-2h3.4l.3 2a7 7 0 011.8 1l1.9-.7 1.8 3.1-1.6 1.2a7 7 0 010 2.1z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  couronne: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="currentColor"/></svg>',
  cadenas: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2.5" fill="currentColor"/><path d="M8 10V7a4 4 0 018 0v3" stroke="currentColor" stroke-width="2.2" fill="none"/></svg>',
  coche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

export function icone(nom: keyof typeof ICONES, cls = 'ico'): HTMLSpanElement {
  return h('span', { class: cls, html: ICONES[nom] });
}

export function vibrer(ms: number | number[], actif: boolean): void {
  if (!actif) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* sans vibreur */
  }
}
