import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

// One entry per component so consumers can import only what they use.
const components = readdirSync('src/components')
  .filter((f) => f.endsWith('.ts'))
  .map((f) => f.replace(/\.ts$/, ''));

const entry: Record<string, string> = { index: 'src/index.ts' };
for (const c of components) entry[c] = `src/components/${c}.ts`;
entry.phone = 'src/phone.ts';

// Keep light-dark(), :dir() and logical properties exactly as authored: do not down-level them.
const targets = { chrome: 123 << 16, safari: (17 << 16) | (5 << 8), firefox: 120 << 16 };

export default defineConfig({
  css: { lightningcss: { targets } },
  build: {
    target: 'es2022',
    cssMinify: 'lightningcss',
    cssTarget: ['chrome123', 'safari17.5', 'firefox120'],
    sourcemap: false,
    lib: { entry, formats: ['es'] },
    rollupOptions: {
      output: { chunkFileNames: 'chunks/[name]-[hash].js', entryFileNames: '[name].js' },
    },
  },
});
