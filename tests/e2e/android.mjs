/**
 * Parcours complet de l'appli Android de KEVFUGUE sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, écrans du
 * menu au doigt, course lancée, vrais glissements (saut, glissade, couloirs), Fugue au doigt,
 * bouton retour (menus, pause, reprise, résultats, accueil), arrière-plan (course en pause,
 * profil sauvegardé), paysage, cadence d'images, puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const etat = (page) => page.evaluate(() => window.__kevfugue.etatCourant);
const stats = (page) => page.evaluate(() => ({ ...window.__kevfugue.run.stats }));
/** Toit dégagé devant le messager (l'émulateur logiciel est trop lent pour esquiver à temps). */
const degager = (page) => page.evaluate(() => { window.__kevfugue.run.obstacles = []; });

/** Vrai glissement du doigt au milieu de l'écran. */
async function glisser(page, geste) {
  const v = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  const d = { saut: [0, -1], glisse: [0, 1], gauche: [-1, 0], droite: [1, 0] }[geste];
  const a = await screenPoint(page, v.w / 2, v.h * 0.6);
  const b = await screenPoint(page, v.w / 2 + d[0] * 90, v.h * 0.6 + d[1] * 90);
  await sh(`input swipe ${a.x} ${a.y} ${b.x} ${b.y} 120`);
}

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => window.__kevfugue?.etatCourant === 'titre' && !!document.querySelector('[data-action=courir]'), 30000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  check(await page.evaluate(() => window.__kevfugue.run.player.z > 5), 'la démo court derrière le menu');
  await page.evaluate(() => Promise.all(['800 20px "Baloo 2"', 'italic 900 20px Fraunces'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Baloo 2', 'Fraunces'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVFUGUE natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-titre');

  // Écrans du menu au doigt ; le bouton retour ramène à l'accueil.
  for (const e of ['missions', 'boutique']) {
    await tapOn(page, `[data-action=${e}]`);
    await until(page, `écran ${e} au toucher`, (x) => window.__kevfugue.ecranCourant === x, 8000, e);
    if (e === 'boutique') await shot('2-messagers');
    await back();
    if (await until(page, `retour depuis ${e} : accueil`, () => window.__kevfugue.ecranCourant === 'titre', 8000)) check(true, `retour depuis l'écran ${e} : accueil`);
    else await diag(`retour depuis ${e}`);
  }

  // Course au doigt, monde ralenti pour que l'émulateur suive les gestes.
  await tapOn(page, '[data-action=courir]');
  if (!(await until(page, 'la course démarre au toucher de « Courir »', () => window.__kevfugue.etatCourant === 'course', 10000))) throw new Error('la course n’a pas démarré');
  await page.evaluate(() => { window.__kevfugue.timeScale = 0.3; });
  await page.waitForFunction(() => window.__kevfugue.run.player.z > 8, null, { timeout: 20000 });
  // La glissade d'abord : vers le bas en plein saut, c'est un plongeon, pas une glissade.
  // Chaque geste est rejoué si l'émulateur lent l'a perdu (le compteur du jeu n'a pas bougé).
  const compteur = { glisse: 'glissades', saut: 'sauts', gauche: 'couloirs', droite: 'couloirs' };
  for (const g of ['glisse', 'saut', 'gauche', 'droite']) {
    const avant = (await stats(page))[compteur[g]];
    for (let k = 0; k < 3 && (await stats(page))[compteur[g]] === avant; k++) {
      await degager(page);
      await glisser(page, g);
      await sleep(1500);
    }
  }
  let s = await stats(page);
  check(s.sauts >= 1, `glisser vers le haut fait sauter (${s.sauts})`);
  check(s.glissades >= 1, `glisser vers le bas fait glisser (${s.glissades})`);
  check(s.couloirs >= 2, `glisser sur les côtés change de couloir (${s.couloirs})`);
  await degager(page);
  await page.evaluate(() => { window.__kevfugue.run.elan = 1; });
  await sleep(500);
  await tapOn(page, '.fugue-btn');
  check(await page.waitForFunction(() => window.__kevfugue.run.stats.fugues >= 1, null, { timeout: 5000 }).then(() => true, () => false), 'le bouton FUGUE déclenche la Fugue quand l’élan est plein');
  check((await etat(page)) === 'course', 'la course continue sous les gestes');
  await shot('3-course');

  // Pilote automatique pour mesurer la cadence d'images en pleine course.
  await page.evaluate(() => { const a = window.__kevfugue; a.timeScale = 1; a.autopilot = true; });
  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en course : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur sans carte graphique)`);

  // Bouton retour du téléphone : pause (monde figé), puis reprise.
  await back();
  if (await until(page, 'retour en course : pause', () => window.__kevfugue.etatCourant === 'pause', 8000)) check(true, "retour en course : pause (l'appli ne se ferme pas)");
  else await diag('retour en course');
  const z = await page.evaluate(() => window.__kevfugue.run.player.z);
  await sleep(800);
  check((await page.evaluate(() => window.__kevfugue.run.player.z)) === z, 'le monde est figé en pause');
  await shot('4-pause');
  await back();
  if (await until(page, 'retour en pause : reprise', () => window.__kevfugue.etatCourant === 'course', 8000)) check(true, 'retour en pause : la course reprend');

  // Arrière-plan (bouton accueil) : course en pause et profil sauvegardé.
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kevfugue')).forEach((k) => localStorage.removeItem(k)));
  await homeAndBack();
  await sleep(1500);
  const sauve = await page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('kevfugue')));
  if (!check((await etat(page)) === 'pause' && sauve, `après un passage en arrière-plan : course en pause, profil sauvegardé (${sauve})`)) await diag('après accueil');

  // Paysage (téléphone tenu à l'horizontale), en pause.
  if ((await etat(page)) !== 'pause') await back();
  await rotate(page, 1);
  const land = await page.evaluate(() => {
    const inside = (sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    const c = document.querySelector('canvas').getBoundingClientRect();
    return { w: innerWidth, h: innerHeight, landscape: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, canvas: c.width >= innerWidth - 1 && c.height >= innerHeight - 1, reprendre: inside('[data-action=reprendre]') };
  });
  check(land.landscape && !land.overflow && land.canvas && land.reprendre, `paysage : toits plein écran et bouton « Reprendre » entier (${JSON.stringify(land)})`);
  await shot('5-paysage');
  await rotate(page, 0);

  // Fin de course depuis la pause, résultats, retour à l'accueil puis sortie de l'appli.
  await tapOn(page, '[data-action=abandonner]');
  await until(page, 'résultats', () => window.__kevfugue.etatCourant === 'resultats', 10000);
  await shot('6-resultats');
  check(await page.evaluate(() => window.__kevfugue.profile.totaux.courses === 1), 'la course est comptée dans le profil');
  await back();
  if (await until(page, 'retour depuis les résultats : accueil', () => window.__kevfugue.etatCourant === 'titre' && window.__kevfugue.ecranCourant === 'titre', 8000)) check(true, 'retour depuis les résultats : accueil');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis l'accueil : l'appli se ferme")) await diag("retour à l'accueil");
} catch (e) {
  error = e;
}
await finish(error);
