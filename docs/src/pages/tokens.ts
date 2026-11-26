import { onAppearance } from '../appearance';
import { esc, highlight } from '../util';

const BRAND = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const ACCENT = [100, 200, 300, 400, 500, 600, 700, 800];

const SEMANTIC: [string, string][] = [
  ['--msi-bg', 'Page background'],
  ['--msi-surface', 'Cards, inputs'],
  ['--msi-surface-raised', 'Popups, dialogs'],
  ['--msi-surface-sunken', 'Wells, table headers'],
  ['--msi-hover', 'Hover background'],
  ['--msi-selected', 'Selected / active option'],
  ['--msi-text', 'Body text'],
  ['--msi-text-muted', 'Secondary text'],
  ['--msi-link', 'Links'],
  ['--msi-border', 'Decorative borders'],
  ['--msi-border-control', 'Control borders (3:1)'],
  ['--msi-primary-bg', 'Primary button'],
  ['--msi-primary-fg', 'Text on primary'],
  ['--msi-accent-bg', 'Accent button'],
  ['--msi-accent-fg', 'Text on accent'],
  ['--msi-accent-text', 'Accent-coloured text'],
  ['--msi-focus', 'Focus ring'],
  ['--msi-danger', 'Error text'],
  ['--msi-success', 'Success text'],
  ['--msi-info', 'Info text'],
  ['--msi-warning', 'Warning text'],
];

const swatch = (token: string, label: string): string =>
  `<div style="background:var(${token});color:var(--msi-brand-${label.startsWith('9') || label.startsWith('8') || label.startsWith('7') || label.startsWith('6') || label.startsWith('5') ? '50' : '900'})" data-token="${token}">${label}</div>`;

