/** Générateur pseudo-aléatoire déterministe (mulberry32) : même graine, même course. */
export class Rng {
  private s: number;

  constructor(graine: number) {
    this.s = graine >>> 0 || 0x9e3779b9;
  }

  /** Nombre dans [0, 1). */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Entier dans [min, max] inclus. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  pick<T>(tab: readonly T[]): T {
    if (tab.length === 0) throw new Error('pick sur un tableau vide');
    return tab[Math.floor(this.next() * tab.length)] as T;
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Tirage pondéré : renvoie l'indice choisi. */
  weighted(poids: readonly number[]): number {
    let total = 0;
    for (const p of poids) total += p;
    let r = this.next() * total;
    for (let i = 0; i < poids.length; i++) {
      r -= poids[i] as number;
      if (r < 0) return i;
    }
    return poids.length - 1;
  }

  get state(): number {
    return this.s;
  }
}

/** Hachage FNV-1a 32 bits d'une chaîne (graines, sommes de contrôle). */
export function hash(texte: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
