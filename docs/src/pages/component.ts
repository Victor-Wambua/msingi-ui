import meta from '../../../meta/components.json';
import { EXAMPLES } from '../examples';
import sizes from '../generated/sizes.json';
import { createPlayground } from '../playground';
import { copyText, esc, kb } from '../util';

type C = (typeof meta.components)[number];
export const components = meta.components as C[];
export const byTag = (tag: string): C | undefined => components.find((c) => c.tag === tag);

type Size = { min: number; gzip: number; brotli: number; marginalGzip?: number };
const sizeOf = (c: C): Size | undefined => (sizes.entries as Record<string, Size>)[c.module];

const table = (caption: string, head: string[], rows: string[][]): string =>
  rows.length
    ? `<div class="tablewrap" role="region" aria-label="${esc(caption)}" tabindex="0"><table class="api"><caption>${esc(caption)}</caption><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((cell, i) => (i === 0 ? `<th scope="row">${cell}</th>` : `<td>${cell}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>`
    : '';

const code = (s: string): string => (s ? `<code>${esc(s)}</code>` : '<span class="dim">none</span>');

export function renderComponent(
  tag: string,
): { html: string; title: string; mount: (root: HTMLElement) => void } | null {
  const c = byTag(tag);
  if (!c) return null;
  const sz = sizeOf(c);
  const parent = 'extends' in c ? byTag(c.extends as string) : undefined;
  const ex = EXAMPLES[c.tag] ?? [];

  const importLine =
    c.module === 'phone-field' || c.module === 'field'
      ? `import 'msingi-ui/${c.module}';`
      : `import 'msingi-ui/${c.module}';`;

  const html = `<article class="page">
  <p class="eyebrow">${esc(c.group)}</p>
  <h1>&lt;${esc(c.tag)}&gt;</h1>
  <p class="lede">${esc(c.summary)}</p>
  <div class="chips" aria-label="Facts">
    ${sz ? `<span class="chip"><b>${kb(sz.gzip)}</b> gzip</span><span class="chip"><b>${kb(sz.brotli)}</b> brotli</span><span class="chip">measured, with shared code</span>` : ''}
    <a class="chip" href="${esc(c.pattern.url)}" target="_blank" rel="noopener">WAI-ARIA APG: ${esc(c.pattern.name)} ↗</a>
  </div>
  <div class="code"><pre><code>${esc(importLine)}
${esc(`<${c.tag}></${c.tag}>`)}</code></pre><msi-button class="copy" size="sm" variant="ghost" data-copy="${esc(importLine)}">Copy import</msi-button></div>

  <h2>Examples</h2>
  <p class="a11y-note">Edit the code; the preview re-renders and re-runs axe-core on it. Previews run in a separate frame (isolated styles and DOM) and follow the appearance menu (theme, brand, direction).</p>
  <div class="examples" data-examples></div>

  <h2>API</h2>
  ${parent ? `<p class="callout"><strong>Inherits from <code>&lt;${esc(parent.tag)}&gt;</code></strong>Everything in the <a href="#/c/${esc(parent.tag.replace('msi-', ''))}">msi-field</a> API applies too (type, autocomplete, inputmode, minlength, maxlength, pattern, rows, readonly…).</p>` : ''}
  ${table(
    'Attributes',
    ['Attribute', 'Type', 'Default', 'Description'],
    c.attributes.map((a) => [
      `<code>${esc(a.name)}</code>`,
      code(a.type),
      a.default ? code(a.default) : '<span class="dim">none</span>',
      esc(a.description),
    ]),
  )}
  ${table(
    'Properties',
    ['Property', 'Description'],
    c.properties.map((p) => [`<code>${esc(p.name)}</code>`, esc(p.description)]),
  )}
  ${table(
    'Methods',
    ['Method', 'Signature', 'Description'],
    c.methods.map((m) => [`<code>${esc(m.name)}</code>`, code(m.signature), esc(m.description)]),
  )}
  ${table(
    'Events',
    ['Event', 'Detail', 'Description'],
    c.events.map((e) => [`<code>${esc(e.name)}</code>`, code(e.detail), esc(e.description)]),
  )}
  ${table(
    'Slots',
    ['Slot', 'Description'],
    c.slots.map((s) => [
      s.name ? `<code>${esc(s.name)}</code>` : '<span class="dim">default</span>',
      esc(s.description),
    ]),
  )}
  ${table(
    'CSS parts (::part)',
    ['Part', 'Description'],
    c.parts.map((p) => [`<code>${esc(p.name)}</code>`, esc(p.description)]),
  )}
  ${table(
    'CSS custom properties',
    ['Property', 'Default', 'Description'],
    c.cssProperties.map((p) => [`<code>${esc(p.name)}</code>`, code(p.default), esc(p.description)]),
  )}

  <h2>Keyboard</h2>
  <p>Implemented to the WAI-ARIA Authoring Practices <a href="${esc(c.pattern.url)}" target="_blank" rel="noopener">${esc(c.pattern.name)}</a> pattern. Every row below is exercised by an automated test in a real browser.</p>
  ${table(
    'Keyboard interaction',
    ['Key', 'Action'],
    c.keyboard.map((k) => [`<kbd>${esc(k.keys).replace(/ \/ /g, '</kbd> <kbd>')}</kbd>`, esc(k.action)]),
  )}
  ${
    c.notes.length
      ? `<h2>Notes</h2><ul class="prose">${c.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`
      : ''
  }
  <p class="a11y-note">Machine-readable: this API is also in <a href="https://github.com/Victor-Wambua/msingi-ui/blob/main/custom-elements.json">custom-elements.json</a>.</p>
</article>`;

  return {
    html,
    title: `<${c.tag}>`,
    mount(root) {
      const holder = root.querySelector('[data-examples]') as HTMLElement;
      holder.style.display = 'grid';
      holder.style.gap = 'var(--msi-space-6)';
      for (const [i, e] of ex.entries()) holder.append(createPlayground(e, `pg-${c.module}-${i}`));
      if (!ex.length) holder.textContent = 'No live example for this element yet.';
      for (const b of root.querySelectorAll<HTMLElement>('[data-copy]')) {
        b.addEventListener('click', () => copyText(`${b.dataset.copy}\n<${c.tag}></${c.tag}>`, 'Import'));
      }
    },
  };
}
