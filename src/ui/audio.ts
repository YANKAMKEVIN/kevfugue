/**
 * Sons et musique synthétisés en direct (Web Audio) : aucun fichier à télécharger.
 * La musique est un petit séquenceur : batterie, basse et arpège, une tonalité par quartier.
 */
export type Sfx = 'saut' | 'glisse' | 'plume' | 'bonus' | 'choc' | 'trebuche' | 'fugue' | 'brume' | 'mission' | 'clic' | 'refus' | 'parapluie' | 'record' | 'quartier' | 'achat' | 'envol';

const GAMMES: number[][] = [
  [0, 3, 7, 10, 12, 15], // ardoise : mineur doux
  [0, 4, 7, 9, 12, 16], // lanternes : majeur festif
  [0, 2, 7, 9, 12, 14], // horloges : suspendu
  [0, 4, 7, 11, 12, 16], // serres : majeur 7
];
const BASSES: number[][] = [
  [0, 0, 8, 8, 5, 5, 3, 7],
  [0, 0, 5, 5, 9, 9, 7, 7],
  [0, 0, 3, 3, 10, 10, 7, 5],
  [0, 0, 9, 9, 5, 5, 7, 7],
];
const RACINES = [45, 50, 47, 52];

export class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: number | null = null;
  private nextNote = 0;
  private step = 0;
  biome = 0;
  intensite = 0;
  son = true;
  musique = true;
  private plumeCombo = 0;
  private lastPlume = 0;

  /** À appeler sur un geste utilisateur (politique des navigateurs). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      return;
    }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0.8;
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp).connect(c.destination);
    this.musicBus = c.createGain();
    this.musicBus.gain.value = this.musique ? 0.32 : 0;
    this.musicBus.connect(this.master);
    this.sfxBus = c.createGain();
    this.sfxBus.gain.value = this.son ? 0.7 : 0;
    this.sfxBus.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /** Appli passée derrière : silence ; au retour, la musique reprend. */
  veille(active: boolean): void {
    if (!this.ctx) return;
    if (active) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  setSon(on: boolean): void {
    this.son = on;
    if (this.sfxBus && this.ctx) this.sfxBus.gain.setTargetAtTime(on ? 0.7 : 0, this.ctx.currentTime, 0.05);
  }

  setMusique(on: boolean): void {
    this.musique = on;
    if (this.musicBus && this.ctx) this.musicBus.gain.setTargetAtTime(on ? 0.32 : 0, this.ctx.currentTime, 0.1);
  }

  startMusic(): void {
    if (!this.ctx || this.timer !== null) return;
    this.nextNote = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 50);
  }

  stopMusic(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  private schedule(): void {
    const c = this.ctx;
    if (!c || !this.musicBus) return;
    const pas = 60 / 132 / 4;
    while (this.nextNote < c.currentTime + 0.15) {
      this.playStep(this.step, this.nextNote);
      this.nextNote += pas;
      this.step = (this.step + 1) % 128;
    }
  }

  private playStep(s: number, t: number): void {
    const b = this.biome % 4;
    const racine = RACINES[b] as number;
    const s16 = s % 16;
    const mesure = Math.floor(s / 16) % 8;
    // Batterie.
    if (s16 % 4 === 0) this.kick(t);
    if (s16 % 2 === 1 && this.intensite > 0.1) this.hat(t, s16 % 4 === 3 ? 0.06 : 0.035);
    if ((s16 === 4 || s16 === 12) && this.intensite > 0.3) this.snare(t);
    // Basse.
    if (s16 % 2 === 0) {
      const n = racine - 12 + (BASSES[b] as number[])[mesure]!;
      this.tone(t, midi(n), 0.18, 'sawtooth', 0.13, 600, this.musicBus);
    }
    // Arpège.
    if (this.intensite > 0.05) {
      const gamme = GAMMES[b] as number[];
      const n = racine + 12 + (BASSES[b] as number[])[mesure]! + gamme[(s16 * 3 + mesure) % gamme.length]!;
      if (s16 % 2 === 0 || this.intensite > 0.6) this.tone(t, midi(n), 0.12, 'triangle', 0.07, 4000, this.musicBus);
    }
    // Nappe à chaque mesure.
    if (s16 === 0) {
      const g = GAMMES[b] as number[];
      for (const k of [0, 2, 4]) this.tone(t, midi(racine + (BASSES[b] as number[])[mesure]! + g[k]!), 1.7, 'sine', 0.025, 1500, this.musicBus);
    }
  }

  private out(bus: GainNode | null): GainNode | null {
    return bus;
  }

  private tone(t: number, f: number, d: number, type: OscillatorType, vol: number, cutoff: number, bus: GainNode | null, glideTo?: number): void {
    const c = this.ctx;
    const o = this.out(bus);
    if (!c || !o) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    const fl = c.createBiquadFilter();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t + d);
    fl.type = 'lowpass';
    fl.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(fl).connect(g).connect(o);
    osc.start(t);
    osc.stop(t + d + 0.05);
  }

  private noiseHit(t: number, d: number, vol: number, type: BiquadFilterType, freq: number, bus: GainNode | null): void {
    const c = this.ctx;
    if (!c || !bus || !this.noise) return;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const fl = c.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(fl).connect(g).connect(bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + d + 0.02);
  }

  private kick(t: number): void {
    this.tone(t, 140, 0.18, 'sine', 0.5, 800, this.musicBus, 45);
  }

  private hat(t: number, v: number): void {
    this.noiseHit(t, 0.04, v, 'highpass', 7000, this.musicBus);
  }

  private snare(t: number): void {
    this.noiseHit(t, 0.12, 0.12, 'bandpass', 1800, this.musicBus);
    this.tone(t, 220, 0.08, 'triangle', 0.08, 2000, this.musicBus);
  }

  play(s: Sfx): void {
    const c = this.ctx;
    if (!c || !this.son) return;
    const t = c.currentTime;
    const bus = this.sfxBus;
    switch (s) {
      case 'saut':
        this.tone(t, 300, 0.16, 'square', 0.06, 2500, bus, 620);
        return;
      case 'glisse':
        this.noiseHit(t, 0.22, 0.12, 'bandpass', 900, bus);
        return;
      case 'plume': {
        this.plumeCombo = t - this.lastPlume < 0.35 ? Math.min(this.plumeCombo + 1, 12) : 0;
        this.lastPlume = t;
        const f = midi(84 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][this.plumeCombo]!);
        this.tone(t, f, 0.12, 'sine', 0.08, 8000, bus);
        this.tone(t + 0.03, f * 2, 0.08, 'sine', 0.03, 8000, bus);
        return;
      }
      case 'bonus':
        [0, 4, 7, 12].forEach((n, i) => this.tone(t + i * 0.05, midi(72 + n), 0.2, 'triangle', 0.1, 6000, bus));
        return;
      case 'achat':
        [0, 7, 12, 16].forEach((n, i) => this.tone(t + i * 0.06, midi(76 + n), 0.25, 'sine', 0.1, 6000, bus));
        return;
      case 'choc':
        this.noiseHit(t, 0.5, 0.5, 'lowpass', 900, bus);
        this.tone(t, 120, 0.5, 'sawtooth', 0.25, 500, bus, 40);
        return;
      case 'trebuche':
        this.tone(t, 180, 0.2, 'square', 0.12, 700, bus, 90);
        this.noiseHit(t, 0.15, 0.2, 'lowpass', 600, bus);
        return;
      case 'parapluie':
        this.noiseHit(t, 0.3, 0.25, 'bandpass', 2400, bus);
        this.tone(t, 500, 0.3, 'triangle', 0.1, 3000, bus, 250);
        return;
      case 'fugue':
        this.tone(t, 200, 0.7, 'sawtooth', 0.12, 3000, bus, 1200);
        this.noiseHit(t, 0.7, 0.15, 'highpass', 3000, bus);
        return;
      case 'brume':
        this.tone(t, 70, 0.9, 'sawtooth', 0.18, 300, bus, 55);
        return;
      case 'mission':
        [0, 4, 7, 11, 14].forEach((n, i) => this.tone(t + i * 0.07, midi(79 + n), 0.35, 'sine', 0.09, 7000, bus));
        return;
      case 'record':
        [0, 4, 7, 12, 16, 19].forEach((n, i) => this.tone(t + i * 0.09, midi(72 + n), 0.4, 'triangle', 0.1, 6000, bus));
        return;
      case 'quartier':
        [0, 7, 12].forEach((n, i) => this.tone(t + i * 0.12, midi(67 + n), 0.6, 'sine', 0.08, 5000, bus));
        return;
      case 'envol':
        // Froissement d'ailes : une rafale de petits battements filtrés, qui s'éloigne.
        for (let i = 0; i < 7; i++) this.noiseHit(t + i * 0.045 + Math.random() * 0.02, 0.06, 0.16 * (1 - i / 9), 'bandpass', 1400 + i * 160, bus);
        this.tone(t + 0.05, 1900, 0.09, 'sine', 0.025, 6000, bus, 2300);
        return;
      case 'clic':
        this.tone(t, 900, 0.05, 'sine', 0.06, 6000, bus);
        return;
      case 'refus':
        this.tone(t, 160, 0.1, 'square', 0.05, 1200, bus);
        return;
    }
  }
}

function midi(n: number): number {
  return 440 * 2 ** ((n - 69) / 12);
}
