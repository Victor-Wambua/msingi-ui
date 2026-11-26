// Fails if package.json "exports" and dist/ disagree. Runs in CI after the build.
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const exportsMap = pkg.exports;
const errors = [];
const targets = new Set();
for (const [key, value] of Object.entries(exportsMap)) {
  for (const file of typeof value === 'string' ? [value] : Object.values(value)) {
    targets.add(file);
    if (!existsSync(file)) errors.push(`exports["${key}"] -> ${file} does not exist`);
  }
}
for (const f of readdirSync('dist').filter((f) => f.endsWith('.js'))) {
  if (!targets.has(`./dist/${f}`)) errors.push(`dist/${f} is built but not exported`);
}
if (!existsSync('custom-elements.json')) errors.push('custom-elements.json missing');
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`package exports OK (${Object.keys(exportsMap).length} entries)`);
