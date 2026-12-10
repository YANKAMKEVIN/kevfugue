/**
 * Parcours automatisé de bout en bout, dans un vrai navigateur (Chromium, format téléphone).
 * Un robot joue AU DOIGT : il demande au jeu le geste conseillé et le fait par un vrai glissement.
 *   accueil → écrans (missions, messagers, défi, réglages) → course au doigt (saut, glisse,
 *   couloirs, Fugue par double tape) → pause → quatre quartiers → chute → relance au sceau →
 *   résultats → rechargement (sauvegarde) → ancienne sauvegarde v1 migrée → achat d'un messager
 *   et d'une amélioration → défi du jour → sauvegarde corrompue (secours) → code de transfert.
 * PARCOURS=complet : course longue de 12 000 m (trois tours des quartiers) en plus.
 * Les captures sont écrites dans captures-e2e/.
 */
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';

const RACINE = new URL('../../dist/', import.meta.url).pathname;
const CAPTURES = process.env.CAPTURES_DIR ?? new URL('../../captures-e2e/', import.meta.url).pathname;
const COMPLET = process.env.PARCOURS === 'complet';
mkdirSync(CAPTURES, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json' };
const serveur = createServer((req, res) => {
  const chemin = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  let f = join(RACINE, chemin);
  if (!f.startsWith(RACINE) || !existsSync(f) || statSync(f).isDirectory()) f = join(RACINE, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' });
  res.end(readFileSync(f));
});
await new Promise((r) => serveur.listen(0, r));
const URL_JEU = `http://127.0.0.1:${serveur.address().port}/`;

let echecs = 0;
const verifier = (cond, message) => {
  if (!cond) {
    echecs++;
    console.error(`  ✗ ${message}`);
  } else console.log(`  ✓ ${message}`);
};

const navigateur = await chromium.launch();
const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, locale: 'fr-FR' });
const page = await contexte.newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') erreurs.push(m.text());
});

const capture = (nom) => page.screenshot({ path: `${CAPTURES}${nom}.png` });
const pause = (ms) => page.waitForTimeout(ms);
const jeu = (fn, arg) => page.evaluate(fn, arg);
const etat = () => jeu(() => window.__kevfugue.etatCourant);
const stats = () => jeu(() => ({ ...window.__kevfugue.run.stats }));

/** Un vrai glissement de doigt (événements de pointeur). */
async function glisser(geste) {
  const cx = 195;
  const cy = 520;
  const d = { gauche: [-90, 0], droite: [90, 0], saut: [0, -110], glisse: [0, 110] }[geste];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + d[0] * 0.5, cy + d[1] * 0.5, { steps: 2 });
  await page.mouse.move(cx + d[0], cy + d[1], { steps: 2 });
  await page.mouse.up();
}

async function doubleTape() {
  await page.mouse.click(195, 500);
  await pause(60);
  await page.mouse.click(195, 500);
}

/** Joue au doigt jusqu'à une distance (ou la fin de course). */
async function jouerAuDoigt(distance) {
  let gestes = 0;
  while (true) {
    const s = await jeu(() => ({ z: window.__kevfugue.run.player.z, e: window.__kevfugue.etatCourant }));
    if (s.e !== 'course' || s.z >= distance) break;
    const c = await jeu(() => window.__kevfugue.conseil());
    if (c === 'fugue') await doubleTape();
    else if (c) await glisser(c);
    if (c) gestes++;
    await pause(15);
  }
  return gestes;
}

async function attendreEtat(e, timeout = 60000) {
  await page.waitForFunction((x) => window.__kevfugue.etatCourant === x, e, { timeout });
}

console.log('Accueil');
await page.goto(URL_JEU);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForFunction(() => !!window.__kevfugue);
await pause(900);
verifier(await page.locator('.logo-fugue').isVisible(), 'le logo est affiché');
verifier((await etat()) === 'titre', 'on démarre sur l\'écran titre');
verifier(await jeu(() => window.__kevfugue.run.player.z > 5), 'la démo court derrière le menu');
await capture('01_titre');

