import type { PowerKind } from '../core/config';

/** Sprites pré-rendus une fois (plume dorée, bulles de bonus) : la boucle ne fait que des drawImage. */
export interface Sprites {
  plume: HTMLCanvasElement;
  halo: HTMLCanvasElement;
  bonus: Record<PowerKind, HTMLCanvasElement>;
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  return [c, g];
}

export function drawFeather(g: CanvasRenderingContext2D, s: number): void {
  // s : hauteur de la plume ; origine au centre.
  g.save();
  g.rotate(-0.35);
  const grad = g.createLinearGradient(-s * 0.2, -s / 2, s * 0.2, s / 2);
  grad.addColorStop(0, '#fff6c8');
  grad.addColorStop(0.45, '#ffd25a');
  grad.addColorStop(1, '#e08a1e');
  g.beginPath();
  g.moveTo(0, -s / 2);
  g.bezierCurveTo(s * 0.32, -s * 0.3, s * 0.3, s * 0.2, 0, s * 0.38);
  g.bezierCurveTo(-s * 0.3, s * 0.2, -s * 0.32, -s * 0.3, 0, -s / 2);
  g.closePath();
  g.fillStyle = grad;
  g.strokeStyle = '#7a3f12';
  g.lineWidth = s * 0.05;
  g.stroke();
  g.fill();
  // Barbes.
  g.strokeStyle = 'rgba(160,80,20,0.55)';
  g.lineWidth = s * 0.025;
  for (let i = -3; i <= 3; i++) {
    const y = i * s * 0.1;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(s * 0.2 * (1 - Math.abs(i) * 0.15), y - s * 0.08);
    g.moveTo(0, y);
    g.lineTo(-s * 0.2 * (1 - Math.abs(i) * 0.15), y - s * 0.08);
    g.stroke();
  }
  // Rachis.
  g.strokeStyle = '#8a4a14';
  g.lineWidth = s * 0.04;
  g.beginPath();
  g.moveTo(0, -s * 0.45);
  g.lineTo(0, s * 0.5);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.beginPath();
  g.ellipse(-s * 0.08, -s * 0.18, s * 0.04, s * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function drawPowerIcon(g: CanvasRenderingContext2D, kind: PowerKind, r: number): void {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  switch (kind) {
    case 'aimant': {
      g.lineWidth = r * 0.38;
      g.strokeStyle = '#e8463c';
      g.beginPath();
      g.arc(0, -r * 0.05, r * 0.45, Math.PI, 0, true);
      g.stroke();
      g.strokeStyle = '#e8463c';
      g.beginPath();
      g.moveTo(-r * 0.45, -r * 0.05);
      g.lineTo(-r * 0.45, -r * 0.45);
      g.moveTo(r * 0.45, -r * 0.05);
      g.lineTo(r * 0.45, -r * 0.45);
      g.stroke();
      g.strokeStyle = '#f2f2f2';
      g.beginPath();
      g.moveTo(-r * 0.45, -r * 0.38);
      g.lineTo(-r * 0.45, -r * 0.55);
      g.moveTo(r * 0.45, -r * 0.38);
      g.lineTo(r * 0.45, -r * 0.55);
      g.stroke();
      break;
    }
    case 'parapluie': {
      g.fillStyle = '#e8463c';
      g.beginPath();
      g.moveTo(-r * 0.65, -r * 0.05);
      g.quadraticCurveTo(0, -r * 0.95, r * 0.65, -r * 0.05);
      for (let i = 3; i >= 0; i--) {
        const x = -r * 0.65 + (i + 0.5) * (r * 1.3 / 4);
        g.quadraticCurveTo(x + r * 0.16, -r * 0.2, x - r * 0.16, -r * 0.05);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = '#3a2a30';
      g.lineWidth = r * 0.09;
      g.beginPath();
      g.moveTo(0, -r * 0.4);
      g.lineTo(0, r * 0.45);
      g.quadraticCurveTo(0, r * 0.62, -r * 0.18, r * 0.55);
      g.stroke();
      break;
    }
    case 'cerfvolant': {
      g.beginPath();
      g.moveTo(0, -r * 0.62);
      g.lineTo(r * 0.45, -r * 0.05);
      g.lineTo(0, r * 0.4);
      g.lineTo(-r * 0.45, -r * 0.05);
      g.closePath();
      g.fillStyle = '#3fa7e0';
      g.fill();
      g.fillStyle = '#ffd25a';
      g.beginPath();
      g.moveTo(0, -r * 0.62);
      g.lineTo(r * 0.45, -r * 0.05);
      g.lineTo(0, -r * 0.05);
      g.closePath();
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = r * 0.06;
      g.beginPath();
      g.moveTo(0, r * 0.4);
      g.quadraticCurveTo(r * 0.2, r * 0.55, 0, r * 0.7);
      g.stroke();
      break;
    }
    case 'double': {
      g.fillStyle = '#ffd25a';
      g.strokeStyle = '#7a3f12';
      g.lineWidth = r * 0.07;
      g.font = `900 ${r * 0.95}px "Baloo 2", system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.strokeText('×2', 0, r * 0.05);
      g.fillText('×2', 0, r * 0.05);
      break;
    }
  }
  g.restore();
}

const BULLES: Record<PowerKind, [string, string]> = {
  aimant: ['#fff1e8', '#ff8f6b'],
  parapluie: ['#fff4ea', '#ffb36b'],
  cerfvolant: ['#ecf8ff', '#6fc3ff'],
  double: ['#fffbe6', '#ffcf4a'],
};

export function makeSprites(): Sprites {
  const [plume, gp] = canvas(96, 96);
  gp.translate(48, 48);
  drawFeather(gp, 80);
  const [halo, gh] = canvas(128, 128);
  const hg = gh.createRadialGradient(64, 64, 0, 64, 64, 64);
  hg.addColorStop(0, 'rgba(255,220,120,0.55)');
  hg.addColorStop(1, 'rgba(255,190,80,0)');
  gh.fillStyle = hg;
  gh.fillRect(0, 0, 128, 128);
  const bonus = {} as Record<PowerKind, HTMLCanvasElement>;
  for (const k of ['aimant', 'parapluie', 'cerfvolant', 'double'] as PowerKind[]) {
    const [c, g] = canvas(128, 128);
    const [a, b] = BULLES[k];
    const glow = g.createRadialGradient(64, 64, 30, 64, 64, 64);
    glow.addColorStop(0, `${b}aa`);
    glow.addColorStop(1, `${b}00`);
    g.fillStyle = glow;
    g.fillRect(0, 0, 128, 128);
    const bg = g.createRadialGradient(52, 48, 6, 64, 64, 44);
    bg.addColorStop(0, a);
    bg.addColorStop(1, b);
    g.beginPath();
    g.arc(64, 64, 42, 0, Math.PI * 2);
    g.fillStyle = bg;
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = '#ffffff';
    g.stroke();
    g.translate(64, 66);
    drawPowerIcon(g, k, 40);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    g.ellipse(50, 40, 14, 7, -0.5, 0, Math.PI * 2);
    g.fill();
    bonus[k] = c;
  }
  return { plume, halo, bonus };
}
