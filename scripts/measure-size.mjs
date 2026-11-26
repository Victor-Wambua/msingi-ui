// Measures what each entry really costs: the entry plus every chunk it imports, minified bytes,
// gzip -9 and brotli -11. Writes dist/sizes.json. Nothing here is estimated.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const dist = 'dist';
const read = (f) => readFileSync(join(dist, f), 'utf8');
const imports = (f) =>
  [...read(f).matchAll(/from\s*"(\.[^"]+)"/g)].map((m) => join(f, '..', m[1]).replace(/\\/g, '/'));

function closure(entry) {
  const seen = new Set();
  const visit = (f) => {
    if (seen.has(f)) return;
    seen.add(f);
    for (const i of imports(f)) visit(i);
  };
  visit(entry);
  return [...seen];
}

const size = (files) => {
  const text = files.map(read).join('\n');
  const buf = Buffer.from(text);
  return {
    files: files.length,
    min: buf.length,
    gzip: gzipSync(buf, { level: 9 }).length,
    brotli: brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
  };
};

const entries = readdirSync(dist).filter((f) => f.endsWith('.js'));
const result = { generated: new Date().toISOString().slice(0, 10), entries: {}, shared: {} };
for (const e of entries) result.entries[e.replace(/\.js$/, '')] = size(closure(e));

// The always-needed base every component shares (element core + base styles)
const element = readdirSync(join(dist, 'chunks')).find((f) => f.startsWith('element-'));
result.shared.core = size([`chunks/${element}`]);

const css = readFileSync(join(dist, 'tokens.min.css'));
result.tokens = {
  min: css.length,
  gzip: gzipSync(css, { level: 9 }).length,
  brotli: brotliCompressSync(css, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
};

// Marginal cost of a component once the core is already on the page
const coreBytes = result.shared.core;
for (const [name, v] of Object.entries(result.entries)) {
  if (name === 'index') continue;
  v.marginalGzip = Math.max(0, v.gzip - coreBytes.gzip);
}
writeFileSync(join(dist, 'sizes.json'), JSON.stringify(result, null, 2));
mkdirSync('docs/src/generated', { recursive: true });
writeFileSync('docs/src/generated/sizes.json', `${JSON.stringify(result, null, 2)}\n`);
const kb = (n) => (n / 1024).toFixed(2);
console.log('entry'.padEnd(14), 'min'.padStart(9), 'gzip'.padStart(8), 'brotli'.padStart(8));
for (const [name, v] of Object.entries(result.entries).sort((a, b) => a[1].gzip - b[1].gzip)) {
  console.log(
    name.padEnd(14),
    `${kb(v.min)} KB`.padStart(9),
    `${kb(v.gzip)} KB`.padStart(8),
    `${kb(v.brotli)} KB`.padStart(8),
  );
}
console.log(`tokens.min.css  ${kb(result.tokens.min)} KB min, ${kb(result.tokens.gzip)} KB gzip`);
