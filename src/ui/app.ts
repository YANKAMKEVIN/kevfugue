import { Bot } from '../core/bot';
import { characterById, type CharacterId } from '../core/characters';
import { POWER_KINDS, POWERS, powerDuration, type PowerKind } from '../core/config';
import { dailyFor, dateKey, type Daily } from '../core/daily';
import { guider, GUIDE_FINI, premierGesteFait, type Progres } from '../core/guide';
import { completedDuring, missionText } from '../core/missions';
import { applyRunResult, buyCharacter, buyUpgrade, runConfigFor, selectCharacter, type Profile, type RunReport } from '../core/profile';
import type { Action } from '../core/player';
import { Run, type Input, type RunEvent } from '../core/run';
import { exportCode, importCode, load, save, type KV, type LoadSource } from '../core/save';
import { Scene } from '../render/scene';
import { drawPowerIcon } from '../render/sprites';
import { PALETTES } from '../render/palettes';
import { Audio } from './audio';
import { fmt, h, vibrer } from './dom';
import { arretChute, serieFrole, vibeFor } from '../render/juice';
import { envolee, ENVOL, nuees } from '../render/pigeons';
import { franchis } from '../render/jalons';
import { Hud } from './hud';
import { Controls } from './input';
import type { ActionRetour } from '../native/retour';
import { ecranRelance, ecranResultats } from './fin';
import { pli } from './poste';
import { ecranBoutique, ecranDefi, ecranMissions, ecranReglages, ecranTitre, type Ctx } from './screens';

type Etat = 'titre' | 'course' | 'chute' | 'pause' | 'relance' | 'resultats';
type Ecran = 'titre' | 'boutique' | 'missions' | 'defi' | 'reglages';

function storage(): KV {
  try {
    const k = '__kevfugue_test';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
  }
}

export class App implements Ctx {
  profile: Profile;
  daily: Daily;
  readonly source: LoadSource;
  private kv = storage();
  private scene: Scene;
  private hud: Hud;
  private audio = new Audio();
  private controls: Controls;
  private layer: HTMLDivElement;
  private etat: Etat = 'titre';
  private ecran: Ecran = 'titre';
  private onglet: 'persos' | 'ameliorations' = 'persos';
  run: Run;
  private demo = true;
  /** Nuées de pigeons déjà envolées pendant cette course (bruit d'ailes joué une seule fois chacune). */
  private nueesEnvolees = new Set<number>();
  /** Pigeons envolés depuis le début de la course (tests). */
  pigeonsEnvoles = 0;
  /** Banderoles franchies pendant la course (tests) et record de distance battu. */
  jalonsFranchis = 0;
  recordBattu = false;
  private zJalon = 0;
  private demoBot = new Bot();
  private enDefi = false;
  private acc = 0;
  private lastFrame = 0;
  private annoncees = new Set<string>();
  private durees: Record<PowerKind, number> = { aimant: 1, parapluie: 1, cerfvolant: 1, double: 1 };
  private tutoEtape = 0;
  /** Geste conseillé pour le premier obstacle, tant que la main fantôme est là. */
  private urgence: Action | null = null;
  private guideImages = 0;
  /** Ralenti du premier geste : la valeur glisse vers sa cible pour éviter tout à-coup. */
  private ralenti = 1;
  /** Temps restant (s) de l'arrêt sur image de la chute. */
  private chuteT = 0;
  /** Instants (s) des frôlements de la course, pour les séries. */
  private frolements: number[] = [];
  private readonly reduit: boolean = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private ralentiCible = 1;
  private relanceTimer = 0;
  private dernierRapport: RunReport | null = null;
  private frameMs = 16;
  private lentDepuis = 0;
  private dprMax = 2;
  /** Pilote automatique (robot) : utilisé par le parcours de bout en bout. */
  autopilot = false;
  private pilote = new Bot();
  timeScale = 1;
  private reglagesMsg = '';

