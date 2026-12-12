import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, '.', '');

  return {
    plugins: [react(), tailwindcss()],
    // GitHub Pages serves the project under /<repo>/. The Express dev/preview
    // server serves it from the root, so the base is only applied at deploy time.
    base: command === 'build' ? '/study-travel-timer/' : '/',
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
