import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-800.css';
import './styles/police.css';
import './styles.css';
import './styles/papier.css';
import './styles/titre.css';
import './styles/menus.css';
import './styles/hud.css';
import './styles/guide.css';
import './styles/fin.css';
import { App } from './ui/app';
import { initNatif, isNative } from './native/natif';

const racine = document.getElementById('jeu');
if (!racine) throw new Error('Élément #jeu introuvable');
const app = new App(racine);

declare global {
  interface Window {
    __kevfugue?: App;
  }
}
window.__kevfugue = app;
initNatif(app);

// Hors ligne : service worker sur le web ; l'appli Android embarque déjà tous ses fichiers.

if ('serviceWorker' in navigator && !isNative() && location.protocol === 'https:' && import.meta.env.PROD && import.meta.env.MODE !== 'single') {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
