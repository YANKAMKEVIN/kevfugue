/**
 * Pont avec l'appli Android (Capacitor). Dans le navigateur, rien ne change. Dans l'appli, le
 * bouton retour suit actionRetour() au lieu de fermer l'appli en pleine course, et la course se
 * met en pause (son coupé, profil sauvegardé) quand l'appli passe derrière.
 */
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import type { App } from '../ui/app';
import { actionRetour } from './retour';
import { VERSION } from './version';

/** Vrai dans l'appli Android. */
export const isNative = (): boolean => Capacitor.isNativePlatform();

/** Branche le bouton retour et la mise en arrière-plan (sans effet dans le navigateur). */
export function initNatif(app: App): void {
  if (!isNative()) return;
  document.documentElement.classList.add('natif');
  void CapApp.addListener('backButton', () => {
    const a = actionRetour(app.etatCourant, app.ecranCourant);
    console.info(`KEVFUGUE retour : ${a}`);
    if (a === 'quitter') void CapApp.exitApp();
    else app.retour(a);
  });
  // « pause » arrive dès que l'activité passe derrière (bouton accueil, appel) ; appStateChange
  // peut n'arriver qu'au retour dans l'appli.
  void CapApp.addListener('pause', () => app.veille(true));
  void CapApp.addListener('resume', () => app.veille(false));
  void CapApp.addListener('appStateChange', ({ isActive }) => app.veille(!isActive));
  console.info(`KEVFUGUE natif prêt v${VERSION}`);
}
