import '@lib/components/button';
import '@lib/components/disclosure';
import { type Appearance, getAppearance, onAppearance } from './appearance';
import { copyText, el, esc, highlight } from './util';

export interface Example {
  title: string;
  description: string;
  code: string;
  /** Minimum preview height in px, for examples whose popups need room. */
  minHeight?: number;
}

interface AxeViolation {
  id: string;
  impact: string | null;
  help: string;
  helpUrl: string;
  total: number;
  nodes: { html: string; target: string; summary: string }[];
}
interface AxeResult {
  type: 'axe-result';
  id: number;
  passes: number;
  inapplicable: number;
  incomplete: { id: string; help: string; count: number }[];
  violations: AxeViolation[];
  version: string;
}

const base = (path: string): string => new URL(path, document.baseURI).href;
const RUNTIME = import.meta.env.DEV ? new URL('/src/runtime.ts', location.href).href : base('runtime.js');

let counter = 0;

/** Build the srcdoc for a preview. The library is loaded from the built `lib/` files, exactly as an
 * installed package would be, and the user's markup runs in a sandboxed, opaque-origin iframe. */
function srcdoc(code: string, a: Appearance): string {
  const attrs = [
    `lang="en"`,
    `dir="${a.dir}"`,
    'data-msi-page',
    a.scheme !== 'system' ? `data-theme="${a.scheme}"` : '',
    a.contrast ? 'data-contrast="more"' : '',
    a.brand !== 'msingi' ? `data-brand="${a.brand}"` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<!doctype html><html ${attrs}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Live preview</title>
<link rel="stylesheet" href="${base('lib/tokens.css')}">
<style>html,body{height:auto}body{margin:0;padding:20px;display:block}.stack{display:grid;gap:16px}.row{display:flex;flex-wrap:wrap;gap:12px;align-items:center}</style>
<script type="module" src="${base('lib/index.js')}"></script>
<script type="module" src="${RUNTIME}"></script></head><body>${code}</body></html>`;
}

export function createPlayground(ex: Example, id = `pg-${++counter}`): HTMLElement {
  const root = el(
    'section',
    { class: 'pg', 'aria-labelledby': `${id}-t` },
    `<div class="pg-head"><h3 id="${id}-t">${esc(ex.title)}</h3><p>${esc(ex.description)}</p></div>
<div class="pg-body">
  <div class="pg-editor">
    <div class="pg-bar"><label for="${id}-code" class="grow">Code (editable)</label>
      <msi-button size="sm" variant="ghost" data-act="copy">Copy snippet</msi-button>
      <msi-button size="sm" variant="ghost" data-act="reset">Reset</msi-button></div>
    <div class="editor"><pre aria-hidden="true"><code></code></pre><textarea id="${id}-code" spellcheck="false" autocomplete="off" autocapitalize="off" aria-describedby="${id}-hint"></textarea></div>
    <p id="${id}-hint" class="sr-only">Edits re-render the preview and re-run the accessibility checks. Tab leaves the editor.</p>
  </div>
  <div class="pg-preview">
    <div class="pg-bar"><span class="grow" id="${id}-pv">Live preview</span>
      <msi-button size="sm" variant="outline" aria-pressed="false" data-act="width">360px wide</msi-button></div>
    <div class="pg-frame" data-width="full"><iframe title="Live preview: ${esc(ex.title)}" sandbox="allow-scripts allow-same-origin" loading="lazy"></iframe></div>
    <p class="pg-error" role="alert" hidden></p>
  </div>
</div>
<msi-disclosure class="pg-a11y" level="4"><span slot="summary" class="summary-row">Accessibility checks<span class="sr-only"> for ${esc(ex.title)}</span> <span class="badge" data-state="run">Running…</span></span>
  <div class="a11y-body" aria-live="off"></div></msi-disclosure>
<div class="sr-only" role="status" aria-live="polite" data-status></div>`,
  );

  const textarea = root.querySelector('textarea') as HTMLTextAreaElement;
  const codeEl = root.querySelector('pre code') as HTMLElement;
  const pre = root.querySelector('pre') as HTMLElement;
  const frame = root.querySelector('iframe') as HTMLIFrameElement;
  const frameWrap = root.querySelector('.pg-frame') as HTMLElement;
  const errorEl = root.querySelector('.pg-error') as HTMLElement;
  const badge = root.querySelector('.badge') as HTMLElement;
  const body = root.querySelector('.a11y-body') as HTMLElement;
  const status = root.querySelector('[data-status]') as HTMLElement;

  const paint = (): void => {
    codeEl.innerHTML = `${highlight(textarea.value)}\n`;
  };
  textarea.addEventListener('scroll', () => {
    pre.scrollTop = textarea.scrollTop;
    pre.scrollLeft = textarea.scrollLeft;
  });

  let rendered = false;
  let runId = 0;
  let userEdited = false;
  let axeTimer = 0;
  let renderTimer = 0;

  const render = (): void => {
    errorEl.hidden = true;
    badge.dataset.state = 'run';
    badge.textContent = 'Running…';
    frame.srcdoc = srcdoc(textarea.value, getAppearance());
    rendered = true;
  };
  const runAxe = (): void => {
    clearTimeout(axeTimer);
    axeTimer = window.setTimeout(() => {
      frame.contentWindow?.postMessage({ type: 'axe', id: ++runId }, '*');
    }, 350);
  };
  const sendEnv = (a: Appearance): void => {
    frame.contentWindow?.postMessage(
      {
        type: 'env',
        theme: a.scheme === 'system' ? null : a.scheme,
        contrast: a.contrast,
        brand: a.brand === 'msingi' ? null : a.brand,
        dir: a.dir,
      },
      '*',
    );
    if (rendered) runAxe();
  };

  textarea.value = ex.code;
  paint();
  textarea.addEventListener('input', () => {
    userEdited = true;
    paint();
    clearTimeout(renderTimer);
    renderTimer = window.setTimeout(render, 350);
  });

  root.querySelector('[data-act="copy"]')!.addEventListener('click', () => copyText(textarea.value));
  root.querySelector('[data-act="reset"]')!.addEventListener('click', () => {
    textarea.value = ex.code;
    userEdited = false;
    paint();
    render();
    textarea.focus();
  });
  const widthBtn = root.querySelector('[data-act="width"]') as HTMLElement;
  widthBtn.addEventListener('click', () => {
    const on = frameWrap.dataset.width !== 'phone';
    frameWrap.dataset.width = on ? 'phone' : 'full';
    widthBtn.setAttribute('aria-pressed', String(on));
    widthBtn.textContent = on ? 'Full width' : '360px wide';
  });

  frame.style.minHeight = `${ex.minHeight ?? 160}px`;

  const onMessage = (e: MessageEvent): void => {
    if (e.source !== frame.contentWindow) return;
    const m = e.data as { type: string } & Record<string, unknown>;
    if (m.type === 'height') frame.style.height = `${Math.max(Number(m.value) + 4, ex.minHeight ?? 160)}px`;
    else if (m.type === 'ready') runAxe();
    else if (m.type === 'error') {
      errorEl.hidden = false;
      errorEl.textContent = `Script error: ${String(m.message)}`;
    } else if (m.type === 'axe-result') showResult(m as unknown as AxeResult);
    else if (m.type === 'axe-error') {
      badge.dataset.state = 'fail';
      badge.textContent = 'Could not run';
      body.textContent = String(m.message);
    }
  };
  addEventListener('message', onMessage);

  const showResult = (r: AxeResult): void => {
    if (r.id !== runId) return;
    const n = r.violations.length;
    badge.dataset.state = n ? 'fail' : 'pass';
    badge.textContent = n ? `${n} violation${n === 1 ? '' : 's'}` : '0 violations';
    if (userEdited) status.textContent = `Accessibility checks: ${badge.textContent}`;
    const list = n
      ? `<ul class="vlist">${r.violations
          .map(
            (
              v,
            ) => `<li class="vitem"><h4>${esc(v.id)} <span class="chip">${esc(v.impact ?? 'n/a')}</span> <span class="chip"><b>${v.total}</b> element${v.total === 1 ? '' : 's'}</span></h4>
<p>${esc(v.help)} (<a href="${esc(v.helpUrl)}" target="_blank" rel="noopener">rule details</a>)</p>
${v.nodes.map((nd) => `<pre>${esc(nd.html)}\n${esc(nd.summary)}</pre>`).join('')}</li>`,
          )
          .join('')}</ul>`
      : '';
    const review = r.incomplete.length
      ? `<p class="a11y-note"><strong>Needs a human (${r.incomplete.length}):</strong> axe could not decide ${r.incomplete.map((i) => `<code>${esc(i.id)}</code>`).join(', ')}.</p>`
      : '';
    body.innerHTML = `${list}<p class="a11y-note"><strong>${r.passes}</strong> rules passed, ${r.inapplicable} not applicable. axe-core ${esc(r.version)}, run inside the preview with WCAG 2.0 to 2.2 A/AA and best-practice rules. Page-level rules (landmarks, h1) are off because this is a fragment. Automated checks find roughly a third of accessibility problems at most; see <a href="#/a11y">what they do not prove</a>.</p>${review}`;
  };

  const off = onAppearance(sendEnv);
  (root as HTMLElement & { dispose?: () => void }).dispose = () => {
    off();
    removeEventListener('message', onMessage);
    clearTimeout(axeTimer);
    clearTimeout(renderTimer);
  };

  // Load the iframe only once it is near the viewport (many previews per page)
  const start = (): void => {
    if (!rendered) render();
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          start();
          io.disconnect();
        }
      },
      { rootMargin: '400px' },
    );
    io.observe(root);
  } else start();

  return root;
}
