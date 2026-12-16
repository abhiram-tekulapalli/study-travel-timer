import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, '.', '');

  return {
    plugins: [react(), tailwindcss()],
    // Root hosting (Vercel / Express) serves from '/'. GitHub Pages deploys
    // override this via `npm run build:pages` (`vite build --base=/study-travel-timer/`).
    base: '/',
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR can be disabled via DISABLE_HMR env var if needed.
      hmr: env.DISABLE_HMR !== 'true',
    },
  };
});
