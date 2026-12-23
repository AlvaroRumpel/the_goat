import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:8788' } },   // duelo: npm run dev:duelo em outro terminal
  build: {
    rollupOptions: {
      input: [
        'index.html',
        'lab.html',
        'como-jogar.html',
        'sobre.html',
        'privacidade.html',
        'termos.html',
        'guia-draft.html',
        'guia-atributos.html',
        'guia-modos.html',
        'guia-veredito.html',
        'en/how-to-play.html',
        'en/about.html',
        'en/privacy.html',
        'en/terms.html',
        'en/draft-guide.html',
        'en/attributes-guide.html',
        'en/game-modes.html',
        'en/goat-verdict.html',
        '404.html',
      ],
    },
  },
  test: {
    environment: 'node',
    // calibration roda ~7min (travas de distribuição com N=600); fica em projeto próprio
    // para `npm test` seguir rápido. Ver HANDOFF "Débitos deferidos".
    projects: [
      {
        extends: true,
        test: { name: 'unit', exclude: ['**/node_modules/**', '**/calibration*.test.ts'] },
      },
      {
        extends: true,
        test: { name: 'calibration', include: ['tests/engine/calibration*.test.ts'] },
      },
    ],
  },
})
