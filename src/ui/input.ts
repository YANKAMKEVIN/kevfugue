import type { Input } from '../core/run';

/**
 * Commandes : glissements du doigt (haut, bas, gauche, droite), double tape pour la Fugue,
 * clavier (flèches, ZQSD/WASD, espace) et manette.
 */
export class Controls {
  private sx = 0;
  private sy = 0;
  private st = 0;
  private fired = false;
  private lastTap = 0;
  private pads: boolean[] = [];
  enabled = false;

  constructor(target: HTMLElement, private readonly onInput: (a: Input) => void, private readonly onPause: () => void) {
    target.addEventListener('pointerdown', this.down, { passive: false });
    target.addEventListener('pointermove', this.move, { passive: false });
    target.addEventListener('pointerup', this.up);
    target.addEventListener('pointercancel', this.up);
    window.addEventListener('keydown', this.key);
  }

  private down = (e: PointerEvent): void => {
    if (!this.enabled) return;
    e.preventDefault();
    this.sx = e.clientX;
    this.sy = e.clientY;
    this.st = performance.now();
    this.fired = false;
  };

  private move = (e: PointerEvent): void => {
    if (!this.enabled || this.fired || this.st === 0) return;
    e.preventDefault();
    const dx = e.clientX - this.sx;
    const dy = e.clientY - this.sy;
    const seuil = Math.max(22, Math.min(window.innerWidth, window.innerHeight) * 0.055);
    if (Math.hypot(dx, dy) < seuil) return;
    this.fired = true;
    if (Math.abs(dx) > Math.abs(dy)) this.onInput(dx < 0 ? 'gauche' : 'droite');
    else this.onInput(dy < 0 ? 'saut' : 'glisse');
  };

  private up = (): void => {
    if (!this.enabled) return;
    const now = performance.now();
    if (!this.fired && this.st > 0 && now - this.st < 250) {
      if (now - this.lastTap < 320) {
        this.onInput('fugue');
        this.lastTap = 0;
      } else this.lastTap = now;
    }
    this.st = 0;
  };

  private key = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      this.onPause();
      return;
    }
    if (!this.enabled) return;
    const map: Record<string, Input> = {
      ArrowLeft: 'gauche', q: 'gauche', a: 'gauche', Q: 'gauche', A: 'gauche',
      ArrowRight: 'droite', d: 'droite', D: 'droite',
      ArrowUp: 'saut', z: 'saut', w: 'saut', Z: 'saut', W: 'saut', ' ': 'saut',
      ArrowDown: 'glisse', s: 'glisse', S: 'glisse',
      f: 'fugue', F: 'fugue', Shift: 'fugue', Enter: 'fugue',
    };
    const a = map[e.key];
    if (a) {
      e.preventDefault();
      if (!e.repeat) this.onInput(a);
    }
  };

  /** Manette : à interroger à chaque image. */
  pollGamepad(): void {
    if (!this.enabled || !navigator.getGamepads) return;
    const gp = navigator.getGamepads()[0];
    if (!gp) return;
    const etats = [
      gp.buttons[14]?.pressed || (gp.axes[0] ?? 0) < -0.6,
      gp.buttons[15]?.pressed || (gp.axes[0] ?? 0) > 0.6,
      gp.buttons[0]?.pressed || gp.buttons[12]?.pressed || (gp.axes[1] ?? 0) < -0.6,
      gp.buttons[1]?.pressed || gp.buttons[13]?.pressed || (gp.axes[1] ?? 0) > 0.6,
      gp.buttons[2]?.pressed || gp.buttons[5]?.pressed,
      gp.buttons[9]?.pressed,
    ];
    const actions: Array<Input | 'pause'> = ['gauche', 'droite', 'saut', 'glisse', 'fugue', 'pause'];
    etats.forEach((on, i) => {
      if (on && !this.pads[i]) {
        const a = actions[i] as Input | 'pause';
        if (a === 'pause') this.onPause();
        else this.onInput(a);
      }
      this.pads[i] = !!on;
    });
  }
}
