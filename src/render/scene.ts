import { characterById, type Look } from '../core/characters';
import { laneX, PHYS, RULES } from '../core/config';
import type { Obstacle } from '../core/obstacles';
import { supportHeight } from '../core/player';
import { hash } from '../core/rng';
import type { Run } from '../core/run';
import { css, mixRGB, rgb, shade, type RGB } from './colors';
import { Particles } from './fx';
import { impactChute, intensiteVitesse } from './juice';
import { biomeBlend, PALETTES, type Palette } from './palettes';
import { drawRunnerBack, type Pose } from './runner';
import { paintSky } from './sky';
import { makeSprites, type Sprites } from './sprites';
import { nuees, oiseau, type Oiseau } from './pigeons';
import { flotte, jalons, type Jalon } from './jalons';

const BEHIND = 5.6;
const CAM_H = 4.3;
const FAR = 150;
const SEG = 2.5;
const ROAD_HALF = 3.7;
/** Pigeons : plumage gris-lilas, ailes ardoise, gorge irisée. */
const PIGEON: RGB = [168, 164, 190];
const PIGEON_AILE: RGB = [92, 90, 120];
const PIGEON_GORGE: RGB = [96, 140, 128];

interface Proj {
  x: number;
  y: number;
  s: number;
  dz: number;
}

/** Couleurs du quartier courant, fondues une fois par image. */
interface Frame {
  ardoise: RGB;
  ardoise2: RGB;
  joint: RGB;
  facade: RGB;
  facade2: RGB;
  toit: RGB;
  fenetre: RGB;
  brume: RGB;
  brique: RGB;
  bois: RGB;
  metal: RGB;
  tissuA: RGB;
  tissuB: RGB;
  lanterneA: RGB;
  lanterneB: RGB;
  accent: RGB;
}

type Drawable = { z: number; draw: () => void };