  constructor(private readonly root: HTMLElement) {
    const r = load(this.kv);
    this.profile = r.profile;
    this.source = r.source;
    this.daily = dailyFor(dateKey(new Date()));
    const canvas = h('canvas', { class: 'jeu', 'aria-label': 'Les toits d\'Ombrelune' });
    this.scene = new Scene(canvas);
    this.hud = new Hud(() => this.togglePause(), () => this.input('fugue'));
    this.scene.reduit = this.reduit;
    this.hud.reduit = this.reduit;
    this.hud.paintIcons((g, k) => {
      g.translate(32, 34);
      drawPowerIcon(g, k, 26);
    });
    this.layer = h('div', { class: 'couche' });
    root.append(canvas, this.hud.root, this.layer);
    this.controls = new Controls(root, (a) => this.input(a), () => this.togglePause());
    this.audio.son = this.profile.reglages.son;
    this.audio.musique = this.profile.reglages.musique;
    this.run = this.newDemo();
    this.applyQualite();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.etat === 'course') this.togglePause();
    });
    this.resize();
    this.scene.warm();
    this.show();
    // « Réparée » couvre aussi une ancienne version migrée (depuis ≠ null) : là, rien n'est perdu.
    if (this.source === 'secours' || (this.source === 'reparee' && r.depuis === null)) {
      this.notice(this.source === 'secours' ? 'Sauvegarde abîmée : ta copie de secours a été restaurée.' : 'Sauvegarde illisible : une nouvelle partie commence.');
    }
    if (this.source === 'reparee' || this.source === 'secours') save(this.kv, this.profile);
    requestAnimationFrame((t) => this.frame(t));
  }

  // ----- Écrans -----

  private resize(): void {
    const w = this.root.clientWidth || window.innerWidth;
    const hh = this.root.clientHeight || window.innerHeight;
    this.scene.resize(w, hh, Math.min(this.dprMax, window.devicePixelRatio || 1));
  }

  private applyQualite(): void {
    const q = this.profile.reglages.qualite;
    this.dprMax = q === 'basse' ? 1 : q === 'haute' ? 2 : 1.75;
    this.scene.detail = q === 'basse' ? 'basse' : 'haute';
    this.scene.particles.densite = q === 'basse' ? 0.5 : 1;
    this.resize();
  }

  private newDemo(): Run {
    const r = new Run(runConfigFor(this.profile, (Math.random() * 1e9) | 0));
    this.demoBot = new Bot();
    this.demo = true;
    this.scene.setLook(characterById(this.profile.selected).look);
    return r;
  }

  ouvrir(e: Ecran): void {
    if (this.etat !== 'titre') {
      this.etat = 'titre';
      this.run = this.newDemo();
      this.audio.intensite = 0;
    }
    this.ecran = e;
    this.show();
  }

  private show(): void {
    this.root.dataset.etat = this.etat;
    this.root.dataset.ecran = this.ecran;
    this.controls.enabled = this.etat === 'course';
    let el: HTMLElement | null = null;
    if (this.etat === 'titre') {
      if (this.ecran === 'titre') el = ecranTitre(this);
      else if (this.ecran === 'boutique') el = ecranBoutique(this, this.onglet, (o) => { this.clic(); this.onglet = o; this.show(); });
      else if (this.ecran === 'missions') el = ecranMissions(this);
      else if (this.ecran === 'defi') el = ecranDefi(this);
      else el = ecranReglages(this, this.reglagesMsg);
      this.reglagesMsg = '';
    } else if (this.etat === 'pause') el = this.ecranPause();
    else if (this.etat === 'relance') el = ecranRelance(this, this.run, { relancer: () => this.relancer(), rejouer: () => this.rejouerVite(), terminer: () => this.finir() });
    else if (this.etat === 'resultats' && this.dernierRapport) el = ecranResultats(this, this.run.stats, this.dernierRapport, this.enDefi, () => this.courir(this.enDefi));
    this.layer.replaceChildren(...(el ? [el] : []));
  }

  private notice(texte: string): void {
    const n = h('div', { class: 'notice', role: 'status' }, texte);
    this.root.append(n);
    window.setTimeout(() => n.classList.add('sort'), 4200);
    window.setTimeout(() => n.remove(), 4800);
  }

  private ecranPause(): HTMLElement {
    return h('section', { class: 'ecran pause' },
      h('div', { class: 'panneau' },
        h('h2', {}, 'Pause'),
        h('div', { class: 'pause-stats' }, `${fmt(this.run.stats.score)} points · ${fmt(this.run.stats.distance)} m`),
        h('div', { class: 'boutons colonne' },
          pli('Reprendre', null, { 'data-action': 'reprendre' }, () => this.togglePause()),
          h('button', { class: 'btn btn-secondaire', 'data-action': 'abandonner', onclick: () => this.finir() }, 'Finir la tournée'),
        ),
      ),
    );
  }

  // ----- Course -----

  courir(defi = false): void {
    this.audio.unlock();
    this.audio.startMusic();
    this.clic();
    this.enDefi = defi;
    const seed = defi ? this.daily.seed : (Math.random() * 1e9) | 0;
    this.run = new Run(runConfigFor(this.profile, seed, defi ? this.daily : undefined));
    this.demo = false;
    this.pilote = new Bot();
    this.scene.setLook(characterById(this.profile.selected).look);
    this.scene.particles.clear();
    this.annoncees.clear();
    this.nueesEnvolees.clear();
    this.pigeonsEnvoles = 0;
    this.scene.recordDistance = this.profile.meilleureDistance;
    this.scene.passage = null;
    this.zJalon = 0;
    this.jalonsFranchis = 0;
    this.recordBattu = false;
    for (const k of POWER_KINDS) this.durees[k] = powerDuration(k, this.profile.upgrades[k], k === 'aimant' ? this.run.cfg.perks.aimant : k === 'cerfvolant' ? this.run.cfg.perks.cerfvolant : 1);
    this.hud.reset(this.run.cfg.multiplier);
    this.tutoEtape = this.profile.tutoriel ? GUIDE_FINI : 0;
    this.urgence = null;
    this.guideImages = 0;
    this.ralenti = 1;
    this.ralentiCible = 1;
    this.frolements = [];
    this.elanDeDepart();
    this.etat = 'course';
    this.ecran = 'titre';
    this.audio.biome = 0;
    this.audio.intensite = 0.5;
    this.show();
    const pal = PALETTES[0];
    if (pal) this.hud.showBanner(pal.nom, defi ? this.daily.titre : pal.sous);
  }

  input(a: Input): void {
    if (this.etat !== 'course' || this.demo) return;
    this.run.input(a);
  }

  private togglePause(): void {
    if (this.etat === 'course') {
      this.etat = 'pause';
      this.audio.intensite = 0;
    } else if (this.etat === 'pause') {
      this.etat = 'course';
      this.audio.intensite = 0.5;
      this.lastFrame = performance.now();
    } else return;
    this.clic();
    this.show();
  }

  private relancer(): void {
    const cout = this.run.reviveCost;
    if (this.profile.sceaux < cout) return;
    this.profile.sceaux -= cout;
    save(this.kv, this.profile);
    this.run.revive();
    this.elanDeDepart();
    this.etat = 'course';
    this.audio.play('bonus');
    this.show();
  }

  /** Intègre la course au profil (plumes, record, missions) et sauvegarde. */
  private clore(): RunReport {
    const rapport = applyRunResult(this.profile, this.run.stats, this.enDefi ? this.daily : undefined);
    this.dernierRapport = rapport;
    this.profile.tutoriel = true;
    save(this.kv, this.profile);
    return rapport;
  }

  /** Après une chute sans sceau : la course suivante part en un toucher, le bilan tient en une ligne. */
  private rejouerVite(): void {
    if (this.etat !== 'relance') return;
    const rapport = this.clore();
    this.courir(this.enDefi);
    if (rapport.nouveauRecord) this.hud.toast(`Nouveau record : ${fmt(rapport.score)}`, 'bonus');
    else if (rapport.rangAtteint) this.hud.toast(`Rang ${rapport.rangAtteint} atteint !`, 'mission');
  }

  /** Départ (et relance) : poussière aux pieds, traits de vitesse qui fouettent, petit coup de vibreur. */
  private elanDeDepart(): void {
    this.scene.impactAge = -1;
    if (this.reduit) return;
    this.scene.departAge = 0;
    const p = this.run.player;
    this.scene.burst('depart', p.x, p.y, p.z + 0.4);
    vibrer(vibeFor('depart'), this.profile.reglages.vibrations && !this.autopilot);
  }

  private finir(): void {
    if (this.etat === 'chute') this.finDeCourse();
    if (this.etat !== 'relance' && this.etat !== 'pause') return;
    const rapport = this.clore();
    this.etat = 'resultats';
    this.audio.intensite = 0;
    if (rapport.nouveauRecord) this.audio.play('record');
    else if (rapport.missionsFaites.length) this.audio.play('mission');
    this.show();
  }

  private finDeCourse(): void {
    this.chuteT = 0;
    this.etat = 'relance';
    this.hud.setGuide(null);
    this.audio.intensite = 0;
    this.relanceTimer = 6;
    this.show();
  }

  // ----- Boucle -----

  private frame(t: number): void {
    requestAnimationFrame((n) => this.frame(n));
    const dtReel = this.lastFrame ? Math.min(0.1, (t - this.lastFrame) / 1000) : 1 / 60;
    this.lastFrame = t;
    this.autoQualite(dtReel);
    this.controls.pollGamepad();
    const actif = this.etat === 'course' || this.etat === 'titre';
    if (actif) {
      this.ralenti += (this.ralentiCible - this.ralenti) * Math.min(1, dtReel * 8);
      this.acc += dtReel * this.timeScale * (this.demo ? 1 : this.ralenti);
      let n = 0;
      const maxSteps = Math.max(5, Math.ceil(this.timeScale * 5));
      while (this.acc >= 1 / 60 && n < maxSteps) {
        this.acc -= 1 / 60;
        n++;
        if (this.demo) {
          this.demoBot.tick(this.run);
          if (this.run.over || this.run.player.z > 2500) this.run = this.newDemo();
        } else if (this.autopilot) this.pilote.tick(this.run);
        this.run.step();
        this.handleEvents(this.run.events);
        this.run.events.length = 0;
        if (this.etat !== 'course' && !this.demo) break;
      }
      if (n === maxSteps) this.acc = 0;
    }
    if (this.etat === 'chute') {
      this.chuteT -= dtReel;
      if (this.chuteT <= 0) this.finDeCourse();
    }
    if (this.etat === 'relance' && this.profile.sceaux >= this.run.reviveCost) {
      this.relanceTimer -= dtReel;
      const b = this.layer.querySelector<HTMLElement>('.compte');
      if (b) b.style.transform = `scaleX(${Math.max(0, this.relanceTimer / 6)})`;
      if (this.relanceTimer <= 0 && !this.autopilot) this.finir();
    }
    this.scene.draw(this.run, this.etat === 'pause' || this.etat === 'relance' || this.etat === 'resultats' ? 0 : dtReel);
    if (!this.demo) {
      if (this.etat === 'course') {
        this.envols();
        this.jalonsPasses();
      }
      this.hud.update(this.run, this.durees);
      if (this.etat === 'course') this.guidage();
    }
  }

  private autoQualite(dt: number): void {
    if (this.profile.reglages.qualite !== 'auto' || this.etat !== 'course') return;
    this.frameMs += (dt * 1000 - this.frameMs) * 0.05;
    if (this.frameMs > 24 && this.dprMax > 1) {
      this.lentDepuis += dt;
      if (this.lentDepuis > 2.5) {
        this.dprMax = Math.max(1, this.dprMax - 0.5);
        this.scene.detail = this.dprMax <= 1 ? 'basse' : 'haute';
        this.lentDepuis = 0;
        this.resize();
      }
    } else this.lentDepuis = 0;
  }

  /**
   * Premiers pas : le guide (src/core/guide.ts) dit quoi désigner. Tant que la main fantôme attend
   * le tout premier geste, le monde tourne au ralenti ; ce geste fait, on le retient pour de bon.
   */
  private guidage(): void {
    if (this.tutoEtape >= GUIDE_FINI && this.profile.premierGeste) return;
    const r = this.run;
    const progres: Progres = { distance: r.stats.distance, sauts: r.stats.sauts, glissades: r.stats.glissades, couloirs: r.stats.couloirs, elan: r.elan };
    if (!this.profile.premierGeste && premierGesteFait(progres)) {
      this.profile.premierGeste = true;
      save(this.kv, this.profile);
    }
    // L'obstacle qui arrive décide du geste montré ; une fois choisi, il ne change plus.
    if (!this.profile.premierGeste && !this.urgence && this.guideImages++ % 6 === 0) this.urgence = this.conseiller.decide(r);
    const g = guider({ etape: this.tutoEtape, premierGeste: this.profile.premierGeste }, progres, this.urgence);
    this.tutoEtape = g.etape;
    this.ralentiCible = g.ralenti;
    this.hud.setGuide(g);
  }

  private handleEvents(evs: RunEvent[]): void {
    if (this.demo) return;
    const r = this.run;
    const p = r.player;
    const vib = this.profile.reglages.vibrations;
    for (const e of evs) {
      switch (e.type) {
        case 'saut': this.audio.play('saut'); break;
        case 'glisse': this.audio.play('glisse'); break;
        case 'refus': this.audio.play('refus'); break;
        case 'atterrit': this.scene.burst('atterrit', p.x, p.y, p.z); break;
        case 'plume':
          this.audio.play('plume');
          this.scene.burst('plume', p.x, p.y + 1, p.z + 0.5);
          this.hud.volPlume(this.scene.toScreen(p.x, p.y + 1, p.z + 0.5), e.n);
          break;
        case 'bonus':
          this.audio.play('bonus');
          this.scene.burst('bonus', p.x, p.y + 1, p.z + 0.5, '#fff1c4');
          this.hud.toast(POWERS[e.kind].nom, 'bonus');
          vibrer(30, vib);
          break;
        case 'parapluie':
          this.audio.play('parapluie');
          this.scene.burst('parapluie', p.x, p.y + 2, p.z + 1);
          this.scene.shake = 0.5;
          vibrer(60, vib);
          break;
        case 'brise': this.scene.burst('brise', p.x, p.y + 1, p.z + 1.2, this.scene.briqueCss); this.scene.shake = Math.max(this.scene.shake, 0.25); break;
        case 'esquive':
          if (e.style === 'frole') {
            const t = performance.now() / 1000;
            const serie = serieFrole(this.frolements, t) + 1;
            this.frolements.push(t);
            if (this.frolements.length > 20) this.frolements.shift();
            this.hud.frole(serie);
            vibrer(vibeFor(serie >= 3 ? 'serie' : 'frole'), vib);
          }
          break;
        case 'elanPlein':
          this.hud.toast('Élan plein : tape deux fois !', 'elan');
          vibrer([20, 40, 20], vib);
          break;
        case 'fugue': this.audio.play('fugue'); this.scene.flash = 0.5; vibrer(80, vib); break;
        case 'trebuche':
          this.audio.play('trebuche');
          this.scene.shake = 0.7;
          vibrer(120, vib);
          break;
        case 'brumeAlerte':
          this.audio.play('brume');
          this.hud.toast('La Brume se rapproche…', 'brume');
          break;
        case 'quartier': {
          const pal = PALETTES[e.index];
          this.audio.biome = e.index;
          this.audio.play('quartier');
          if (pal) this.hud.showBanner(pal.nom, pal.sous);
          break;
        }
        case 'fin':
          this.audio.play('choc');
          this.scene.shake = 1;
          this.scene.flash = 0.6;
          vibrer(vibeFor('chute'), vib);
          this.chuteT = arretChute(this.reduit, this.autopilot);
          if (this.chuteT > 0) {
            // Arrêt sur image : la scène se fige, zoome sur le choc et se décolore, puis le bilan s'ouvre.
            this.etat = 'chute';
            this.scene.impactAge = 0;
            this.hud.setGuide(null);
            this.audio.intensite = 0;
            this.show();
          } else this.finDeCourse();
          break;
        default: break;
      }
    }
    for (const id of completedDuring(this.profile.missions, r.stats)) {
      if (this.annoncees.has(id)) continue;
      this.annoncees.add(id);
      const m = this.profile.missions.find((x) => x.id === id);
      if (m) this.hud.toast(`Mission : ${missionText(m)}`, 'mission');
      this.audio.play('mission');
    }
  }

  // ----- Boutique et réglages -----

  acheterPerso(id: CharacterId): void {
    const res = buyCharacter(this.profile, id);
    if (res === 'ok') {
      this.audio.unlock();
      this.audio.play('achat');
      selectCharacter(this.profile, id);
      this.scene.setLook(characterById(id).look);
      save(this.kv, this.profile);
    } else this.audio.play('refus');
    this.show();
  }

  choisirPerso(id: CharacterId): void {
    if (selectCharacter(this.profile, id)) {
      this.clic();
      this.scene.setLook(characterById(id).look);
      save(this.kv, this.profile);
      this.show();
    }
  }

  acheterAmelioration(k: PowerKind): void {
    const res = buyUpgrade(this.profile, k);
    this.audio.unlock();
    this.audio.play(res === 'ok' ? 'achat' : 'refus');
    if (res === 'ok') save(this.kv, this.profile);
    this.show();
  }

  reglage(k: 'son' | 'musique' | 'vibrations', v: boolean): void {
    this.profile.reglages[k] = v;
    this.audio.unlock();
    if (k === 'son') this.audio.setSon(v);
    if (k === 'musique') {
      this.audio.setMusique(v);
      if (v) this.audio.startMusic();
    }
    save(this.kv, this.profile);
    this.clic();
  }

  qualite(v: Profile['reglages']['qualite']): void {
    this.profile.reglages.qualite = v;
    save(this.kv, this.profile);
    this.applyQualite();
    this.clic();
    this.show();
  }

  exporter(): string {
    return exportCode(this.profile);
  }

  importer(code: string): boolean {
    const p = importCode(code);
    if (!p) {
      this.reglagesMsg = 'Ce code est illisible. Vérifie qu\'il est complet.';
      this.audio.play('refus');
      this.show();
      return false;
    }
    this.profile = p;
    save(this.kv, p);
    this.reglagesMsg = 'Progression chargée !';
    this.audio.play('achat');
    this.show();
    return true;
  }

  clic(): void {
    this.audio.unlock();
    this.audio.play('clic');
  }

  private conseiller = new Bot(false);

  /** Conseil du robot pour l'instant présent (le parcours automatisé le joue au doigt). */
  conseil(): Input | null {
    if (this.etat !== 'course') return null;
    if (this.run.elan >= 1 && this.run.fugueT <= 0) return 'fugue';
    if (this.run.player.flying) return null;
    return this.conseiller.decide(this.run);
  }

  /** Bouton retour du téléphone dans l'appli Android (voir src/native/retour.ts). */
  retour(a: Exclude<ActionRetour, 'quitter'>): void {
    if (a === 'pause' || a === 'reprendre') this.togglePause();
    else if (a === 'resultat') this.finir();
    else {
      this.clic();
      this.ouvrir('titre');
    }
  }

  /**
   * Appli passée derrière (bouton accueil, appel) : la course se met en pause, le profil est
   * sauvegardé et le son se tait ; au retour, la pause attend le joueur.
   */
  veille(active: boolean): void {
    if (active) {
      if (this.etat === 'course') this.togglePause();
      save(this.kv, this.profile);
      this.audio.veille(true);
    } else this.audio.veille(false);
  }

  /** Plumes posées sur le compteur après leur vol (tests). */
  get plumesPosees(): number {
    return this.hud.plumesPosees;
  }

  /** Vrai tant que la main fantôme du premier geste est à l'écran. */
  get mainFantome(): boolean {
    return this.hud.mainVisible;
  }

  /** Accès pour le robot de test de bout en bout. */
  /** Une nuée de pigeons prend peur au passage du messager : froissement d'ailes et plumes en l'air. */
  private envols(): void {
    const p = this.run.player;
    for (const nu of nuees(this.run.cfg.seed, p.z - 2, p.z + ENVOL + 2)) {
      if (this.nueesEnvolees.has(nu.id) || !envolee(nu, p.z)) continue;
      this.nueesEnvolees.add(nu.id);
      this.pigeonsEnvoles += nu.n;
      this.audio.play('envol');
      this.scene.burst('envol', nu.x, 0.6, nu.z);
    }
  }

  /** Banderoles franchies : celle des 100 m claque, celle du record se déchire en confettis. */
  private jalonsPasses(): void {
    const p = this.run.player;
    for (const j of franchis(this.zJalon, p.z, this.scene.recordDistance)) {
      this.jalonsFranchis++;
      this.scene.passage = { z: j.z, record: j.record, age: 0 };
      if (j.record) {
        this.recordBattu = true;
        this.audio.play('record');
        this.scene.burst('confettis', 0, 4.6, j.z);
        this.scene.flash = Math.max(this.scene.flash, 0.35);
        this.hud.toast('Record de distance battu !', 'bonus');
        vibrer(vibeFor('serie'), this.profile.reglages.vibrations && !this.autopilot);
      }
    }
    this.zJalon = p.z;
  }

  get etatCourant(): Etat {
    return this.etat;
  }

  get ecranCourant(): Ecran {
    return this.ecran;
  }

  get scenePublic(): Scene {
    return this.scene;
  }
}
