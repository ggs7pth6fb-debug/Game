import { defineConfig } from 'vite';

export default defineConfig({
  base: '/Game/',
  build: { target: 'safari16', chunkSizeWarningLimit: 700 },
});
