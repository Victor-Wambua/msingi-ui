// Runs INSIDE each live-preview iframe. It applies the docs' appearance, reports the content
// height, and runs axe-core on request. axe lives only here: the library itself stays zero-dependency.
import axe from 'axe-core';

type Msg =
  | { type: 'env'; theme: string | null; contrast: boolean; brand: string | null; dir: string }
  | { type: 'axe'; id: number };

const post = (data: unknown): void => parent.postMessage(data, '*');
const root = document.documentElement;

addEventListener('message', async (e: MessageEvent<Msg>) => {
  if (e.source !== parent) return;
  const m = e.data;
  if (m.type === 'env') {
    const set = (k: string, v: string | null) =>
      v === null ? root.removeAttribute(k) : root.setAttribute(k, v);
    set('data-theme', m.theme);
    set('data-contrast', m.contrast ? 'more' : null);
    set('data-brand', m.brand);
    root.setAttribute('dir', m.dir);
    report();
  } else if (m.type === 'axe') {
    try {
      const res = await axe.run(document.body, {
        runOnly: {
          type: 'tag',
          values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
        },
        // The preview is a fragment, not a page: page-level rules would always fire
        rules: {
          region: { enabled: false },
          'landmark-one-main': { enabled: false },
          'page-has-heading-one': { enabled: false },
        },
      });
      post({
        type: 'axe-result',
        id: m.id,
        passes: res.passes.length,
        inapplicable: res.inapplicable.length,
        incomplete: res.incomplete.map((r) => ({ id: r.id, help: r.help, count: r.nodes.length })),
        violations: res.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          helpUrl: v.helpUrl,
          nodes: v.nodes.slice(0, 4).map((n) => ({
            html: n.html.slice(0, 300),
            target: n.target.join(' '),
            summary: n.failureSummary ?? '',
          })),
          total: v.nodes.length,
        })),
        version: axe.version,
      });
    } catch (err) {
      post({ type: 'axe-error', id: m.id, message: String(err) });
    }
  }
});

addEventListener('error', (e) => post({ type: 'error', message: e.message }));
addEventListener('unhandledrejection', (e) => post({ type: 'error', message: String(e.reason) }));

function report(): void {
  post({ type: 'height', value: Math.ceil(document.body.getBoundingClientRect().height) });
}
new ResizeObserver(report).observe(document.body);
addEventListener('load', () => {
  report();
  post({ type: 'ready' });
});
