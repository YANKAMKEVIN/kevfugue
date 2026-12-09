/**
 * Grille tirée du top 10 mobile, mesurée dans un vrai navigateur sur deux téléphones debout
 * (412 × 915 et 360 × 640) :
 *   accueil à un seul gros bouton sous le pouce → un toucher avant de jouer → main fantôme qui ne
 *   prend aucun toucher, cible éclairée, reste assombri, monde ralenti → premier geste en moins de
 *   10 s → la main s'efface et ne revient plus → chute qui dit pourquoi et se relance en un toucher →
 *   résultats en file, prochaine récompense en dernier → contrastes (4,5:1) et cibles (48 px) partout.
 * L'habillage « sacoche de messager » est mesuré au passage : verbe « Livrer », pli, timbres, Yellowtail.
 * Les captures sont écrites dans captures-e2e/.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { cibles, contrastes, luminance, servir } from './grille-kit.mjs';

const CAPTURES = process.env.CAPTURES_DIR ?? new URL('../../captures-e2e/', import.meta.url).pathname;
mkdirSync(CAPTURES, { recursive: true });

let echecs = 0;
const verifier = (cond, message) => {
  if (!cond) {
    echecs++;
    console.error(`  ✗ ${message}`);
  } else console.log(`  ✓ ${message}`);
  return !!cond;
};

const srv = await servir();
const navigateur = await chromium.launch();

/** Luminance moyenne d'un carré de l'écran, centré sur (x, y) en fractions de l'écran. */
async function clarte(page, x, y) {
  const { width, height } = page.viewportSize();
  const cote = 40;
  const png = await page.screenshot({ scale: 'css', clip: { x: Math.round(x * width - cote / 2), y: Math.round(y * height - cote / 2), width: cote, height: cote } });
  const { data } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let somme = 0;
  for (let i = 0; i < data.length; i += 3) somme += luminance([data[i], data[i + 1], data[i + 2]]);
  return somme / (data.length / 3);
}

