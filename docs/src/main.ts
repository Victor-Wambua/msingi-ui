import '@lib/tokens/tokens.css';
import '@lib/index';
import './styles.css';
import { apply, BRANDS, getAppearance, setAppearance } from './appearance';
import { renderA11y } from './pages/a11y';
import { components, renderComponent } from './pages/component';
import { renderHome } from './pages/home';
import { renderSize } from './pages/size';
import { renderStart } from './pages/start';
import { renderTokens } from './pages/tokens';
import { esc, LOGO, markScrollers } from './util';

apply();

type Page = { html: string; title: string; mount: (root: HTMLElement) => void } | null;

const GUIDES: [string, string][] = [
  ['start', 'Get started'],
  ['tokens', 'Tokens and theming'],
  ['a11y', 'Accessibility'],
  ['size', 'Size and performance'],
];
const groups = [...new Set(components.map((c) => c.group))];

const groupNav = (id: string, label: string, links: string): string =>
  `<p class="side-h" id="sn-${id}">${esc(label)}</p><div class="side-nav" role="group" aria-labelledby="sn-${id}">${links}</div>`;
const sideNav =
  groupNav(
    'guides',
    'Guides',
    GUIDES.map(([r, l]) => `<a href="#/${r}" data-route="${r}">${l}</a>`).join(''),
  ) +
  groups
    .map((g) =>
      groupNav(
        g.toLowerCase(),
        g,
        components
          .filter((c) => c.group === g)
          .map(
            (c) =>
              `<a href="#/c/${c.tag.replace('msi-', '')}" data-route="c/${c.tag.replace('msi-', '')}">${esc(c.tag)}</a>`,
          )
          .join(''),
      ),
    )
    .join('');

const a = getAppearance();
document.querySelector('#app')!.innerHTML = `
<header class="site-header"><div class="bar">
  <a class="brand" href="#/" aria-label="Msingi UI, home">${LOGO}<span>Msingi</span></a>
  <nav class="top-nav" aria-label="Primary"><a href="#/start" data-route="start">Docs</a><a href="#/c/button" data-route-prefix="c/">Components</a><a href="#/tokens" data-route="tokens">Tokens</a><a href="#/a11y" data-route="a11y">Accessibility</a><a href="#/size" data-route="size">Size</a></nav>
  <span class="spacer"></span>
  <div class="header-actions">
    <msi-button variant="outline" size="sm" id="appearance-btn" aria-haspopup="dialog" aria-controls="appearance-pop">Appearance</msi-button>
    <msi-button href="https://github.com/Victor-Wambua/msingi-ui" variant="ghost" size="sm" aria-label="Msingi UI on GitHub">GitHub</msi-button>
  </div>
</div></header>
<div id="appearance-pop" class="appearance" popover role="dialog" aria-label="Appearance">
  <fieldset><legend>Colour scheme</legend><div class="seg-group">
    ${(['system', 'light', 'dark'] as const).map((v) => `<label><input type="radio" name="scheme" value="${v}"${a.scheme === v ? ' checked' : ''}><span class="opt">${v[0]!.toUpperCase() + v.slice(1)}</span></label>`).join('')}
  </div></fieldset>
  <fieldset><legend>Brand</legend><div class="seg-group">
    ${BRANDS.map((b) => `<label><input type="radio" name="brand" value="${b.id}"${a.brand === b.id ? ' checked' : ''}><span class="opt"><span class="swatch" style="--sw-a:${b.a};--sw-b:${b.b}"></span>${b.name}</span></label>`).join('')}
  </div></fieldset>
  <fieldset><legend>Preview direction</legend><div class="seg-group">
    ${(['ltr', 'rtl'] as const).map((v) => `<label><input type="radio" name="dir" value="${v}"${a.dir === v ? ' checked' : ''}><span class="opt">${v.toUpperCase()}</span></label>`).join('')}
  </div></fieldset>
  <label class="check"><input type="checkbox" name="contrast"${a.contrast ? ' checked' : ''}> High contrast</label>
</div>
<div class="shell">
  <aside class="side" aria-label="Documentation"><details id="navdetails"><summary>Browse docs</summary><nav aria-label="Documentation">${sideNav}</nav></details></aside>
  <main id="main" tabindex="-1"></main>
</div>
<footer class="site-footer"><div class="in">
  <span>Built by Victor Wambua · <a href="https://victor-wambua.github.io/victor-portfolio/">portfolio</a> · <a href="https://github.com/Victor-Wambua/case-studies">case studies</a></span>
  <span>MIT licence · Portfolio build: sample data only, not published to npm</span>
</div></footer>`;

