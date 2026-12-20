/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The SPA sits behind nginx at https://localhost:8443 in development; nginx
// routes /api to Django, so no dev proxy is needed here.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./', import.meta.url)) },
  },
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    allowedHosts: true,
    hmr: { clientPort: 8443, protocol: 'wss' },
  },
  build: {
    // maps for error reporting only: no sourceMappingURL comment, and nginx
    // returns 404 for .map files
    sourcemap: 'hidden',
    // the mui chunk (MUI + Emotion + the icons Material React Table pulls in)
    // is ~610 kB minified, ~180 kB gzipped, and cached long-term by nginx
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('material-react-table') || id.includes('@tanstack')) return 'material-react-table';
          if (id.includes('@mui') || id.includes('@emotion')) return 'mui';
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: false,
    include: ['src/**/*.test.{ts,tsx}', 'app/**/*.test.{ts,tsx}'],
    css: false,
  },
});