export function renderTokens(): { html: string; title: string; mount: (root: HTMLElement) => void } {
  const html = `<article class="page prose">
  <p class="eyebrow">Design tokens</p>
  <h1>Tokens and theming</h1>
  <p class="lede">Three layers of CSS custom properties. Components read only the middle one, so rebranding means changing the first.</p>

  <h2>1. Brand scales</h2>
  <p>Override these to rebrand. Navy and amber are the defaults; the appearance menu in the header switches between four presets, each of which is just a block of these variables.</p>
  <div class="scale" role="img" aria-label="Brand scale, 50 to 950">${BRAND.map((n) => swatch(`--msi-brand-${n}`, String(n))).join('')}</div>
  <div class="scale" role="img" aria-label="Accent scale, 100 to 800">${ACCENT.map((n) => `<div style="background:var(--msi-accent-${n});color:${n >= 500 ? '#fff' : '#111'}">${n}</div>`).join('')}</div>

  <h2>2. Semantic tokens</h2>
  <p>These resolve differently per theme using <code>light-dark()</code>. The values shown are live for the theme currently selected in the header.</p>
  <div class="tok-grid" data-sem>${SEMANTIC.map(([t, d]) => `<div class="tok"><i style="background:var(${t})"></i><div><code>${esc(t)}</code><br><span class="a11y-note">${esc(d)}</span> <code data-val="${esc(t)}"></code></div></div>`).join('')}</div>

  <h2>3. Scale tokens</h2>
  <h3>Type</h3>
  <div class="specimen">
    ${[
      ['5xl', 'Foundation'],
      ['4xl', 'Accessible by default'],
      ['3xl', 'Small by design'],
      ['2xl', 'Rules written down first'],
      ['xl', 'Tested, then shipped'],
      ['lg', 'A record of every change'],
      ['md', 'Body text sits here at one rem'],
      ['sm', 'Hints and table text'],
      ['xs', 'Captions and meta'],
    ]
      .map(
        ([k, t]) =>
          `<div class="type-row"><span>--msi-text-${k}</span><div style="font-size:var(--msi-text-${k});font-family:${['5xl', '4xl', '3xl', '2xl', 'xl'].includes(k!) ? 'var(--msi-font-display)' : 'var(--msi-font-sans)'};line-height:1.15">${esc(t)}</div></div>`,
      )
      .join('')}
  </div>
  <p>Display type is a system serif stack, body is the system sans stack, code is the system monospace. There are no web fonts to download, which is a deliberate bandwidth decision.</p>
  <h3>Space (4px rhythm)</h3>
  <div>${[1, 2, 3, 4, 5, 6, 8, 10, 12, 16].map((n) => `<div class="space-row"><span style="inline-size:15ch">--msi-space-${n}</span><i style="inline-size:var(--msi-space-${n})"></i></div>`).join('')}</div>
  <h3>Radius</h3>
  <div class="radius-row">${['sm', 'md', 'lg', 'xl', 'full'].map((r) => `<div style="border-radius:var(--msi-radius-${r})">${r}</div>`).join('')}</div>
  <h3>Shadow</h3>
  <div class="shadow-row">${[1, 2, 3].map((n) => `<div style="box-shadow:var(--msi-shadow-${n});border-radius:var(--msi-radius-md)">shadow-${n}</div>`).join('')}</div>
  <h3>Motion</h3>
  <p><code>--msi-duration-fast</code> 120ms, <code>--msi-duration-base</code> 200ms, <code>--msi-duration-slow</code> 360ms. Under <code>prefers-reduced-motion: reduce</code> all three become 0.01ms, and every animation in the library is driven by them.</p>

  <h2>Themes</h2>
  <div class="features">
    <div class="feature"><h3>Light and dark</h3><p><code>prefers-color-scheme</code> works with no setup. Force a scheme on any subtree with <code>data-theme="light"</code> or <code>"dark"</code>; because the tokens use <code>light-dark()</code>, nested themes just work.</p></div>
    <div class="feature"><h3>High contrast</h3><p><code>prefers-contrast: more</code>, or <code>data-contrast="more"</code>: pure black on white (or white on black), 2px borders, 4px focus ring.</p></div>
    <div class="feature"><h3>Forced colours</h3><p>Under <code>forced-colors: active</code> the tokens map to system colours (<code>Canvas</code>, <code>CanvasText</code>, <code>Highlight</code>…). Selected states use <code>Highlight</code> instead of a background colour that would be discarded.</p></div>
    <div class="feature"><h3>RTL</h3><p>All spacing and borders use logical properties; direction-aware icons flip with <code>:dir(rtl)</code>; arrow keys reverse in tabs and the calendar. Switch the preview direction in the appearance menu.</p></div>
  </div>

  <h2>Theming guide</h2>
  <p>A brand is the two scales. Create one file, load it after <code>tokens.css</code>, and scope it where you like:</p>
  <div class="code"><pre><code>${highlight(`/* brand-savanna.css */
[data-brand="savanna"] {
  --msi-brand-800: #17381f;  --msi-brand-700: #1f4529;  --msi-brand-900: #0f2615;
  --msi-accent-500: #e76f51; --msi-accent-400: #ec845f; --msi-accent-300: #f2a283;
  --msi-accent-800: #7a2c14; --msi-accent-100: #fde6dc;
}`)}</code></pre></div>
  <p>Need a one-off change instead? Override a semantic token, or a component hook such as <code>--msi-button-radius</code> or <code>--msi-dialog-width</code>:</p>
  <div class="code"><pre><code>${highlight(`msi-button { --msi-button-radius: 999px; }
msi-dialog { --msi-dialog-width: 44rem; }`)}</code></pre></div>
  <p>Every shadow-DOM element also exposes <code>part</code> names (see each component's API) for styling with <code>::part()</code>.</p>
  <p class="callout"><strong>Contrast is your responsibility once you leave the presets.</strong>The repository's test (<code>tests/tokens.test.ts</code>) resolves 29 foreground/background pairs, text at 4.5:1 and control borders and focus rings at 3:1, in all 16 theme combinations. Add your brand to <code>tests/themes.ts</code> and the same test checks it.</p>
</article>`;

  return {
    html,
    title: 'Tokens and theming',
    mount(root) {
      const fill = (): void => {
        for (const out of root.querySelectorAll<HTMLElement>('[data-val]')) {
          const s = document.createElement('span');
          s.style.color = `var(${out.dataset.val})`;
          document.body.append(s);
          out.textContent = toHex(getComputedStyle(s).color);
          s.remove();
        }
      };
      fill();
      onAppearance(() => requestAnimationFrame(fill));
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () =>
        requestAnimationFrame(fill),
      );
    },
  };
}

function toHex(rgb: string): string {
  const m = rgb.match(/[\d.]+/g)?.map(Number);
  if (!m || m.length < 3) return rgb;
  const c = rgb.startsWith('color(') ? m.slice(0, 3).map((v) => Math.round(v * 255)) : m.slice(0, 3);
  return `#${c.map((v) => v!.toString(16).padStart(2, '0')).join('')}`;
}
