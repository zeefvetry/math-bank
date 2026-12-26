import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
import { handleLocalApi } from '../../scripts/local-api-bridge.mjs';

const localApiPlugin: Plugin = {
  name: 'math-quest-local-api',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      void handleLocalApi(req, res, next);
    });
  },
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      void handleLocalApi(req, res, next);
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), localApiPlugin],
  resolve: {
    alias: {
      '@math-quest/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)),
    },
  },
  server: {
    port: 5173,
  },
});