export class Scene {
  readonly canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  w = 1;
  h = 1;
  dpr = 1;
  private f = 1;
  private horizon = 1;
  private camX = 0;
  private camY = CAM_H;
  private camZ = 0;
  private skies = new Map<number, HTMLCanvasElement>();
  private vignette: HTMLCanvasElement | null = null;
  readonly sprites: Sprites;
  readonly particles = new Particles();
  private fr!: Frame;
  private t = 0;
  private look: Look = characterById('lou').look;
  shake = 0;
  flash = 0;
  /** Âge (s) de l'arrêt sur image de la chute ; négatif hors chute. */
  impactAge = -1;
  /** Âge (s) de l'élan de départ ; négatif une fois passé. */
  departAge = -1;
  /** Mouvement réduit : pas de zoom d'impact ni de traits de vitesse permanents. */
  reduit = false;
  /** Qualité : nombre de détails dessinés. */
  detail: 'haute' | 'basse' = 'haute';
  private items: Drawable[] = [];
  private nuit = false;
  /** Meilleure distance du joueur (m) : la banderole rouge du record y est tendue. */
  recordDistance = 0;
  /** Dernière banderole franchie et son âge (s) : elle claque ; celle du record se déchire. */
  passage: { z: number; record: boolean; age: number } | null = null;
  /** Compteur pour les tests : banderoles dessinées à la dernière image. */
  jalonsDessines = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const g = canvas.getContext('2d', { alpha: false });
    if (!g) throw new Error('Canvas 2D indisponible');
    this.g = g;
    this.sprites = makeSprites();
  }

  setLook(look: Look): void {
    this.look = look;
  }

  resize(cssW: number, cssH: number, dpr: number): void {
    this.dpr = dpr;
    this.w = Math.max(1, Math.round(cssW * dpr));
    this.h = Math.max(1, Math.round(cssH * dpr));
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.f = Math.min(0.84 * this.w, 0.75 * this.h);
    this.horizon = Math.max(this.h * 0.22, this.h * 0.8 - (CAM_H * this.f) / BEHIND);
    this.skies.clear();
    this.vignette = null;
  }

  private sky(i: number): HTMLCanvasElement {
    let s = this.skies.get(i);
    if (!s) {
      s = paintSky(PALETTES[i] as Palette, i, this.w, this.h, this.horizon);
      this.skies.set(i, s);
    }
    return s;
  }

  /** Prépare les ciels à l'avance (évite un à-coup au changement de quartier). */
  warm(): void {
    for (let i = 0; i < PALETTES.length; i++) this.sky(i);
  }

  private proj(x: number, y: number, z: number): Proj | null {
    const dz = z - this.camZ;
    if (dz < 0.25) return null;
    const s = this.f / dz;
    return { x: this.w / 2 + (x - this.camX) * s, y: this.horizon + (this.camY - y) * s, s, dz };
  }

  private fog(c: RGB, dz: number): RGB {
    const k = Math.min(1, Math.max(0, (dz - 12) / (FAR - 12))) ** 1.25;
    return mixRGB(c, this.fr.brume, k * 0.92);
  }

  private computeFrame(dist: number): { a: number; b: number; t: number } {
    const bl = biomeBlend(dist, RULES.biomeLength);
    const A = PALETTES[bl.a] as Palette;
    const B = PALETTES[bl.b] as Palette;
    const m = (k: keyof Palette): RGB => mixRGB(rgb(A[k] as string), rgb(B[k] as string), bl.t);
    const m2 = (k: 'tissu' | 'lanterne', i: 0 | 1): RGB => mixRGB(rgb(A[k][i]), rgb(B[k][i]), bl.t);
    this.fr = {
      ardoise: m('ardoise'), ardoise2: m('ardoise2'), joint: m('joint'), facade: m('facade'), facade2: m('facade2'), toit: m('toit'),
      fenetre: m('fenetre'), brume: m('brume'), brique: m('brique'), bois: m('bois'), metal: m('metal'),
      tissuA: m2('tissu', 0), tissuB: m2('tissu', 1), lanterneA: m2('lanterne', 0), lanterneB: m2('lanterne', 1), accent: m('accent'),
    };
    return bl;
  }

  /** Dessine une image complète de la course. */
  draw(run: Run, dt: number): void {
    const g = this.g;
    this.t += dt;
    const p = run.player;
    this.nuit = run.cfg.modifiers.includes('nuit');
    const bl = this.computeFrame(p.z);
    this.camZ = p.z - BEHIND;
    this.camX += (p.x * 0.55 - this.camX) * Math.min(1, dt * 10);
    const cibleY = CAM_H + (p.flying ? p.y * 0.75 : Math.max(0, p.y) * 0.55);
    this.camY += (cibleY - this.camY) * Math.min(1, dt * 6);

    g.save();
    if (this.shake > 0) {
      const a = this.shake * 14 * this.dpr;
      g.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a);
      this.shake = Math.max(0, this.shake - dt * 2.5);
    }
    if (this.impactAge >= 0) this.impactAge += dt;
    if (this.departAge >= 0) this.departAge = this.departAge + dt > 3 ? -1 : this.departAge + dt;
    const impact = impactChute(this.impactAge);
    if (impact.zoom !== 1 && !this.reduit) {
      const pp = this.proj(p.x, Math.max(0, p.y) + 1, p.z);
      if (pp) {
        g.translate(pp.x, pp.y);
        g.scale(impact.zoom, impact.zoom);
        g.translate(-pp.x, -pp.y);
      }
    }

    // Ciel, avec fondu entre quartiers.
    const ox = -this.camX * 4 * this.dpr;
    const skyY = (this.camY - CAM_H) * 6 * this.dpr;
    g.drawImage(this.sky(bl.a), ox - 8 * this.dpr, skyY, this.w + 16 * this.dpr, this.h);
    if (bl.t > 0) {
      g.globalAlpha = bl.t;
      g.drawImage(this.sky(bl.b), ox - 8 * this.dpr, skyY, this.w + 16 * this.dpr, this.h);
      g.globalAlpha = 1;
    }

    const gaps = run.obstacles.filter((o) => o.kind === 'trou' && o.z + o.len > this.camZ && o.z < this.camZ + FAR);
    this.drawStreetLights(gaps, p.z);
    // Les immeubles voisins d'abord : notre toit masque leur partie basse.
    this.items.length = 0;
    this.queueNeighbours();
    this.items.sort((a, b) => b.z - a.z);
    for (const it of this.items) it.draw();
    this.drawRoad(gaps);

    // Liste peinte du plus loin au plus proche.
    this.items.length = 0;
    this.queueLanterns();
    this.queueJalons(dt);
    for (const o of run.obstacles) {
      if (o.z > this.camZ + FAR || o.z + o.len < this.camZ + 0.5) continue;
      if (o.kind === 'trou') this.items.push({ z: o.z + o.len, draw: () => this.drawGapWall(o) });
      else if (!o.broken) this.items.push({ z: o.z, draw: () => this.drawObstacle(o) });
    }
    for (const c of run.pickups) {
      if (c.taken || c.z < this.camZ + 1 || c.z > this.camZ + FAR * 0.8) continue;
      this.items.push({ z: c.z, draw: () => this.drawPickup(c.kind, c.x, c.y, c.z, c.id) });
    }
    this.queuePigeons(run);
    this.items.push({ z: p.z + 0.01, draw: () => this.drawPlayer(run) });
    this.items.sort((a, b) => b.z - a.z);
    for (const it of this.items) it.draw();

    // Nuit sans lune : la ville s'éteint.
    if (this.nuit) {
      g.fillStyle = 'rgba(6,6,30,0.42)';
      g.fillRect(-20, -20, this.w + 40, this.h + 40);
    }

    this.particles.update(dt);
    this.particles.draw(g);
    this.drawBrume(run);
    const vit = this.reduit && run.fugueT <= 0 ? 0 : intensiteVitesse(run.over ? PHYS.speedMin : run.speed, run.fugueT, this.departAge);
    if (vit > 0.01 && !run.over) this.drawSpeedLines(vit, run.fugueT > 0);
    this.drawVignette();
    if (impact.gris > 0) {
      g.globalCompositeOperation = 'saturation';
      g.fillStyle = `rgba(128,128,128,${impact.gris.toFixed(2)})`;
      g.fillRect(-40, -40, this.w + 80, this.h + 80);
      g.globalCompositeOperation = 'source-over';
    }
    if (impact.voile > 0) this.drawImpact(run, impact.voile);
    if (this.flash > 0) {
      g.fillStyle = `rgba(255,245,230,${Math.min(0.8, this.flash).toFixed(2)})`;
      g.fillRect(-20, -20, this.w + 40, this.h + 40);
      this.flash = Math.max(0, this.flash - dt * 3);
    }
    g.restore();
  }

  /** Pigeons d'Ombrelune : posés sur le toit devant, ils s'envolent au passage du messager. */
  private queuePigeons(run: Run): void {
    const pz = run.player.z;
    for (const nu of nuees(run.cfg.seed, this.camZ - 4, this.camZ + FAR * 0.6)) {
      for (let i = 0; i < nu.n; i++) {
        const o = oiseau(nu, i, pz, this.t);
        if (o.y > 22 || o.z < this.camZ + 0.6) continue;
        this.items.push({ z: o.z, draw: () => this.drawPigeon(o) });
      }
    }
  }

  private drawPigeon(o: Oiseau): void {
    const pr = this.proj(o.x, o.y, o.z);
    if (!pr) return;
    const u = 0.5 * pr.s;
    if (u < 0.6) return;
    const g = this.g;
    const corps = css(this.fog(PIGEON, pr.dz));
    const sombre = css(this.fog(PIGEON_AILE, pr.dz));
    const gorge = css(this.fog(PIGEON_GORGE, pr.dz));
    g.save();
    g.translate(pr.x, pr.y);
    if (!o.vole) {
      // Posé : corps rond, tête qui picore, queue sombre.
      g.fillStyle = 'rgba(10,6,24,0.25)';
      g.beginPath();
      g.ellipse(0, 0, u * 0.7, u * 0.2, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = sombre;
      g.beginPath();
      g.ellipse(-u * 0.15 * o.cote, -u * 0.25, u * 0.55, u * 0.18, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = corps;
      g.beginPath();
      g.ellipse(0, -u * 0.45, u * 0.5, u * 0.38, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = gorge;
      g.beginPath();
      g.arc(u * 0.32 * o.cote, -u * (0.78 - o.y * 6), u * 0.2, 0, Math.PI * 2);
      g.fill();
    } else {
      // En vol : ailes qui battent, vu de dessous ou de derrière.
      const a = o.aile;
      const env = u * 1.35;
      g.rotate(o.cote * 0.18);
      g.fillStyle = sombre;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(0, -u * 0.1);
        g.quadraticCurveTo(s * env * 0.5, -u * 0.25 - a * u * 0.9, s * env, -a * u * 0.75);
        g.quadraticCurveTo(s * env * 0.55, u * 0.2, 0, u * 0.15);
        g.fill();
      }
      g.fillStyle = corps;
      g.beginPath();
      g.ellipse(0, 0, u * 0.28, u * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = gorge;
      g.beginPath();
      g.arc(0, -u * 0.38, u * 0.17, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  private drawStreetLights(gaps: Obstacle[], pz: number): void {
    // Lueurs des rues, tout en bas, visibles à travers les trous.
    const g = this.g;
    for (const o of gaps) {
      for (let i = 0; i < 6; i++) {
        const z = o.z + o.len * ((i + 0.5) / 6);
        const pr = this.proj(((hash(`${o.id}-${i}`) % 100) / 100 - 0.5) * 5, -16, z + 6);
        if (!pr) continue;
        const r = Math.max(1, 0.5 * pr.s);
        g.fillStyle = css(this.fr.fenetre, 0.7);
        g.beginPath();
        g.arc(pr.x, pr.y, r, 0, Math.PI * 2);
        g.fill();
      }
    }
    void pz;
  }

  private drawRoad(gaps: Obstacle[]): void {
    const g = this.g;
    const z0 = Math.floor((this.camZ + 0.3) / SEG) * SEG;
    const zEnd = this.camZ + FAR;
    for (let z = zEnd - ((zEnd - z0) % SEG); z >= z0; z -= SEG) {
      const idx = Math.round(z / SEG);
      let pieces: Array<[number, number]> = [[Math.max(z, this.camZ + 0.3), z + SEG]];
      for (const o of gaps) {
        const next: Array<[number, number]> = [];
        for (const [a, b] of pieces) {
          if (o.z >= b || o.z + o.len <= a) next.push([a, b]);
          else {
            if (o.z > a) next.push([a, o.z]);
            if (o.z + o.len < b) next.push([o.z + o.len, b]);
          }
        }
        pieces = next;
      }
      for (const [a, b] of pieces) {
        const n0 = this.proj(-ROAD_HALF, 0, a);
        const n1 = this.proj(ROAD_HALF, 0, a);
        const f0 = this.proj(-ROAD_HALF, 0, b);
        const f1 = this.proj(ROAD_HALF, 0, b);
        if (!n0 || !n1 || !f0 || !f1) continue;
        const base = idx % 2 === 0 ? this.fr.ardoise : this.fr.ardoise2;
        g.fillStyle = css(this.fog(base, n0.dz));
        g.beginPath();
        g.moveTo(n0.x, n0.y + 0.5);
        g.lineTo(n1.x, n1.y + 0.5);
        g.lineTo(f1.x, f1.y);
        g.lineTo(f0.x, f0.y);
        g.closePath();
        g.fill();
        // Corniche de bord de toit.
        const corniche = css(this.fog(shade(this.fr.joint, -0.15), n0.dz));
        for (const sx of [-1, 1]) {
          const e0 = this.proj(sx * ROAD_HALF, 0.22, a);
          const e1 = this.proj(sx * ROAD_HALF, 0.22, b);
          const e2 = this.proj(sx * (ROAD_HALF + 0.35), 0.22, b);
          const e3 = this.proj(sx * (ROAD_HALF + 0.35), 0.22, a);
          const d0 = this.proj(sx * (ROAD_HALF + 0.35), -0.5, a);
          if (!e0 || !e1 || !e2 || !e3 || !d0) continue;
          g.fillStyle = corniche;
          g.beginPath();
          g.moveTo(e0.x, e0.y);
          g.lineTo(e1.x, e1.y);
          g.lineTo(e2.x, e2.y);
          g.lineTo(e3.x, e3.y);
          g.closePath();
          g.fill();
          g.fillStyle = css(this.fog(shade(this.fr.facade2, -0.2), n0.dz));
          g.fillRect(Math.min(e3.x, d0.x) - 0.5, e3.y, Math.abs(e3.x - d0.x) + 1 || 1, d0.y - e3.y);
        }
        // Rangée de tuiles.
        if (n0.dz < 70) {
          g.strokeStyle = css(this.fog(shade(base, -0.25), n0.dz), 0.8);
          g.lineWidth = Math.max(1, 0.03 * n0.s);
          g.beginPath();
          g.moveTo(n0.x, n0.y);
          g.lineTo(n1.x, n1.y);
          g.stroke();
          if (this.detail === 'haute' && n0.dz < 40) {
            // Tuiles décalées d'une rangée à l'autre.
            const dec = idx % 2 === 0 ? 0 : 0.55;
            g.beginPath();
            for (let x = -ROAD_HALF + dec; x < ROAD_HALF; x += 1.1) {
              const t0 = this.proj(x, 0, a);
              const t1 = this.proj(x, 0, Math.min(b, a + SEG * 0.5));
              if (!t0 || !t1) continue;
              g.moveTo(t0.x, t0.y);
              g.lineTo(t1.x, t1.y);
            }
            g.stroke();
          }
        }
        // Joints de zinc entre couloirs.
        g.strokeStyle = css(this.fog(this.fr.joint, n0.dz), 0.55);
        g.lineWidth = Math.max(1, 0.06 * n0.s);
        g.beginPath();
        for (const lx of [-PHYS.laneWidth / 2, PHYS.laneWidth / 2]) {
          const j0 = this.proj(lx, 0, a);
          const j1 = this.proj(lx, 0, b);
          if (!j0 || !j1) continue;
          g.moveTo(j0.x, j0.y);
          g.lineTo(j1.x, j1.y);
        }
        g.stroke();
      }
    }
  }

  /** Mur d'en face, au bout d'un trou : la façade de l'immeuble suivant. */
  private drawGapWall(o: Obstacle): void {
    const z = o.z + o.len;
    const tl = this.proj(-ROAD_HALF - 0.35, 0.22, z);
    const br = this.proj(ROAD_HALF + 0.35, -14, z);
    if (!tl || !br) return;
    const g = this.g;
    const grad = g.createLinearGradient(0, tl.y, 0, br.y);
    grad.addColorStop(0, css(this.fog(this.fr.facade, tl.dz)));
    grad.addColorStop(1, css(this.fog(this.fr.brume, 0), 1));
    g.fillStyle = grad;
    g.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
    g.fillStyle = css(this.fog(this.fr.joint, tl.dz));
    g.fillRect(tl.x, tl.y, br.x - tl.x, Math.max(1, 0.25 * tl.s));
    // Fenêtres.
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if ((hash(`${o.id}-${r}-${c}`) & 3) === 0) continue;
        const wx = -2.7 + c * 1.8;
        const wy = -1.6 - r * 2.6;
        const a = this.proj(wx, wy, z);
        if (!a) continue;
        g.fillStyle = css(this.fog(this.fr.fenetre, a.dz), 0.85);
        g.fillRect(a.x, a.y, 0.7 * a.s, 1.1 * a.s);
      }
    }
  }

  private queueNeighbours(): void {
    const k0 = Math.floor(this.camZ / 9);
    const k1 = Math.floor((this.camZ + FAR) / 9);
    for (let k = k0; k <= k1; k++) {
      for (const side of [-1, 1]) {
        const hsh = hash(`v${k}${side}`);
        if ((hsh & 7) === 0) continue;
        const z = k * 9 + ((hsh >> 3) & 3);
        const longueur = 5 + ((hsh >> 5) & 3);
        const haut = -5 + ((hsh >> 7) % 9);
        const x0 = ROAD_HALF + 1.6 + ((hsh >> 11) & 3) * 0.6;
        const large = 5 + ((hsh >> 13) & 3) * 1.5;
        const style = (hsh >> 15) & 3;
        this.items.push({ z: z + longueur, draw: () => this.drawNeighbour(side, x0, large, haut, z, longueur, style, hsh) });
      }
    }
  }

  private drawNeighbour(side: number, x0: number, large: number, top: number, z: number, len: number, style: number, hsh: number): void {
    const g = this.g;
    const xa = side * x0;
    const xb = side * (x0 + large);
    const bas = -18;
    const n = this.proj(0, 0, z);
    if (!n) return;
    const facade = (hsh & 16) ? this.fr.facade : this.fr.facade2;
    const front = css(this.fog(facade, n.dz));
    const cote = css(this.fog(shade(facade, -0.22), n.dz));
    // Face intérieure (côté rue).
    const i0 = this.proj(xa, top, z);
    const i1 = this.proj(xa, top, z + len);
    const i2 = this.proj(xa, bas, z + len);
    const i3 = this.proj(xa, bas, z);
    if (i0 && i1 && i2 && i3) {
      g.fillStyle = cote;
      g.beginPath();
      g.moveTo(i0.x, i0.y);
      g.lineTo(i1.x, i1.y);
      g.lineTo(i2.x, i2.y);
      g.lineTo(i3.x, i3.y);
      g.closePath();
      g.fill();
    }
    // Façade.
    const a = this.proj(Math.min(xa, xb), top, z);
    const b = this.proj(Math.max(xa, xb), bas, z);
    if (!a || !b) return;
    g.fillStyle = front;
    g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    // Toit.
    const toit = css(this.fog(this.fr.toit, n.dz));
    if (style < 2) {
      // Pignon.
      const pk = this.proj((xa + xb) / 2, top + large * 0.45, z);
      if (pk) {
        g.fillStyle = toit;
        g.beginPath();
        g.moveTo(a.x - 0.2 * a.s, a.y);
        g.lineTo(pk.x, pk.y);
        g.lineTo(b.x + 0.2 * a.s, a.y);
        g.closePath();
        g.fill();
        const pk2 = this.proj((xa + xb) / 2, top + large * 0.45, z + len);
        const e2 = this.proj(xa, top, z + len);
        if (pk2 && e2) {
          g.fillStyle = css(this.fog(shade(this.fr.toit, 0.12), n.dz));
          g.beginPath();
          g.moveTo(side < 0 ? b.x : a.x, a.y);
          g.lineTo(pk.x, pk.y);
          g.lineTo(pk2.x, pk2.y);
          g.lineTo(e2.x, e2.y);
          g.closePath();
          g.fill();
        }
      }
    } else {
      // Toit plat, cheminée et rebord.
      g.fillStyle = toit;
      g.fillRect(a.x - 0.15 * a.s, a.y - 0.3 * a.s, b.x - a.x + 0.3 * a.s, 0.3 * a.s);
      const cx = xa + side * large * 0.7;
      const c0 = this.proj(cx - 0.5, top + 2, z + 1);
      const c1 = this.proj(cx + 0.5, top, z + 1);
      if (c0 && c1) {
        g.fillStyle = css(this.fog(this.fr.brique, c0.dz));
        g.fillRect(c0.x, c0.y, c1.x - c0.x, c1.y - c0.y);
      }
    }
    // Fenêtres allumées.
    if (n.dz < 110) {
      const lum = css(this.fog(this.fr.fenetre, n.dz), this.nuit ? 1 : 0.9);
      const off = css(this.fog(shade(facade, -0.35), n.dz));
      const cols = Math.max(2, Math.floor(large / 1.6));
      for (let r = 0; r < 5; r++) {
        const wy = top - 1.4 - r * 2.4;
        if (wy < -14) break;
        for (let c = 0; c < cols; c++) {
          const wx = Math.min(xa, xb) + 0.6 + c * (large - 1.2) / cols;
          const p0 = this.proj(wx, wy, z);
          if (!p0) continue;
          const on = ((hsh >> ((r * 3 + c) % 24)) & 1) === 1;
          g.fillStyle = on ? lum : off;
          g.fillRect(p0.x, p0.y, 0.65 * p0.s, 1.0 * p0.s);
        }
      }
    }
  }

  /** Banderoles « par avion » tous les 100 m, et banderole rouge du record. */
  private queueJalons(dt: number): void {
    if (this.passage) this.passage.age += dt;
    const liste = jalons(this.camZ + 0.3, this.camZ + FAR * 0.9, this.recordDistance);
    this.jalonsDessines = liste.length;
    for (const j of liste) this.items.push({ z: j.z, draw: () => this.drawJalon(j) });
  }

  private drawJalon(j: Jalon): void {
    const g = this.g;
    const X = ROAD_HALF + 0.15;
    const pl = this.proj(-X, 0, j.z);
    const pr = this.proj(X, 0, j.z);
    const hl = this.proj(-X, 5.5, j.z);
    if (!pl || !pr || !hl) return;
    const s = pl.s;
    const dz = pl.dz;
    const passe = this.passage && this.passage.z === j.z ? this.passage.age : -1;
    // Poteaux.
    g.strokeStyle = css(this.fog(shade(this.fr.toit, -0.35), dz));
    g.lineWidth = Math.max(1, 0.16 * s);
    g.beginPath();
    g.moveTo(pl.x, pl.y);
    g.lineTo(hl.x, hl.y);
    g.moveTo(pr.x, pr.y);
    g.lineTo(pr.x, hl.y);
    g.stroke();
    const A = 2.85;
    const haut = 5.15;
    const bas = 3.95;
    const tl = this.proj(-A, haut, j.z);
    const br = this.proj(A, bas, j.z);
    if (!tl || !br) return;
    const fond: RGB = j.record ? [200, 52, 58] : [246, 238, 219];
    const encre: RGB = j.record ? [255, 244, 222] : [46, 37, 80];
    const W = br.x - tl.x;
    const H = br.y - tl.y;
    const ond = flotte(this.t + j.z * 0.01, passe);
    g.save();
    g.translate(tl.x, tl.y);
    if (j.record && passe >= 0) {
      // Record franchi : la banderole a éclaté en confettis, il ne reste que les poteaux.
      g.restore();
      return;
    }
    // Toile qui ondule : bord bas en vague.
    g.fillStyle = 'rgba(10,6,24,0.22)';
    g.fillRect(W * 0.03, H * 0.12, W, H);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(W, 0);
    const n = 6;
    for (let i = n; i >= 0; i--) {
      const u = i / n;
      g.lineTo(W * u, H + Math.sin(u * 9 + this.t * 4) * H * 0.06 + ond * H * Math.sin(u * Math.PI));
    }
    g.closePath();
    g.fillStyle = css(this.fog(fond, dz));
    g.fill();
    // Liseré « par avion » : losanges rouges et bleus en haut et en bas.
    if (!j.record && W > 40) {
      const b = Math.max(1.5, H * 0.12);
      const pas = b * 2.4;
      for (let x = 0, i = 0; x < W - pas * 0.5; x += pas, i++) {
        g.fillStyle = css(this.fog(i % 2 ? [58, 53, 119] : [224, 82, 74], dz));
        for (const y of [0, H - b]) {
          g.beginPath();
          g.moveTo(x + b * 0.6, y);
          g.lineTo(x + pas * 0.5 + b * 0.6, y);
          g.lineTo(x + pas * 0.5, y + b);
          g.lineTo(x, y + b);
          g.closePath();
          g.fill();
        }
      }
    }
    // Inscription.
    const taille = H * 0.5;
    if (taille >= 6) {
      g.fillStyle = css(this.fog(encre, dz));
      g.font = `800 ${taille.toFixed(1)}px "Baloo 2", system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const cx = W / 2;
      const cy = H * 0.53 + ond * H * 0.5;
      if (j.record) {
        // Couronne devant le mot « Record ».
        const tw = g.measureText(j.texte).width;
        const c = taille * 0.42;
        const x0 = cx - tw / 2 - c * 1.6;
        g.beginPath();
        g.moveTo(x0 - c, cy + c * 0.6);
        g.lineTo(x0 - c, cy - c * 0.5);
        g.lineTo(x0 - c * 0.5, cy);
        g.lineTo(x0, cy - c * 0.8);
        g.lineTo(x0 + c * 0.5, cy);
        g.lineTo(x0 + c, cy - c * 0.5);
        g.lineTo(x0 + c, cy + c * 0.6);
        g.closePath();
        g.fill();
        g.fillText(j.texte, cx + c * 0.6, cy);
      } else g.fillText(j.texte, cx, cy);
    }
    g.restore();
  }

  private queueLanterns(): void {
    const k0 = Math.ceil((this.camZ + 9) / 26);
    const k1 = Math.floor((this.camZ + FAR * 0.85) / 26);
    for (let k = k0; k <= k1; k++) {
      const z = k * 26;
      this.items.push({ z, draw: () => this.drawLanternString(z, k) });
    }
  }

  private drawLanternString(z: number, k: number): void {
    const g = this.g;
    const l = this.proj(-ROAD_HALF - 0.2, 0, z);
    const r = this.proj(ROAD_HALF + 0.2, 0, z);
    const lt = this.proj(-ROAD_HALF - 0.2, 4.9, z);
    const rt = this.proj(ROAD_HALF + 0.2, 4.9, z);
    if (!l || !r || !lt || !rt) return;
    const poteau = css(this.fog(shade(this.fr.toit, -0.3), l.dz));
    g.strokeStyle = poteau;
    g.lineWidth = Math.max(1, 0.14 * l.s);
    g.beginPath();
    g.moveTo(l.x, l.y);
    g.lineTo(lt.x, lt.y);
    g.moveTo(r.x, r.y);
    g.lineTo(rt.x, rt.y);
    g.stroke();
    const mid = this.proj(0, 4.2, z);
    if (!mid) return;
    g.lineWidth = Math.max(1, 0.03 * l.s);
    g.beginPath();
    g.moveTo(lt.x, lt.y);
    g.quadraticCurveTo(mid.x, mid.y + (mid.y - lt.y), rt.x, rt.y);
    g.stroke();
    const n = 5;
    for (let i = 1; i < n; i++) {
      const u = i / n;
      const x = -ROAD_HALF + u * ROAD_HALF * 2;
      const y = 4.9 - 1.4 * (1 - (2 * u - 1) ** 2) + Math.sin(this.t * 2 + i + k) * 0.05;
      const pr = this.proj(x, y - 0.35, z);
      if (!pr) continue;
      const col = i % 2 ? this.fr.lanterneA : this.fr.lanterneB;
      const rad = 0.28 * pr.s;
      if (pr.dz < 90) {
        const glow = (this.nuit ? 9 : 5.5) * rad;
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.55 * (1 - pr.dz / 100);
        g.drawImage(this.sprites.halo, pr.x - glow, pr.y - glow, glow * 2, glow * 2);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
      }
      g.fillStyle = css(this.fog(col, pr.dz * 0.6));
      g.beginPath();
      g.ellipse(pr.x, pr.y, rad * 0.8, rad, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = css(this.fog(shade(col, 0.5), pr.dz * 0.6));
      g.beginPath();
      g.ellipse(pr.x - rad * 0.2, pr.y - rad * 0.2, rad * 0.3, rad * 0.45, 0, 0, Math.PI * 2);
      g.fill();
    }
  }

  /** Boîte en perspective : faces visibles seulement, la face avant en dernier. */
  private box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, front: RGB, side: RGB, top: RGB): { fx: number; fy: number; fw: number; fh: number; s: number; dz: number } | null {
    const g = this.g;
    const zf = Math.max(z0, this.camZ + 0.3);
    const a = this.proj(x0, y1, zf);
    const b = this.proj(x1, y0, zf);
    const c = this.proj(x0, y1, z1);
    const d = this.proj(x1, y0, z1);
    if (!a || !b || !c || !d) return null;
    const dz = a.dz;
    const sideC = css(this.fog(side, dz));
    // Côtés.
    if (this.camX < x0) {
      g.fillStyle = sideC;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(c.x, c.y);
      g.lineTo(c.x, d.y);
      g.lineTo(a.x, b.y);
      g.closePath();
      g.fill();
    } else if (this.camX > x1) {
      g.fillStyle = sideC;
      g.beginPath();
      g.moveTo(b.x, a.y);
      g.lineTo(d.x, c.y);
      g.lineTo(d.x, d.y);
      g.lineTo(b.x, b.y);
      g.closePath();
      g.fill();
    }
    // Dessus.
    if (y1 < this.camY) {
      g.fillStyle = css(this.fog(top, dz));
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, a.y);
      g.lineTo(d.x, c.y);
      g.lineTo(c.x, c.y);
      g.closePath();
      g.fill();
    }
    if (z0 >= this.camZ + 0.3) {
      g.fillStyle = css(this.fog(front, dz));
      g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    }
    return { fx: a.x, fy: a.y, fw: b.x - a.x, fh: b.y - a.y, s: a.s, dz };
  }

  private drawObstacle(o: Obstacle): void {
    const g = this.g;
    const cx = laneX(o.lane);
    const hw = 0.95;
    const fr = this.fr;
    switch (o.kind) {
      case 'cheminee': {
        const brique = fr.brique;
        const r = this.box(cx - 0.85, cx + 0.85, 0, o.height - 0.25, o.z, o.z + o.len, brique, shade(brique, -0.3), shade(brique, 0.1));
        if (!r) return;
        if (r.dz < 60) {
          g.strokeStyle = css(this.fog(shade(brique, -0.4), r.dz), 0.7);
          g.lineWidth = Math.max(1, 0.04 * r.s);
          g.beginPath();
          const rows = 9;
          for (let i = 1; i < rows; i++) {
            const y = r.fy + (r.fh * i) / rows;
            g.moveTo(r.fx, y);
            g.lineTo(r.fx + r.fw, y);
            for (let j = 0; j < 3; j++) {
              const x = r.fx + r.fw * ((j + (i % 2 ? 0.5 : 0.17)) / 3);
              g.moveTo(x, y);
              g.lineTo(x, y + r.fh / rows);
            }
          }
          g.stroke();
          // Lumière chaude sur l'arête.
          g.fillStyle = css(this.fog(fr.accent, r.dz), 0.25);
          g.fillRect(r.fx, r.fy, r.fw * 0.12, r.fh);
        }
        const cap = this.box(cx - 1.0, cx + 1.0, o.height - 0.3, o.height, o.z - 0.1, o.z + o.len + 0.1, shade(fr.joint, -0.2), shade(fr.joint, -0.45), shade(fr.joint, 0.1));
        if (cap) {
          for (const dx of [-0.42, 0.42]) this.box(cx + dx - 0.2, cx + dx + 0.2, o.height, o.height + 0.55, o.z + 0.4, o.z + 0.8, fr.brique, shade(fr.brique, -0.3), shade(fr.brique, -0.5));
          if (r.dz < 70 && Math.random() < 0.08 * this.particles.densite) {
            const t = this.proj(cx + (Math.random() < 0.5 ? -0.42 : 0.42), o.height + 0.7, o.z + 0.6);
            if (t) this.particles.emit('fumee', t.x, t.y, 1, { color: css(shade(fr.brume, 0.4)), speed: 8 * this.dpr, size: 0.25 * t.s, life: 1.2, up: 20 * this.dpr });
          }
        }
        return;
      }
      case 'muret': {
        const pierre = mixRGB(fr.facade2, fr.joint, 0.35);
        const r = this.box(cx - hw, cx + hw, 0, 0.62, o.z, o.z + o.len, pierre, shade(pierre, -0.3), shade(pierre, 0.15));
        if (!r) return;
        // Balustres et main courante en cuivre.
        const top = this.proj(cx - hw, o.height, o.z);
        if (!top) return;
        g.fillStyle = css(this.fog(shade(fr.toit, -0.4), r.dz));
        const nb = 5;
        for (let i = 0; i < nb; i++) {
          const x = r.fx + (r.fw * (i + 0.5)) / nb;
          g.fillRect(x - 0.05 * r.s, top.y, 0.1 * r.s, r.fy - top.y);
        }
        this.box(cx - hw - 0.05, cx + hw + 0.05, o.height - 0.12, o.height, o.z - 0.05, o.z + o.len + 0.05, fr.metal, shade(fr.metal, -0.3), shade(fr.metal, 0.35));
        // Bandes d'alerte peintes.
        g.fillStyle = css(this.fog(fr.accent, r.dz), 0.85);
        g.fillRect(r.fx, r.fy + r.fh * 0.35, r.fw, r.fh * 0.18);
        return;
      }
      case 'banniere': {
        const pole = shade(fr.toit, -0.35);
        for (const dx of [-1.0, 1.0]) this.box(cx + dx - 0.06, cx + dx + 0.06, 0, 3.4, o.z, o.z + 0.12, pole, pole, pole);
        const tl = this.proj(cx - 0.98, 2.45, o.z);
        const br = this.proj(cx + 0.98, o.bottom, o.z);
        const rope = this.proj(cx - 1.0, 3.3, o.z);
        const rope2 = this.proj(cx + 1.0, 3.3, o.z);
        if (!tl || !br || !rope || !rope2) return;
        g.strokeStyle = css(this.fog(shade(fr.toit, -0.3), tl.dz));
        g.lineWidth = Math.max(1, 0.035 * tl.s);
        g.beginPath();
        g.moveTo(rope.x, rope.y);
        g.lineTo(rope2.x, rope2.y);
        g.moveTo(rope.x + (tl.x - rope.x) * 0.3, rope.y);
        g.lineTo(tl.x + 0.1 * tl.s, tl.y);
        g.moveTo(rope2.x - (rope2.x - br.x) * 0.3, rope2.y);
        g.lineTo(br.x - 0.1 * tl.s, tl.y);
        g.stroke();
        const w = br.x - tl.x;
        const h = br.y - tl.y;
        const onde = Math.sin(this.t * 6 + o.id) * 0.04;
        g.fillStyle = css(this.fog(o.look % 2 ? fr.tissuA : fr.tissuB, tl.dz));
        g.beginPath();
        g.moveTo(tl.x, tl.y);
        g.lineTo(tl.x + w, tl.y);
        g.lineTo(tl.x + w, tl.y + h * (0.86 + onde));
        for (let i = 4; i >= 0; i--) {
          const x = tl.x + (w * i) / 4;
          g.lineTo(x + w / 8, tl.y + h * (1 - onde));
          g.lineTo(x, tl.y + h * (0.86 + onde));
        }
        g.closePath();
        g.fill();
        g.fillStyle = css(this.fog(o.look % 2 ? fr.tissuB : fr.tissuA, tl.dz));
        g.fillRect(tl.x, tl.y + h * 0.12, w, h * 0.1);
        // Emblème : une plume.
        if (tl.dz < 60) {
          g.save();
          g.translate(tl.x + w / 2, tl.y + h * 0.52);
          g.globalAlpha = 0.9;
          g.drawImage(this.sprites.plume, -h * 0.25, -h * 0.25, h * 0.5, h * 0.5);
          g.restore();
        }
        return;
      }
      case 'caisses': {
        const bois = fr.bois;
        const r = this.box(cx - hw, cx + hw, 0, o.height, o.z, o.z + o.len, bois, shade(bois, -0.32), shade(bois, 0.2));
        if (!r || r.dz > 80) return;
        g.strokeStyle = css(this.fog(shade(bois, -0.45), r.dz));
        g.lineWidth = Math.max(1, 0.06 * r.s);
        g.strokeRect(r.fx + 0.06 * r.s, r.fy + 0.06 * r.s, r.fw - 0.12 * r.s, r.fh - 0.12 * r.s);
        g.beginPath();
        g.moveTo(r.fx + 0.06 * r.s, r.fy + 0.06 * r.s);
        g.lineTo(r.fx + r.fw - 0.06 * r.s, r.fy + r.fh - 0.06 * r.s);
        g.moveTo(r.fx + r.fw / 2, r.fy);
        g.lineTo(r.fx + r.fw / 2, r.fy + r.fh);
        g.stroke();
        // Étiquette de messagerie.
        g.fillStyle = css(this.fog(fr.tissuB, r.dz), 0.9);
        g.fillRect(r.fx + r.fw * 0.12, r.fy + r.fh * 0.6, r.fw * 0.26, r.fh * 0.22);
        // Planches du dessus.
        g.strokeStyle = css(this.fog(shade(bois, -0.2), r.dz), 0.8);
        g.beginPath();
        for (let z = o.z + 1.5; z < o.z + o.len; z += 1.5) {
          const p0 = this.proj(cx - hw, o.height, z);
          const p1 = this.proj(cx + hw, o.height, z);
          if (!p0 || !p1) continue;
          g.moveTo(p0.x, p0.y);
          g.lineTo(p1.x, p1.y);
        }
        g.stroke();
        return;
      }
      case 'rampe': {
        const bois = shade(fr.bois, 0.1);
        const a = this.proj(cx - hw, 0, Math.max(o.z, this.camZ + 0.3));
        const b = this.proj(cx + hw, 0, Math.max(o.z, this.camZ + 0.3));
        const c = this.proj(cx + hw, o.height, o.z + o.len);
        const d = this.proj(cx - hw, o.height, o.z + o.len);
        if (!a || !b || !c || !d) return;
        // Flanc visible.
        const flanc = this.camX < cx - hw ? -1 : this.camX > cx + hw ? 1 : 0;
        if (flanc !== 0) {
          const e = this.proj(cx + flanc * hw, 0, o.z + o.len);
          if (e) {
            g.fillStyle = css(this.fog(shade(bois, -0.35), a.dz));
            g.beginPath();
            g.moveTo(flanc < 0 ? a.x : b.x, a.y);
            g.lineTo(flanc < 0 ? d.x : c.x, d.y);
            g.lineTo(e.x, e.y);
            g.closePath();
            g.fill();
          }
        }
        g.fillStyle = css(this.fog(bois, a.dz));
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.lineTo(c.x, c.y);
        g.lineTo(d.x, d.y);
        g.closePath();
        g.fill();
        g.strokeStyle = css(this.fog(shade(bois, -0.35), a.dz));
        g.lineWidth = Math.max(1, 0.04 * a.s);
        g.beginPath();
        for (let i = 1; i < 6; i++) {
          const u = i / 6;
          const p0 = this.proj(cx - hw, o.height * u, o.z + o.len * u);
          const p1 = this.proj(cx + hw, o.height * u, o.z + o.len * u);
          if (!p0 || !p1) continue;
          g.moveTo(p0.x, p0.y);
          g.lineTo(p1.x, p1.y);
        }
        g.stroke();
        return;
      }
      case 'palissade': {
        const verre = (hash(`p${o.id}`) & 1) === 1;
        const col = verre ? mixRGB(fr.joint, fr.fenetre, 0.25) : shade(fr.bois, -0.1);
        const r = this.box(cx - 0.9, cx + 0.9, 0, o.height, o.z, o.z + o.len, col, shade(col, -0.18), shade(col, 0.2));
        if (!r || r.dz > 90) return;
        // Lattes ou montants de serre sur le flanc visible.
        const xs = this.camX < cx ? cx - 0.9 : cx + 0.9;
        g.strokeStyle = css(this.fog(shade(col, -0.45), r.dz), 0.8);
        g.lineWidth = Math.max(1, 0.05 * r.s);
        g.beginPath();
        for (let z = o.z; z <= o.z + o.len; z += verre ? 2 : 0.8) {
          const p0 = this.proj(xs, 0, z);
          const p1 = this.proj(xs, o.height, z);
          if (!p0 || !p1) continue;
          g.moveTo(p0.x, p0.y);
          g.lineTo(p1.x, p1.y);
        }
        const h0 = this.proj(xs, o.height * 0.5, Math.max(o.z, this.camZ + 0.3));
        const h1 = this.proj(xs, o.height * 0.5, o.z + o.len);
        if (h0 && h1) {
          g.moveTo(h0.x, h0.y);
          g.lineTo(h1.x, h1.y);
        }
        g.stroke();
        if (verre) {
          g.fillStyle = 'rgba(255,255,255,0.18)';
          g.fillRect(r.fx + r.fw * 0.15, r.fy, r.fw * 0.15, r.fh);
        } else {
          // Affiche de la Poste des toits.
          g.fillStyle = css(this.fog(fr.tissuB, r.dz));
          g.fillRect(r.fx + r.fw * 0.2, r.fy + r.fh * 0.25, r.fw * 0.6, r.fh * 0.35);
          g.fillStyle = css(this.fog(fr.tissuA, r.dz));
          g.fillRect(r.fx + r.fw * 0.2, r.fy + r.fh * 0.25, r.fw * 0.6, r.fh * 0.08);
        }
        return;
      }
      case 'navette': {
        const corps = mixRGB(fr.tissuA, fr.metal, 0.4);
        // Câble.
        const c0 = this.proj(cx, 4.6, Math.max(o.z, this.camZ + 0.3));
        const c1 = this.proj(cx, 4.6, o.z + 120);
        if (c0 && c1) {
          g.strokeStyle = css(this.fog(shade(fr.toit, -0.4), c0.dz), 0.8);
          g.lineWidth = Math.max(1, 0.04 * c0.s);
          g.beginPath();
          g.moveTo(c0.x, c0.y);
          g.lineTo(c1.x, c1.y);
          g.stroke();
        }
        this.box(cx - 0.12, cx + 0.12, 2.7, 4.6, o.z + 1.4, o.z + 1.8, fr.metal, shade(fr.metal, -0.3), fr.metal);
        const r = this.box(cx - 0.92, cx + 0.92, 0.15, 2.7, o.z, o.z + o.len, corps, shade(corps, -0.3), shade(corps, 0.2));
        if (!r) return;
        // Vitres éclairées et phare.
        g.fillStyle = css(this.fog(fr.fenetre, r.dz));
        g.fillRect(r.fx + r.fw * 0.12, r.fy + r.fh * 0.18, r.fw * 0.76, r.fh * 0.32);
        g.fillStyle = css(this.fog(shade(corps, -0.4), r.dz));
        g.fillRect(r.fx + r.fw * 0.49, r.fy + r.fh * 0.18, r.fw * 0.02 + 1, r.fh * 0.32);
        g.fillStyle = css(this.fog(fr.accent, r.dz));
        g.fillRect(r.fx, r.fy + r.fh * 0.62, r.fw, r.fh * 0.08);
        const ph = this.proj(cx, 0.9, o.z);
        if (ph && ph.dz < 100) {
          const s = 1.6 * ph.s;
          g.globalCompositeOperation = 'lighter';
          g.drawImage(this.sprites.halo, ph.x - s, ph.y - s, s * 2, s * 2);
          g.globalCompositeOperation = 'source-over';
          g.fillStyle = '#fff6d8';
          g.beginPath();
          g.arc(ph.x, ph.y, 0.16 * ph.s, 0, Math.PI * 2);
          g.fill();
        }
        return;
      }
      case 'trou':
        return;
    }
  }

  private drawPickup(kind: string, x: number, y: number, z: number, id: number): void {
    const g = this.g;
    const bob = Math.sin(this.t * 4 + id) * 0.12;
    const p = this.proj(x, y + bob, z);
    if (!p) return;
    if (kind === 'plume') {
      const s = 0.85 * p.s;
      if (p.dz < 60) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.6;
        g.drawImage(this.sprites.halo, p.x - s, p.y - s, s * 2, s * 2);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
      }
      const sx = Math.max(0.25, Math.abs(Math.cos(this.t * 3 + id * 0.7)));
      g.drawImage(this.sprites.plume, p.x - (s / 2) * sx, p.y - s / 2, s * sx, s);
      return;
    }
    const s = 1.25 * p.s;
    const spr = this.sprites.bonus[kind as keyof Sprites['bonus']];
    if (spr) g.drawImage(spr, p.x - s / 2, p.y - s / 2, s, s);
  }

  private drawPlayer(run: Run): void {
    const g = this.g;
    const p = run.player;
    // Ombre portée.
    if (!p.flying) {
      const sup = supportHeight(p, run.env, p.y);
      if (sup > -10) {
        const sh = this.proj(p.x, sup, p.z);
        if (sh) {
          const k = Math.max(0.3, 1 - (p.y - sup) / 4);
          g.fillStyle = `rgba(10,6,24,${(0.38 * k).toFixed(2)})`;
          g.beginPath();
          g.ellipse(sh.x, sh.y, 0.55 * sh.s * k, 0.18 * sh.s * k, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    const pr = this.proj(p.x, p.y, p.z);
    if (!pr) return;
    const pose: Pose = {
      phase: p.z * 1.05,
      mode: p.flying ? 'vol' : p.slideT > 0 || p.diving ? 'glisse' : !p.grounded ? (run.over && run.cause === 'chute' ? 'chute' : 'saut') : 'course',
      lean: Math.max(-1, Math.min(1, (laneX(p.lane) - p.x) / PHYS.laneWidth)),
      t: this.t,
    };
    if (run.fugueT > 0) {
      // Aura dorée de la Fugue.
      const s = 2.6 * pr.s;
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.8 + 0.2 * Math.sin(this.t * 20);
      g.drawImage(this.sprites.halo, pr.x - s, pr.y - s * 1.35, s * 2, s * 2);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    const clignote = run.graceT > 0 && run.fugueT <= 0 && Math.floor(this.t * 12) % 2 === 0;
    if (clignote) g.globalAlpha = 0.45;
    drawRunnerBack(g, pr.x, pr.y, pr.s, this.look, pose);
    g.globalAlpha = 1;
    if (run.powers.parapluie > 0) {
      const top = this.proj(p.x, p.y + 2.35, p.z);
      if (top) {
        const r = 0.8 * top.s;
        g.fillStyle = 'rgba(232,70,60,0.92)';
        g.beginPath();
        g.moveTo(top.x - r, top.y);
        g.quadraticCurveTo(top.x, top.y - r * 1.1, top.x + r, top.y);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(40,20,30,0.8)';
        g.lineWidth = Math.max(1, 0.05 * top.s);
        g.beginPath();
        g.moveTo(top.x, top.y - r * 0.5);
        g.lineTo(top.x, top.y + r * 0.7);
        g.stroke();
      }
    }
    if (run.powers.aimant > 0) {
      g.strokeStyle = `rgba(255,120,100,${(0.35 + 0.25 * Math.sin(this.t * 10)).toFixed(2)})`;
      g.lineWidth = Math.max(1, 0.06 * pr.s);
      g.beginPath();
      g.ellipse(pr.x, pr.y - 0.9 * pr.s, 1.1 * pr.s, 1.3 * pr.s, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }

  private drawBrume(run: Run): void {
    const g = this.g;
    const prox = run.over && run.cause === 'brume' ? 1 : run.brumeProche;
    const base = 0.18 + prox * 0.75;
    const w = this.w;
    const h = this.h;
    for (let i = 0; i < 6; i++) {
      const x = w * (0.1 + i * 0.16) + Math.sin(this.t * 0.9 + i * 1.7) * w * 0.06;
      const y = h * (1.02 - prox * 0.12) + Math.cos(this.t * 1.3 + i) * h * 0.015;
      const r = w * (0.22 + 0.06 * Math.sin(this.t + i)) * (1 + prox * 0.6);
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(96,52,140,${(base * 0.9).toFixed(3)})`);
      grad.addColorStop(0.6, `rgba(70,34,110,${(base * 0.45).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(50,20,80,0)');
      g.fillStyle = grad;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    if (prox > 0.15) {
      const ey = h * (0.93 - prox * 0.08);
      const ex = w / 2 + Math.sin(this.t * 1.1) * w * 0.04;
      const s = w * 0.035 * (0.8 + prox);
      for (const d of [-1, 1]) {
        const gl = g.createRadialGradient(ex + d * s * 1.6, ey, 0, ex + d * s * 1.6, ey, s * 2.2);
        gl.addColorStop(0, `rgba(255,190,70,${(0.9 * prox).toFixed(2)})`);
        gl.addColorStop(1, 'rgba(255,140,40,0)');
        g.fillStyle = gl;
        g.fillRect(ex + d * s * 1.6 - s * 2.2, ey - s * 2.2, s * 4.4, s * 4.4);
        g.fillStyle = `rgba(255,236,170,${prox.toFixed(2)})`;
        g.beginPath();
        g.ellipse(ex + d * s * 1.6, ey, s * 0.55, s * 0.32 * (0.6 + 0.4 * Math.abs(Math.sin(this.t * 0.7))), d * -0.2, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  /** Choc de la chute : bords rouge de cire qui se resserrent, onde blanche autour du coureur. */
  private drawImpact(run: Run, voile: number): void {
    const g = this.g;
    const cx = this.w / 2;
    const cy = this.h * 0.55;
    const r = Math.hypot(this.w, this.h) * 0.62;
    const grad = g.createRadialGradient(cx, cy, r * 0.25, cx, cy, r);
    grad.addColorStop(0, 'rgba(120,10,30,0)');
    grad.addColorStop(1, `rgba(120,10,30,${Math.min(0.9, voile * 2).toFixed(2)})`);
    g.fillStyle = grad;
    g.fillRect(-40, -40, this.w + 80, this.h + 80);
    const p = run.player;
    const pp = this.proj(p.x, Math.max(0, p.y) + 1, p.z + 0.3);
    if (!pp) return;
    const age = Math.max(0, this.impactAge);
    if (age < 0.3) {
      const k = age / 0.3;
      g.strokeStyle = `rgba(255,248,235,${(0.9 * (1 - k)).toFixed(2)})`;
      g.lineWidth = (10 - 8 * k) * this.dpr;
      g.beginPath();
      g.arc(pp.x, pp.y, (30 + 160 * k) * this.dpr, 0, Math.PI * 2);
      g.stroke();
    }
  }

  /**
   * Traits de vitesse qui filent depuis l'horizon vers les bords. `k` (0 à 1) règle leur nombre, leur
   * longueur et leur éclat ; jamais devant le coureur (le bas de l'écran reste dégagé).
   */
  private drawSpeedLines(k: number, fugue: boolean): void {
    const g = this.g;
    const n = Math.round(10 + 22 * k);
    const cx = this.w / 2;
    const cy = this.horizon;
    g.lineCap = 'round';
    g.lineWidth = (fugue ? 3 : 2.2) * this.dpr;
    const teinte = fugue ? '255,226,150' : '255,246,228';
    for (let i = 0; i < n; i++) {
      // Angle fixe par trait, hors du cône sous l'horizon où court le messager.
      let a = ((hash(`vl-${i}`) % 1000) / 1000) * Math.PI * 2;
      const bas = Math.abs(a - Math.PI / 2);
      if (bas < 0.75) a = Math.PI / 2 + Math.sign(a - Math.PI / 2 || 1) * (0.75 + bas * 0.4);
      const ph = (this.t * (0.9 + 1.8 * k) + i * 0.37) % 1;
      const r0 = this.w * (0.28 + ph * 0.62);
      const len = this.w * (0.08 + 0.26 * k) * (0.5 + ph);
      const alpha = (fugue ? 0.5 : 0.42) * Math.sqrt(k) * Math.sin(Math.PI * ph);
      if (alpha < 0.01) continue;
      g.strokeStyle = `rgba(${teinte},${alpha.toFixed(3)})`;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len));
      g.stroke();
    }
  }

  private drawVignette(): void {
    if (!this.vignette) {
      const c = document.createElement('canvas');
      c.width = this.w;
      c.height = this.h;
      const v = c.getContext('2d');
      if (v) {
        const grad = v.createRadialGradient(this.w / 2, this.h * 0.55, this.h * 0.3, this.w / 2, this.h * 0.55, this.h * 0.85);
        grad.addColorStop(0, 'rgba(10,6,24,0)');
        grad.addColorStop(1, 'rgba(10,6,24,0.5)');
        v.fillStyle = grad;
        v.fillRect(0, 0, this.w, this.h);
      }
      this.vignette = c;
    }
    this.g.drawImage(this.vignette, 0, 0);
  }

  /** Projection publique (effets à l'écran, tests). */
  toScreen(x: number, y: number, z: number): { x: number; y: number; s: number } | null {
    const p = this.proj(x, y, z);
    return p ? { x: p.x / this.dpr, y: p.y / this.dpr, s: p.s / this.dpr } : null;
  }

  burst(kind: 'plume' | 'brise' | 'atterrit' | 'bonus' | 'parapluie' | 'depart' | 'envol' | 'confettis', x: number, y: number, z: number, couleur?: string): void {
    const p = this.proj(x, y, z);
    if (!p) return;
    const d = this.dpr;
    switch (kind) {
      case 'plume':
        this.particles.emit('etincelle', p.x, p.y, 3, { color: '#ffe08a', speed: 90 * d, size: 7 * d, life: 0.35, up: 40 * d });
        return;
      case 'brise':
        this.particles.emit('eclat', p.x, p.y, 16, { color: couleur ?? '#a8503f', speed: 260 * d, size: 0.35 * p.s, life: 0.8, gravity: 900 * d, up: 160 * d, spread: 0.8 * p.s });
        return;
      case 'atterrit':
        this.particles.emit('point', p.x, p.y, 6, { color: 'rgba(230,220,240,0.7)', speed: 70 * d, size: 0.07 * p.s, life: 0.4, up: 20 * d, spread: 0.6 * p.s });
        return;
      case 'bonus':
        this.particles.emit('etincelle', p.x, p.y, 14, { color: couleur ?? '#ffffff', speed: 200 * d, size: 9 * d, life: 0.6 });
        return;
      case 'depart':
        this.particles.emit('point', p.x, p.y, 26, { color: 'rgba(240,232,250,0.85)', speed: 240 * d, size: 0.14 * p.s, life: 0.7, up: 70 * d, spread: 1.1 * p.s });
        this.particles.emit('etincelle', p.x, p.y - 0.6 * p.s, 8, { color: '#ffe3a0', speed: 140 * d, size: 7 * d, life: 0.5, up: 60 * d });
        return;
      case 'envol':
        // Plumes arrachées à l'envol : elles flottent et retombent doucement.
        this.particles.emit('eclat', p.x, p.y, 10, { color: 'rgba(236,232,246,0.9)', speed: 120 * d, size: 0.09 * p.s, life: 1.1, gravity: 60 * d, up: 90 * d, spread: 1.6 * p.s });
        return;
      case 'parapluie':
        this.particles.emit('eclat', p.x, p.y, 10, { color: '#e8463c', speed: 220 * d, size: 0.2 * p.s, life: 0.6, gravity: 600 * d });
        return;
      case 'confettis':
        // Record battu : la banderole éclate en confettis rouges, crème et bleus.
        for (const c of ['#c8343a', '#fff4de', '#3a3577', '#ffd36a']) this.particles.emit('eclat', p.x, p.y, 12, { color: c, speed: 320 * d, size: 0.12 * p.s, life: 1.2, gravity: 420 * d, up: 220 * d, spread: 2.4 * p.s });
        return;
    }
  }

  /** Couleur de briques courante (débris de cheminée). */
  get briqueCss(): string {
    return this.fr ? css(this.fr.brique) : '#a8503f';
  }
}
