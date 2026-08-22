import { defineConfig } from 'vite';

export default defineConfig({
  base: '/model/',
  root: 'site',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
});