// ---- appearance popover ------------------------------------------------------------------------
const pop = document.querySelector<HTMLElement>('#appearance-pop')!;
const btn = document.querySelector<HTMLElement>('#appearance-btn')!;
btn.addEventListener('click', () => {
  pop.togglePopover();
  if (pop.matches(':popover-open')) pop.querySelector<HTMLElement>('input:checked')?.focus();
});
pop.addEventListener('toggle', (e) => {
  btn.setAttribute('aria-expanded', String((e as ToggleEvent).newState === 'open'));
  if ((e as ToggleEvent).newState === 'closed' && pop.contains(document.activeElement)) btn.focus();
});
pop.addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.name === 'contrast') setAppearance({ contrast: t.checked });
  else if (t.name === 'scheme') setAppearance({ scheme: t.value as 'system' });
  else if (t.name === 'brand') setAppearance({ brand: t.value as 'msingi' });
  else if (t.name === 'dir') setAppearance({ dir: t.value as 'ltr' });
});

// ---- router ------------------------------------------------------------------------------------
const main = document.querySelector<HTMLElement>('#main')!;
const announcer = document.querySelector<HTMLElement>('#route-announcer')!;
let first = true;

function resolve(path: string): Page {
  if (path === '' || path === '/') return renderHome();
  if (path === '/start') return renderStart();
  if (path === '/tokens') return renderTokens();
  if (path === '/a11y') return renderA11y();
  if (path === '/size') return renderSize();
  const m = /^\/c\/([\w-]+)$/.exec(path);
  if (m) return renderComponent(`msi-${m[1]}`);
  return null;
}

function route(): void {
  const path = location.hash.replace(/^#/, '') || '/';
  for (const d of main.querySelectorAll<HTMLElement & { dispose?: () => void }>('.pg')) d.dispose?.();
  const page = resolve(path) ?? {
    html: `<article class="page"><p class="eyebrow">Not found</p><h1>This page does not exist</h1><p class="lede">There is no page at <code>${esc(path)}</code>. It may have moved, or the link may have a typo.</p><p>Try the <a href="#/start">docs</a>, the <a href="#/c/button">components</a>, or go back <a href="#/">home</a>.</p></article>`,
    title: 'Page not found',
    mount() {},
  };
  main.innerHTML = page.html;
  document.body.dataset.page = path === '/' ? 'home' : 'doc';
  document.title = path === '/' ? page.title : `${page.title} · Msingi UI`;
  page.mount(main);
  markScrollers(main);

  const current = path.replace(/^\//, '');
  for (const link of document.querySelectorAll<HTMLElement>('[data-route], [data-route-prefix]')) {
    const on =
      link.dataset.route === current ||
      (link.dataset.routePrefix !== undefined && current.startsWith(link.dataset.routePrefix));
    if (on) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.querySelector<HTMLDetailsElement>('#navdetails')!.open = matchMedia('(min-width: 64rem)').matches;

  if (!first) {
    scrollTo(0, 0);
    main.focus({ preventScroll: true });
    announcer.textContent = `Navigated to ${page.title}`;
  }
  first = false;
}
// The skip link must not touch the hash: the hash is the route
document.querySelector('.skip')?.addEventListener('click', (e) => {
  e.preventDefault();
  main.focus();
  main.scrollIntoView();
});
addEventListener('hashchange', route);
addEventListener('resize', () => markScrollers(main));
route();
