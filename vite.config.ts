import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

// One entry per component so consumers can import only what they use.
const components = readdirSync('src/components')
  .filter((f) => f.endsWith('.ts'))
  .map((f) => f.replace(/\.ts$/, ''));

const entry: Record<string, string> = { index: 'src/index.ts' };
for (const c of components) entry[c] = `src/components/${c}.ts`;
entry.phone = 'src/phone.ts';

export default defineConfig({
  build: {
    target: 'es2022',
    minify: 'esbuild',
    cssMinify: true,
    sourcemap: false,
    lib: { entry, formats: ['es'] },
    rollupOptions: {
      output: { chunkFileNames: 'chunks/[name]-[hash].js', entryFileNames: '[name].js' },
    },
  },
});