async function telephone(largeur, hauteur) {
  const nom = `${largeur}x${hauteur}`;
  console.log(`\nTéléphone ${largeur} × ${hauteur}`);
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, hasTouch: true, locale: 'fr-FR', reducedMotion: 'no-preference' });
  const page = await contexte.newPage();
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') erreurs.push(m.text());
  });
  const pause = (ms) => page.waitForTimeout(ms);
  const jeu = (fn, arg) => page.evaluate(fn, arg);
  const etat = () => jeu(() => window.__kevfugue.etatCourant);
  const capture = (n) => page.screenshot({ path: `${CAPTURES}grille_${nom}_${n}.png` });
  const toucher = async (sel) => {
    const b = await page.locator(sel).boundingBox();
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  };

  /** Cibles d'au moins 48 px, textes d'au moins 12 px et à 4,5:1 au moins sur l'écran affiché. */
  async function lisible(ecran, options) {
    const petites = (await cibles(page)).filter((c) => c.w < 48 || c.h < 48);
    verifier(petites.length === 0, `${ecran} : toutes les cibles font au moins 48 px${petites.length ? ` (trop petites : ${petites.map((c) => `${c.nom} ${c.w}×${c.h}`).join(', ')})` : ''}`);
    const mesures = await contrastes(page, options);
    const faibles = mesures.filter((m) => m.ratio < 4.5 || m.pire < 4.5);
    const mini = Math.min(...mesures.map((m) => Math.min(m.ratio, m.pire)));
    const menus = mesures.filter((m) => m.taille < 12);
    verifier(menus.length === 0, `${ecran} : aucun texte sous 12 px${menus.length ? ` (${menus.map((m) => `« ${m.texte} » ${m.taille}`).join(', ')})` : ''}`);
    verifier(mesures.length > 0 && faibles.length === 0, `${ecran} : ${mesures.length} textes à 4,5:1 au moins (le plus faible : ${mini.toFixed(1)}:1)${faibles.length ? ` ; sous la barre : ${faibles.map((m) => `« ${m.texte} » ${m.ratio.toFixed(2)} / ${m.pire.toFixed(2)}`).join(', ')}` : ''}`);
  }

  // ----- Lancement et accueil -----
  const t0 = Date.now();
  await page.goto(srv.url);
  await page.waitForSelector('[data-action=courir]');
  const pret = Date.now() - t0;
  verifier(pret < 4000, `premier écran prêt en ${pret} ms, sans logo de studio (moins de 4 s)`);
  await pause(700);
  await capture('1_accueil');
  const b = await page.locator('[data-action=courir]').boundingBox();
  const centre = (b.y + b.height / 2) / hauteur;
  verifier(b.width >= 240 && b.height >= 52, `pli « Livrer » : ${Math.round(b.width)} × ${Math.round(b.height)} px (au moins 240 × 52)`);
  verifier(centre >= 0.72 && centre <= 0.79, `pli « Livrer » centré à ${(centre * 100).toFixed(1)} % de la hauteur (entre 72 et 79 %)`);
  verifier(Math.abs(b.x + b.width / 2 - largeur / 2) < 2, 'pli « Livrer » centré en largeur');
  // ----- Habillage : la sacoche du messager -----
  const habit = await jeu(async () => {
    await document.fonts.ready;
    const q = (s) => document.querySelector(s);
    const verbe = q('[data-action=courir] .btn-titre');
    const pliS = getComputedStyle(q('[data-action=courir]'));
    const logo = q('.logo').getBoundingClientRect();
    const timbre = getComputedStyle(q('.timbre-titre'));
    return {
      verbe: verbe.textContent,
      police: getComputedStyle(verbe).fontFamily,
      chargee: document.fonts.check('32px Yellowtail') && [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Yellowtail' && f.status === 'loaded'),
      titre: q('.logo-fugue').textContent,
      policeTitre: getComputedStyle(q('.logo-fugue')).fontFamily,
      rayon: parseFloat(pliS.borderTopLeftRadius),
      avion: pliS.backgroundImage.includes('repeating-linear-gradient'),
      sceau: !!q('[data-action=courir] .pli-sceau svg'),
      dents: timbre.borderTopStyle,
      centreLogo: (logo.left + logo.width / 2) / innerWidth,
      logoDedans: logo.left >= 0 && logo.top >= 0,
      tuiles: [...document.querySelectorAll('.tuile')].map((t) => getComputedStyle(t).borderTopStyle),
      vent: getComputedStyle(q('.logo')).animationName,
      distants: performance.getEntriesByType('resource').map((r) => r.name).filter((n) => !n.startsWith(location.origin)),
    };
  });
  verifier(habit.verbe === 'Livrer' && /Yellowtail/.test(habit.police), `le verbe du jeu est « ${habit.verbe} », écrit en Yellowtail`);
  verifier(habit.chargee && habit.distants.length === 0, `Yellowtail est chargée depuis les fichiers du jeu, aucun appel distant${habit.distants.length ? ` (${habit.distants.join(', ')})` : ''}`);
  verifier(habit.titre === 'Run Kev Run' && /Yellowtail/.test(habit.policeTitre) && habit.dents === 'dotted', 'le titre est un timbre dentelé, lettré en Yellowtail');
  verifier(habit.centreLogo < 0.46 && habit.logoDedans, `le timbre est posé à gauche, pas en affiche centrée (centre à ${(habit.centreLogo * 100).toFixed(0)} % de la largeur)`);
  verifier(habit.rayon <= 4 && habit.avion && habit.sceau, `le bouton d'action est un pli : angles vifs (${habit.rayon} px), liseré « par avion », sceau de cire`);
  verifier(habit.tuiles.length === 3 && habit.tuiles.every((t) => t === 'dotted'), 'les trois entrées du menu sont des timbres dentelés');
  verifier(habit.vent === 'vent', 'le timbre du titre bat au vent (mouvement signature)');
  const boutons = await page.locator('.couche button').evaluateAll((els) => els.map((e) => ({ principal: e.classList.contains('btn-principal'), degrade: getComputedStyle(e).backgroundImage !== 'none', ombre: getComputedStyle(e).boxShadow !== 'none' })));
  verifier(boutons.filter((x) => x.principal).length === 1, `un seul gros bouton à l'accueil (${boutons.length - 1} entrées discrètes autour)`);
  verifier(boutons.filter((x) => !x.principal).every((x) => !x.degrade && !x.ombre), 'une seule couleur d\'action : les autres entrées n\'ont ni dégradé ni relief');
  const corps = await jeu(() => {
    const r = document.querySelector('[data-action=courir]').getBoundingClientRect();
    const m = document.querySelector('.titre-menu').getBoundingClientRect();
    return { sousLeBouton: m.top - r.bottom, debord: document.documentElement.scrollWidth > innerWidth + 1, menuBas: m.bottom <= innerHeight };
  });
  verifier(corps.sousLeBouton >= 16 && corps.menuBas && !corps.debord, `le menu discret reste sous le bouton (${Math.round(corps.sousLeBouton)} px plus bas), sans débordement`);
  await lisible('accueil');

  // ----- Écrans du menu : cibles et contrastes -----
  for (const [action, titre] of [['missions', 'missions'], ['boutique', 'messagers'], ['defi', 'défi du jour'], ['reglages', 'réglages']]) {
    await page.click(`[data-action=${action}]`);
    await pause(500);
    await lisible(titre);
    if (action === 'boutique') {
      await page.click('[data-onglet=ameliorations]');
      await pause(300);
      await lisible('améliorations');
      verifier((await page.locator('.pips-texte').first().textContent()) === 'niv. 0/5', 'niveau d\'amélioration écrit en chiffres, pas seulement en crans de couleur');
      verifier((await page.locator('[data-ameliorer=aimant] .ico').count()) === 2, 'achat hors de portée : un cadenas en plus de la teinte éteinte');
    }
    await page.click('[data-action=retour]');
    await pause(250);
  }

  // ----- Un toucher, et on joue -----
  const depart = Date.now();
  let touchers = 0;
  await toucher('[data-action=courir]');
  touchers++;
  await page.waitForFunction(() => window.__kevfugue.etatCourant === 'course', null, { timeout: 5000 });
  verifier(touchers <= 2, `${touchers} toucher entre l'accueil et la course (2 au plus)`);

  // ----- Main fantôme -----
  await page.waitForFunction(() => window.__kevfugue.mainFantome, null, { timeout: 5000 });
  await pause(450);
  const main = page.locator('.main-fantome');
  verifier(await main.isVisible(), 'la main fantôme montre le premier geste');
  verifier((await page.locator('.guide-texte').textContent()).startsWith('Glisse vers '), `consigne courte sous la main : « ${await page.locator('.guide-texte').textContent()} »`);
  const prise = await jeu(() => {
    const g = document.querySelector('.guide');
    const m = document.querySelector('.main-fantome').getBoundingClientRect();
    const dessous = document.elementFromPoint(m.left + m.width / 2, m.top + m.height / 2);
    return { pe: getComputedStyle(g).pointerEvents, traverse: !dessous?.closest('.guide'), fleche: !!document.querySelector('.guide-fleche svg') };
  });
  verifier(prise.pe === 'none' && prise.traverse, 'la main ne prend aucun toucher (pointer-events: none, le doigt passe à travers)');
  verifier(prise.fleche, 'le sens du geste est aussi dessiné (chevron), pas seulement animé');
  // Cible éclairée, reste assombri : on compare l'écran avec et sans le voile, monde figé.
  await jeu(() => { window.__kevfugue.timeScale = 0; });
  await pause(120);
  const avec = { coin: await clarte(page, 0.6, 0.17), cible: await clarte(page, 0.5, 0.7) };
  await jeu(() => { document.querySelector('.guide-voile').style.visibility = 'hidden'; });
  const sans = { coin: await clarte(page, 0.6, 0.17), cible: await clarte(page, 0.5, 0.7) };
  await jeu(() => { document.querySelector('.guide-voile').style.visibility = ''; });
  verifier(avec.coin < sans.coin * 0.6, `le reste de l'écran est assombri (clarté ×${(avec.coin / sans.coin).toFixed(2)} hors du halo)`);
  verifier(Math.abs(avec.cible - sans.cible) <= sans.cible * 0.08 + 0.002, `le coureur reste en pleine lumière (clarté ×${(avec.cible / sans.cible).toFixed(2)} dans le halo)`);
  await capture('2_main_fantome');
  await lisible('course guidée');
  await jeu(() => { window.__kevfugue.timeScale = 1; });
  // Monde ralenti tant que la main attend.
  const z0 = await jeu(() => window.__kevfugue.run.player.z);
  await pause(600);
  const vitesse = ((await jeu(() => window.__kevfugue.run.player.z)) - z0) / 0.6;
  verifier(vitesse > 0.5 && vitesse < 7, `le monde tourne au ralenti pendant la leçon (${vitesse.toFixed(1)} m/s au lieu de 11)`);

  // ----- Premier geste : un vrai glissement, à travers la main -----
  const sens = await jeu(() => document.querySelector('.guide').className);
  const d = sens.includes('vers-bas') ? [0, 110] : sens.includes('vers-gauche') ? [-100, 0] : sens.includes('vers-droite') ? [100, 0] : [0, -110];
  const m = await main.boundingBox();
  const [cx, cy] = [m.x + m.width / 2, m.y + m.height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + d[0] * 0.5, cy + d[1] * 0.5, { steps: 2 });
  await page.mouse.move(cx + d[0], cy + d[1], { steps: 2 });
  await page.mouse.up();
  await page.waitForFunction(() => { const s = window.__kevfugue.run.stats; return s.sauts + s.glissades + s.couloirs > 0; }, null, { timeout: 3000 }).catch(() => {});
  const premier = (Date.now() - depart) / 1000;
  const fait = await jeu(() => { const s = window.__kevfugue.run.stats; return s.sauts + s.glissades + s.couloirs; });
  verifier(fait >= 1, 'le glissement fait à travers la main est bien joué');
  verifier(Date.now() - t0 < 60000 && premier < 10, `premier geste ${premier.toFixed(1)} s après le toucher de « Livrer » (moins de 10 s)`);
  await page.waitForFunction(() => !window.__kevfugue.mainFantome, null, { timeout: 3000 }).catch(() => {});
  await pause(400);
  verifier(!(await main.isVisible()) && !(await jeu(() => window.__kevfugue.mainFantome)), 'la main s\'efface dès le premier geste');
  verifier(await jeu(() => window.__kevfugue.profile.premierGeste && JSON.parse(JSON.parse(localStorage.getItem('kevfugue.sauvegarde')).data).premierGeste === true), 'premier geste retenu dans la sauvegarde');
  const z1 = await jeu(() => window.__kevfugue.run.player.z);
  await pause(600);
  const pleine = ((await jeu(() => window.__kevfugue.run.player.z)) - z1) / 0.6;
  verifier(pleine > vitesse * 1.8, `le monde reprend sa vitesse (${pleine.toFixed(1)} m/s)`);
  // La règle suivante arrive seule, en jouant.
  await page.waitForFunction(() => window.__kevfugue.run.player.z > 26 && document.querySelector('.hint.on'), null, { timeout: 8000 }).catch(() => {});
  verifier(await page.locator('.hint.on .hint-texte').isVisible(), `une règle à la fois : « ${await page.locator('.hint-texte').textContent().catch(() => '')} »`);
  // La ville vit : les pigeons posés devant le messager se sont envolés à son passage, dès la première seconde.
  const pigeons = await jeu(() => window.__kevfugue.pigeonsEnvoles);
  verifier(pigeons >= 15, `deux nuées de pigeons se sont envolées au passage du messager (${pigeons} oiseaux)`);
  await pause(300);
  await capture('3_consigne');
  await lisible('course');

  // ----- Chute : courte, dit pourquoi, relance en un toucher -----
  await jeu(() => { window.__kevfugue.timeScale = 4; });
  await page.waitForFunction(() => window.__kevfugue.etatCourant === 'relance', null, { timeout: 90000 });
  // Le pilote suspend le compte à rebours de la relance, le temps de mesurer l'écran.
  await jeu(() => { const a = window.__kevfugue; a.timeScale = 1; a.autopilot = true; });
  await pause(500);
  await capture('4_chute');
  const chute = await jeu(() => ({
    titre: document.querySelector('.relance h2').textContent,
    raison: document.querySelector('.relance-raison').textContent,
    principaux: document.querySelectorAll('.relance .btn-principal').length,
    mots: document.querySelector('.relance .panneau').textContent.split(/\s+/).length,
  }));
  verifier(chute.raison.length > 20 && chute.mots <= 45, `la chute dit pourquoi, en peu de mots : « ${chute.titre} » « ${chute.raison} »`);
  verifier(chute.principaux === 1, 'un seul bouton d\'action sur l\'écran de chute');
  await lisible('chute', { ignorer: '.hud' });
  await toucher('[data-action=relancer]');
  await jeu(() => { window.__kevfugue.autopilot = false; });
  await pause(200);
  verifier((await etat()) === 'course', 'avec un sceau : on repart en un toucher');
  verifier(!(await jeu(() => window.__kevfugue.mainFantome)), 'la main ne revient pas après la relance');
  // Sans sceau : « Nouvelle tournée » relance aussitôt une course, la précédente est comptée.
  await jeu(() => { const a = window.__kevfugue; a.profile.sceaux = 0; a.timeScale = 4; });
  await page.waitForFunction(() => window.__kevfugue.etatCourant === 'relance', null, { timeout: 90000 });
  await jeu(() => { window.__kevfugue.timeScale = 1; });
  await pause(400);
  verifier((await page.locator('[data-action=relancer]').count()) === 0 && (await page.locator('.relance .btn-principal').count()) === 1, 'sans sceau : le pli devient « Nouvelle tournée »');
  await lisible('chute sans sceau', { ignorer: '.hud' });
  await toucher('[data-action=rejouer-vite]');
  await pause(300);
  const relance = await jeu(() => ({ e: window.__kevfugue.etatCourant, courses: window.__kevfugue.profile.totaux.courses, z: window.__kevfugue.run.player.z, main: window.__kevfugue.mainFantome }));
  verifier(relance.e === 'course' && relance.courses === 1 && relance.z < 30, 'sans sceau : une nouvelle course part en un toucher, la précédente est enregistrée');
  verifier(!relance.main, 'la main ne revient pas à la course suivante');

  // ----- Résultats : en file, prochaine récompense en dernier -----
  await jeu(() => { window.__kevfugue.timeScale = 4; });
  await page.waitForFunction(() => window.__kevfugue.etatCourant === 'relance', null, { timeout: 90000 });
  await jeu(() => { window.__kevfugue.timeScale = 1; });
  await toucher('[data-action=terminer]');
  await page.waitForFunction(() => window.__kevfugue.etatCourant === 'resultats');
  const file = await page.locator('.resultats .file').evaluateAll((els) => els.map((e) => ({ classe: e.className.replace(/\s*file\s*/, ' ').trim(), i: Number(e.style.getPropertyValue('--i')), delai: parseFloat(getComputedStyle(e).animationDelay), duree: parseFloat(getComputedStyle(e).animationDuration) })));
  verifier(file.length >= 5 && file.every((f, k) => f.i === k && Math.abs(f.delai - k * 0.3) < 0.001), `les ${file.length} blocs arrivent en file, toutes les 300 ms (${file.map((f) => f.delai.toFixed(1)).join(' · ')} s)`);
  verifier(file.at(-1).classe.includes('res-suite'), 'la prochaine récompense arrive en dernier');
  verifier(file.every((f) => f.duree >= 0.3 && f.duree <= 0.45), `chaque bloc rebondit en ${file[0].duree * 1000} ms (entre 300 et 450)`);
  const rejouer = await page.locator('[data-action=rejouer]').boundingBox();
  verifier(rejouer.width >= 240 && rejouer.height >= 52 && rejouer.y + rejouer.height <= hauteur, `« Nouvelle tournée » utilisable tout de suite, entier à l'écran (${Math.round(rejouer.width)} × ${Math.round(rejouer.height)} px)`);
  await pause(file.length * 300 + 500);
  await capture('5_resultats');
  const res = await jeu(() => ({
    titre: document.querySelector('.res-titre').textContent,
    phrase: document.querySelector('.res-phrase').textContent,
    suite: document.querySelector('.res-suite').textContent,
    dedans: document.querySelector('.resultats .panneau').getBoundingClientRect().top >= 0 && document.querySelector('.resultats .panneau').getBoundingClientRect().bottom <= innerHeight,
  }));
  verifier(res.titre.length > 3 && / m/.test(res.phrase), `titre « ${res.titre} » et phrase qui nomme la performance : « ${res.phrase} »`);
  verifier(/rang|record/.test(res.suite), `prochaine récompense : « ${res.suite} »`);
  verifier(res.dedans, 'le panneau des résultats tient dans l\'écran');
  await lisible('résultats');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  verifier((await page.locator('.resultats .file').evaluateAll((els) => els.every((e) => parseFloat(getComputedStyle(e).animationDelay) === 0))), 'mouvement réduit : plus aucun délai, tout est là d\'emblée');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // ----- Au retour : plus de main -----
  await page.reload();
  await page.waitForSelector('[data-action=courir]');
  await toucher('[data-action=courir]');
  await page.waitForFunction(() => window.__kevfugue.etatCourant === 'course' && window.__kevfugue.run.player.z > 8, null, { timeout: 8000 });
  verifier(!(await jeu(() => window.__kevfugue.mainFantome)) && !(await main.isVisible()), 'après rechargement, la main fantôme ne revient pas');
  verifier(erreurs.length === 0, `aucune erreur dans la console${erreurs.length ? ` : ${erreurs.slice(0, 3).join(' | ')}` : ''}`);
  await contexte.close();
}

try {
  await telephone(412, 915);
  await telephone(360, 640);
} catch (e) {
  echecs++;
  console.error(`  ✗ exception : ${e.stack ?? e}`);
}
await navigateur.close();
srv.fermer();
if (echecs) {
  console.error(`\n${echecs} vérification(s) de la grille en échec`);
  process.exit(1);
}
console.log('\nGrille top 10 : tout est vert.');
