// Copies the built library into docs/public/lib so the live-preview iframes can load the same
// files a user would install from npm.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';

if (!existsSync('dist/index.js')) {
  console.error('dist/ is missing. Run `npm run build:lib` first.');
  process.exit(1);
}
rmSync('docs/public/lib', { recursive: true, force: true });
mkdirSync('docs/public/lib', { recursive: true });
for (const f of readdirSync('dist').filter((f) => f.endsWith('.js')))
  cpSync(`dist/${f}`, `docs/public/lib/${f}`);
cpSync('dist/chunks', 'docs/public/lib/chunks', { recursive: true });
cpSync('dist/tokens.css', 'docs/public/lib/tokens.css');
console.log('docs/public/lib ready');
