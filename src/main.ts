import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/fraunces/latin-700-italic.css';
import '@fontsource/fraunces/latin-900-italic.css';
import './styles.css';
import { App } from './ui/app';

const racine = document.getElementById('jeu');
if (!racine) throw new Error('Élément #jeu introuvable');
const app = new App(racine);

declare global {
  interface Window {
    __kevfugue?: App;
  }
}
window.__kevfugue = app;

if ('serviceWorker' in navigator && location.protocol === 'https:' && import.meta.env.PROD && import.meta.env.MODE !== 'single') {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
