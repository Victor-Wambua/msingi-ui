import sizes from '../generated/sizes.json';
import { esc, kb } from '../util';

type S = { files: number; min: number; gzip: number; brotli: number };

export function renderSize(): { html: string; title: string; mount: (root: HTMLElement) => void } {
  const entries = sizes.entries as Record<string, S>;
  const core = sizes.shared.core as S;
  const all = entries.index!;
  const rows = Object.entries(entries)
    .filter(([k]) => k !== 'index')
    .sort((a, b) => a[1].gzip - b[1].gzip);
  const max = Math.max(...rows.map(([, v]) => v.gzip));
  const tokens = sizes.tokens as { min: number; gzip: number; brotli: number };

  const bars = rows
    .map(
      ([name, v]) =>
        `<div class="bar-row"><code>${esc(name)}</code><span class="track" aria-hidden="true"><span class="fill${name === 'date-field' || name === 'select' || name === 'combobox' ? ' accent' : ''}" style="inline-size:${((v.gzip / max) * 100).toFixed(1)}%"></span></span><output>${kb(v.gzip)}</output></div>`,
    )
    .join('');

  const html = `<article class="page prose">
  <p class="eyebrow">Size and performance</p>
  <h1>What it costs to ship</h1>
  <p class="lede">Bandwidth is a feature. Metered mobile data and slow networks are the normal case for many users, so every component's weight is measured from the real build output and shown here.</p>

  <table class="figures">
    <caption class="sr-only">Headline sizes</caption>
    <thead class="sr-only"><tr><th scope="col">Measure</th><th scope="col">Value</th></tr></thead>
    <tbody>
      <tr><th scope="row">Everything, gzip</th><td>${kb(all.gzip)}</td></tr>
      <tr><th scope="row">Everything, brotli</th><td>${kb(all.brotli)}</td></tr>
      <tr><th scope="row"><code>tokens.css</code>, gzip</th><td>${kb(tokens.gzip)}</td></tr>
      <tr><th scope="row">Shared core, gzip</th><td>${kb(core.gzip)}</td></tr>
    </tbody>
  </table>

  <h2>Per entry point</h2>
  <p>Each bar is what <code>import 'msingi-ui/&lt;name&gt;'</code> costs on its own: that entry plus every chunk it imports, concatenated and compressed. The shared core (${kb(core.gzip)}) is counted in every row, so the rows overstate what you pay when you use several components together.</p>
  <div class="bars" role="group" aria-label="Gzip size per entry point, smaller is better">${bars}</div>

  <div class="tablewrap" role="region" aria-label="Sizes table" tabindex="0"><table class="api"><caption>Measured sizes, in kilobytes (1 KB = 1024 bytes)</caption><thead><tr><th scope="col">Entry</th><th scope="col">Files</th><th scope="col">Minified</th><th scope="col">Gzip -9</th><th scope="col">Brotli -11</th></tr></thead><tbody>
    ${rows.map(([n, v]) => `<tr><th scope="row"><code>${esc(n)}</code></th><td>${v.files}</td><td>${kb(v.min)}</td><td>${kb(v.gzip)}</td><td>${kb(v.brotli)}</td></tr>`).join('')}
    <tr><th scope="row"><code>index</code> (everything)</th><td>${all.files}</td><td>${kb(all.min)}</td><td><strong>${kb(all.gzip)}</strong></td><td><strong>${kb(all.brotli)}</strong></td></tr>
    <tr><th scope="row"><code>tokens.min.css</code></th><td>1</td><td>${kb(tokens.min)}</td><td>${kb(tokens.gzip)}</td><td>${kb(tokens.brotli)}</td></tr>
  </tbody></table></div>

  <h2>How this is measured</h2>
  <ul>
    <li>Vite 8 library build (ESM, Rolldown, minified), one entry per component so a bundler can drop what you do not import. CSS is minified with Lightning CSS and embedded as strings.</li>
    <li><code>scripts/measure-size.mjs</code> follows each entry's static imports, concatenates the files, and compresses with Node's zlib at gzip level 9 and brotli quality 11. Nothing is estimated.</li>
    <li>Real servers usually compress at lower levels, so expect somewhat larger transfer sizes than these best-case figures.</li>
    <li>The whole library is ${all.files} files totalling ${kb(all.min)} minified. Roughly a sixth of the compressed size is CSS; the rest is JavaScript.</li>
    <li>No third-party comparisons are made here: they would need the same method applied to the same features, and that has not been done.</li>
  </ul>

  <h2>Where the budget went, and what it bought</h2>
  <ul>
    <li><code>msi-date-field</code> is the heaviest entry because it carries the segmented input, locale handling, validation messages and a full calendar grid. Use <code>no-calendar</code> and a plain <code>msi-field type="date"</code> if you do not need the grid.</li>
    <li><code>msi-select</code> and <code>msi-combobox</code> share one listbox engine (typeahead, async loading, groups, announcements).</li>
    <li>Everything else is small because it is built on native elements: no reimplemented focus trap for <code>dialog</code>, no custom checkbox in the data table.</li>
    <li>No fonts, icons or images are loaded. Icons are inline SVG.</li>
  </ul>
  <p class="callout"><strong>Honest scope:</strong>These are sizes of the library code. They say nothing about runtime performance (rendering cost with thousands of rows, for example); the data table is not virtualised.</p>
</article>`;
  return { html, title: 'Size and performance', mount() {} };
}
