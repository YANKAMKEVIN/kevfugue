/** Particules en espace écran, dans un tableau recyclé (aucune allocation en jeu). */
export type ParticleKind = 'point' | 'etincelle' | 'eclat' | 'fumee';

interface Particle {
  on: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  life: number;
  max: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
}

const MAX = 260;

export class Particles {
  private pool: Particle[] = Array.from({ length: MAX }, () => ({ on: false, kind: 'point' as ParticleKind, x: 0, y: 0, vx: 0, vy: 0, g: 0, life: 0, max: 1, size: 1, color: '#fff', rot: 0, vr: 0 }));
  private cursor = 0;
  /** Facteur de densité (réduit en qualité basse). */
  densite = 1;

  emit(kind: ParticleKind, x: number, y: number, n: number, opts: { color: string; speed: number; size: number; life: number; gravity?: number; up?: number; spread?: number }): void {
    const count = Math.max(1, Math.round(n * this.densite));
    for (let i = 0; i < count; i++) {
      const p = this.pool[this.cursor] as Particle;
      this.cursor = (this.cursor + 1) % MAX;
      const a = Math.random() * Math.PI * 2;
      const sp = opts.speed * (0.4 + Math.random() * 0.8);
      p.on = true;
      p.kind = kind;
      p.x = x + (Math.random() - 0.5) * (opts.spread ?? 0);
      p.y = y;
      p.vx = Math.cos(a) * sp;
      p.vy = Math.sin(a) * sp * 0.6 - (opts.up ?? 0);
      p.g = opts.gravity ?? 0;
      p.max = opts.life * (0.7 + Math.random() * 0.6);
      p.life = p.max;
      p.size = opts.size * (0.6 + Math.random() * 0.8);
      p.color = opts.color;
      p.rot = Math.random() * 6;
      p.vr = (Math.random() - 0.5) * 12;
    }
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.on) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.on = false;
        continue;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind === 'fumee') p.size += dt * 18;
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    for (const p of this.pool) {
      if (!p.on) continue;
      const k = p.life / p.max;
      g.globalAlpha = p.kind === 'fumee' ? k * 0.35 : Math.min(1, k * 1.6);
      g.fillStyle = p.color;
      if (p.kind === 'eclat') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        g.restore();
      } else if (p.kind === 'etincelle') {
        const s = p.size * k;
        g.beginPath();
        g.moveTo(p.x, p.y - s);
        g.lineTo(p.x + s * 0.3, p.y);
        g.lineTo(p.x, p.y + s);
        g.lineTo(p.x - s * 0.3, p.y);
        g.closePath();
        g.fill();
      } else {
        g.beginPath();
        g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  clear(): void {
    for (const p of this.pool) p.on = false;
  }

  get active(): number {
    let n = 0;
    for (const p of this.pool) if (p.on) n++;
    return n;
  }
}