console.log('Écrans du menu');
for (const [action, titre, n] of [['missions', 'Missions', '02_missions'], ['boutique', 'Messagers', '03_messagers'], ['defi', 'Défi du jour', '04_defi'], ['reglages', 'Réglages', '05_reglages']]) {
  await page.click(`[data-action=${action}]`);
  await pause(400);
  verifier((await page.locator('.ecran-tete h2').textContent()) === titre, `écran « ${titre} »`);
  await capture(n);
  await page.click('[data-action=retour]');
  await pause(250);
}
await page.click('[data-action=boutique]');
await page.click('[data-onglet=ameliorations]');
await pause(300);
verifier((await page.locator('.amelio').count()) === 4, 'quatre améliorations en boutique');
await capture('06_ameliorations');
await page.click('[data-action=retour]');

console.log('Course au doigt');
await page.click('[data-action=courir]');
await pause(300);
verifier((await etat()) === 'course', 'la course démarre');
await page.waitForFunction(() => window.__kevfugue.run.player.z > 30);
// Les premiers gestes se font sur un toit dégagé (les obstacles déjà posés sont retirés).
await jeu(() => { const r = window.__kevfugue.run; r.obstacles = []; });
await glisser('saut');
await pause(700);
await glisser('glisse');
await pause(500);
await glisser('gauche');
await pause(300);
await glisser('droite');
await pause(300);
let s = await stats();
verifier(s.sauts >= 1, 'glisser vers le haut fait sauter');
verifier(s.glissades >= 1, 'glisser vers le bas fait glisser');
verifier(s.couloirs >= 2, 'glisser sur les côtés change de couloir');
await jeu(() => { window.__kevfugue.run.elan = 1; });
await doubleTape();
await pause(200);
verifier((await stats()).fugues === 1 && (await etat()) === 'course', 'la double tape déclenche la Fugue quand l\'élan est plein');
await capture('07_fugue');
const gestes = await jouerAuDoigt(650);
s = await stats();
verifier((await etat()) === 'course' && s.distance >= 650, `650 m courus au doigt (${gestes} gestes, ${s.plumes} plumes)`);
{
  const j = await jeu(() => ({ franchis: window.__kevfugue.jalonsFranchis, vues: window.__kevfugue.scenePublic.jalonsDessines }));
  verifier(j.franchis >= 7 && j.vues >= 1, `jalons : ${j.franchis} banderoles de distance franchies en 650 m, ${j.vues} en vue devant`);
}
await capture('08_course');
await pause(800);
const posees = await jeu(() => window.__kevfugue.plumesPosees);
verifier(posees > 0, `les plumes volent jusqu'au compteur (${posees} posées)`);

console.log('Pause');
await page.click('.pause-btn');
await pause(200);
verifier((await etat()) === 'pause', 'le bouton pause arrête la course');
const zPause = await jeu(() => window.__kevfugue.run.player.z);
await pause(500);
verifier((await jeu(() => window.__kevfugue.run.player.z)) === zPause, 'le monde est figé en pause');
await capture('09_pause');
await pause(400);
verifier(Number((await page.locator('.chip-plumes').textContent()).replace(/\D/g, '')) === (await stats()).plumes, 'le compteur affiche toutes les plumes une fois posées');
await page.click('[data-action=reprendre]');
verifier((await etat()) === 'course', 'reprise');

console.log('Les quatre quartiers');
await jeu(() => { const a = window.__kevfugue; a.autopilot = true; a.timeScale = 5; });
for (const [d, nom] of [[1250, '10_lanternes'], [2450, '11_horloges'], [3650, '12_serres']]) {
  await page.waitForFunction((x) => window.__kevfugue.run.player.z > x || window.__kevfugue.etatCourant !== 'course', d, { timeout: 120000 });
  await jeu(() => { window.__kevfugue.timeScale = 1; });
  await pause(900);
  verifier((await etat()) === 'course', `quartier atteint vers ${d} m sans tomber`);
  await capture(nom);
  await jeu(() => { window.__kevfugue.timeScale = 5; });
}
s = await stats();
verifier(s.quartiers >= 4, `les quatre quartiers traversés (${s.quartiers})`);

