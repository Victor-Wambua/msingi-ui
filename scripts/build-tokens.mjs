// Copies the readable tokens file and writes a minified build next to it.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { transform } from 'lightningcss';

mkdirSync('dist', { recursive: true });
copyFileSync('src/tokens/tokens.css', 'dist/tokens.css');
const { code } = transform({
  filename: 'tokens.css',
  code: readFileSync('src/tokens/tokens.css'),
  minify: true,
  // keep light-dark() and logical properties exactly as authored
  targets: { chrome: 123 << 16, safari: (17 << 16) | (5 << 8), firefox: 120 << 16 },
});
writeFileSync('dist/tokens.min.css', code);
console.log(`tokens.css -> dist/tokens.css, dist/tokens.min.css (${code.length} bytes)`);
