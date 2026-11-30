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
  // Événements envoyés par MainActivity (voir pourquoi là-bas) : retour, arrière-plan, retour au premier plan.
  document.addEventListener('kevretour', () => {
    const a = actionRetour(app.etatCourant, app.ecranCourant);
    console.info(`KEVFUGUE retour : ${a}`);
    if (a === 'quitter') void CapApp.exitApp();
    else app.retour(a);
  });
  document.addEventListener('kevpause', () => app.veille(true));
  document.addEventListener('kevreprise', () => app.veille(false));
  console.info(`KEVFUGUE natif prêt v${VERSION}`);
}