console.log('Chute, relance et résultats');
await jeu(() => { const a = window.__kevfugue; a.autopilot = false; a.timeScale = 1; });
await page.waitForFunction(() => ['chute', 'relance'].includes(window.__kevfugue.etatCourant), null, { timeout: 60000 });
verifier((await etat()) === 'chute', 'la chute fige l\'image avant la relance');
await pause(120);
await capture('13a_chute');
await attendreEtat('relance');
await pause(300);
await capture('13_relance');
const sceauxAvant = await jeu(() => window.__kevfugue.profile.sceaux);
await page.click('[data-action=relancer]');
await pause(200);
verifier((await etat()) === 'course', 'briser un sceau relance la course');
verifier((await jeu(() => window.__kevfugue.profile.sceaux)) === sceauxAvant - 1, 'le sceau est dépensé');
await attendreEtat('relance');
await pause(300);
const scoreFinal = await jeu(() => Math.floor(window.__kevfugue.run.stats.score));
const plumesCourse = (await stats()).plumes;
await page.click('[data-action=terminer]');
await pause(500);
verifier((await etat()) === 'resultats', 'écran des résultats');
verifier(Number(await page.locator('.res-score').getAttribute('data-score')) === scoreFinal, 'le score affiché est celui de la course');
await capture('14_resultats');
const profil = await jeu(() => ({ ...window.__kevfugue.profile }));
// Si la course a rempli les trois missions, le rang monte et ajoute 150 × rang plumes.
const rangAtteint = await jeu(() => window.__kevfugue.dernierRapport?.rangAtteint ?? null);
const plumesAttendues = plumesCourse + (rangAtteint ? 150 * rangAtteint : 0);
verifier(profil.plumes === plumesAttendues, `les plumes de la course sont créditées (${profil.plumes} pour ${plumesCourse} ramassées${rangAtteint ? `, rang ${rangAtteint} atteint` : ''})`);
verifier(profil.meilleurScore === scoreFinal, 'le record est enregistré');

console.log('Sauvegarde');
await page.reload();
await page.waitForFunction(() => !!window.__kevfugue);
const apres = await jeu(() => ({ plumes: window.__kevfugue.profile.plumes, record: window.__kevfugue.profile.meilleurScore, courses: window.__kevfugue.profile.totaux.courses }));
verifier(apres.plumes === profil.plumes && apres.record === profil.meilleurScore && apres.courses === 1, 'tout est retrouvé après rechargement');

console.log('Ancienne sauvegarde (v1) migrée');
await jeu(() => {
  localStorage.clear();
  localStorage.setItem('kevfugue.sauvegarde', JSON.stringify({ coins: 12000, best: 999, chars: ['lou'], current: 'lou' }));
});
await page.reload();
await page.waitForFunction(() => !!window.__kevfugue);
const migre = await jeu(() => ({ plumes: window.__kevfugue.profile.plumes, v: window.__kevfugue.profile.version, src: window.__kevfugue.source }));
verifier(migre.plumes === 12000 && migre.v === 4 && migre.src === 'reparee', 'la sauvegarde v1 est migrée en v4');

console.log('Boutique');
await page.click('[data-action=boutique]');
await page.click('[data-acheter=tiago]');
await pause(300);
verifier(await jeu(() => window.__kevfugue.profile.owned.includes('tiago') && window.__kevfugue.profile.selected === 'tiago'), 'Tiago acheté et choisi');
verifier((await jeu(() => window.__kevfugue.profile.plumes)) === 10500, 'son prix est débité');
await capture('15_tiago');
await page.click('[data-onglet=ameliorations]');
await page.click('[data-ameliorer=aimant]');
await pause(200);
verifier((await jeu(() => window.__kevfugue.profile.upgrades.aimant)) === 1, 'aimant amélioré');
await page.click('[data-action=retour]');

