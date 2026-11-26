// Runs the test suite once and records the real counts for the docs site.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const out = '.vitest/results.json';
try {
  execFileSync('npx', ['vitest', 'run', '--reporter=json', `--outputFile=${out}`], { stdio: 'ignore' });
} catch {
  /* failures are still recorded below */
}
const r = JSON.parse(readFileSync(out, 'utf8'));
const stats = {
  tests: r.numTotalTests,
  passed: r.numPassedTests,
  failed: r.numFailedTests,
  files: r.numTotalTestSuites ? new Set(r.testResults.map((t) => t.name)).size : 0,
  themes: 16,
  generated: new Date().toISOString().slice(0, 10),
};
writeFileSync('docs/src/generated/stats.json', `${JSON.stringify(stats, null, 2)}\n`);
console.log(stats);
if (stats.failed) process.exit(1);
