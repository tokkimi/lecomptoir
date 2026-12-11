import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import legacy from '@vitejs/plugin-legacy'

export default defineConfig({
  plugins: [react(),
    // anciennes télés (LG / Samsung avant 2022, vieux navigateurs) : code adapté + compléments chargés seulement par elles
    legacy({ targets: ['chrome >= 53', 'safari >= 11', 'firefox >= 60', 'edge >= 79'], modernTargets: ['chrome >= 64', 'safari >= 12', 'firefox >= 67', 'edge >= 79'], modernPolyfills: true })],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  // index.html = admin (points de vente, écrans, playlists, médiathèque) · diffusion.html = page ouverte sur chaque télé
  build: { rollupOptions: { input: {
    main: path.resolve(__dirname, 'index.html'),
    diffusion: path.resolve(__dirname, 'diffusion.html'),
    // écrans de prix (menu.html?n=1..4) : pages animées, rendues ensuite en vidéos pour la médiathèque
    menu: path.resolve(__dirname, 'menu.html'),
  } } },
})