console.log('Défi du jour');
await page.click('[data-action=defi]');
await page.click('[data-action=lancer-defi]');
await pause(200);
const graine = await jeu(() => window.__kevfugue.run.cfg.seed === window.__kevfugue.daily.seed);
verifier(graine, 'le défi utilise la graine du jour');
await jeu(() => { const a = window.__kevfugue; a.autopilot = true; a.timeScale = 6; });
await page.waitForFunction(() => window.__kevfugue.run.stats.score >= window.__kevfugue.daily.objectif + 50 || window.__kevfugue.etatCourant !== 'course', null, { timeout: 180000 });
await jeu(() => { const a = window.__kevfugue; a.autopilot = false; a.timeScale = 1; a.profile.sceaux = 0; });
await attendreEtat('relance');
await page.click('[data-action=terminer]');
await pause(400);
verifier(await jeu(() => window.__kevfugue.profile.defi.reussi), 'objectif du défi atteint et enregistré');
verifier((await page.locator('.defi-res.ok').count()) === 1, 'le défi réussi est annoncé');
await capture('16_defi_reussi');

console.log('Sauvegarde corrompue');
const plumesSures = await jeu(() => window.__kevfugue.profile.plumes);
await page.click('[data-action=accueil]');
await page.click('[data-action=boutique]');
await page.click('[data-onglet=persos]');
await page.click('[data-choisir=lou]');
await pause(100);
await jeu(() => localStorage.setItem('kevfugue.sauvegarde', '{"v":3,"sum":1,"data":"{\\"plumes\\":999999}"}'));
await page.reload();
await page.waitForFunction(() => !!window.__kevfugue);
await pause(300);
const secours = await jeu(() => ({ src: window.__kevfugue.source, plumes: window.__kevfugue.profile.plumes }));
verifier(secours.src === 'secours' && secours.plumes === plumesSures, 'la copie de secours est restaurée, sans triche');
verifier(await page.locator('.notice').isVisible(), 'le joueur est prévenu');
await capture('17_secours');

console.log('Code de transfert');
await page.click('[data-action=reglages]');
await page.click('[data-action=exporter]');
const code = await page.locator('textarea.code').inputValue();
verifier(code.startsWith('KF4-'), 'un code de transfert est produit');
const autre = await navigateur.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
const p2 = await autre.newPage();
await p2.goto(URL_JEU);
await p2.waitForFunction(() => !!window.__kevfugue);
await p2.click('[data-action=reglages]');
await p2.fill('textarea.code', code);
await p2.click('[data-action=importer]');
const p2plumes = await p2.evaluate(() => window.__kevfugue.profile.plumes);
verifier(p2plumes === secours.plumes, 'la progression passe sur un autre appareil');
await autre.close();

console.log('Réglages');
await page.click('label:has([data-reglage=musique])');
await page.reload();
await page.waitForFunction(() => !!window.__kevfugue);
verifier((await jeu(() => window.__kevfugue.profile.reglages.musique)) === false, 'le réglage de musique est retenu');

if (COMPLET) {
  console.log('Course longue (12 000 m)');
  await page.click('[data-action=courir]');
  await jeu(() => { const a = window.__kevfugue; a.autopilot = true; a.timeScale = 8; });
  const t0 = Date.now();
  await page.waitForFunction(() => window.__kevfugue.run.player.z > 12000 || window.__kevfugue.etatCourant !== 'course', null, { timeout: 40 * 60 * 1000, polling: 1000 });
  const fin = await jeu(() => ({ z: Math.round(window.__kevfugue.run.player.z), e: window.__kevfugue.etatCourant, q: window.__kevfugue.run.stats.quartiers }));
  verifier(fin.e === 'course' && fin.z > 12000, `12 000 m sans chute (${fin.z} m, ${fin.q} quartiers, ${Math.round((Date.now() - t0) / 1000)} s)`);
  await capture('18_longue_course');
}

verifier(erreurs.length === 0, `aucune erreur dans la console${erreurs.length ? ` : ${erreurs.slice(0, 3).join(' | ')}` : ''}`);
await navigateur.close();
serveur.close();
if (echecs) {
  console.error(`\n${echecs} vérification(s) en échec`);
  process.exit(1);
}
console.log('\nParcours complet : tout est vert.');
