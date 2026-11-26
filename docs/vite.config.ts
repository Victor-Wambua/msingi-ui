import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = resolve(import.meta.dirname);
const repo = resolve(root, '..');

// Relative base: the site works from any sub-path (GitHub Pages serves it under /msingi-ui/).
// Keep light-dark(), :dir() and logical properties exactly as authored: do not down-level them.
const targets = { chrome: 123 << 16, safari: (17 << 16) | (5 << 8), firefox: 120 << 16 };

export default defineConfig({
  css: { lightningcss: { targets } },
  root,
  base: './',
  publicDir: resolve(root, 'public'),
  server: { port: 4190, strictPort: false, fs: { allow: [repo] } },
  preview: { port: 4191, strictPort: false },
  resolve: { alias: { '@lib': resolve(repo, 'src') } },
  build: {
    outDir: resolve(root, 'dist'),
    emptyOutDir: true,
    target: 'es2022',
    cssMinify: 'lightningcss',
    cssTarget: ['chrome123', 'safari17.5', 'firefox120'],
    rollupOptions: {
      input: { main: resolve(root, 'index.html'), runtime: resolve(root, 'src/runtime.ts') },
      output: {
        entryFileNames: (chunk) => (chunk.name === 'runtime' ? 'runtime.js' : 'assets/[name]-[hash].js'),
      },
      preserveEntrySignatures: 'exports-only',
    },
  },
});
