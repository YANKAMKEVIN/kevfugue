import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Version fichier unique : icône intégrée, sans manifeste ni fichiers annexes. */
function autonome(): Plugin {
  return {
    name: 'kevfugue-autonome',
    transformIndexHtml(html) {
      const icone = `data:image/svg+xml;base64,${readFileSync('public/icone.svg').toString('base64')}`;
      return html
        .replace(/\s*<link rel="apple-touch-icon"[^>]*>/, '')
        .replace(/\s*<link rel="manifest"[^>]*>/, '')
        .replace('href="./icone.svg"', `href="${icone}"`);
    },
  };
}

// `--mode single` produit un unique fichier HTML autonome (aperçu, partage).
export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'single' ? false : 'public',
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    target: 'es2020',
    assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
  },
  plugins: mode === 'single' ? [viteSingleFile(), autonome()] : [],
}));
