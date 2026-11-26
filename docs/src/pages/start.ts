import '@lib/components/tabs';
import { copyText, esc, highlight } from '../util';

const block = (code: string, lang = 'html'): string =>
  `<div class="code fw-code"><pre><code class="lang-${lang}">${highlight(code)}</code></pre><msi-button class="copy" size="sm" variant="ghost" data-copy>Copy</msi-button><span hidden data-raw>${esc(code)}</span></div>`;

export function renderStart(): { html: string; title: string; mount: (root: HTMLElement) => void } {
  const html = `<article class="page prose">
  <p class="eyebrow">Guide</p>
  <h1>Get started</h1>
  <p class="lede">Install the package, link one CSS file for the tokens, import the components you use, and write HTML.</p>

  <h2>1. Install</h2>
  ${block('npm install msingi-ui', 'sh')}
  <p class="a11y-note">Portfolio build: not published to npm yet. Until then, clone the repository and run <code>npm run build:lib</code>; the files in <code>dist/</code> are exactly what would be published.</p>

  <h2>2. Add the tokens and a component</h2>
  ${block(`<link rel="stylesheet" href="node_modules/msingi-ui/dist/tokens.css">
<html data-msi-page>  <!-- optional: page background + text colour follow the theme -->

<script type="module">
  import 'msingi-ui/button';      // registers <msi-button> only
  import 'msingi-ui/field';       // registers <msi-field>
</script>

<msi-field label="Email" type="email" name="email" required></msi-field>
<msi-button type="submit">Send</msi-button>`)}
  <p>Importing a subpath registers just that element and the small shared core. <code>import 'msingi-ui'</code> registers everything. There is no build step requirement, no provider, and no runtime dependency.</p>

  <h2>3. Use it where you already work</h2>
  <p>Custom elements are HTML, so they fit any stack. Pick yours:</p>
  <msi-tabs label="Framework">
    <button slot="tab">Plain HTML</button><button slot="tab">React</button><button slot="tab">Vue</button><button slot="tab">Laravel Blade</button><button slot="tab">WordPress</button>
    <div slot="panel">${block(`<form action="/subscribe" method="post">
  <msi-field label="Email" name="email" type="email" required></msi-field>
  <msi-button type="submit">Subscribe</msi-button>
</form>`)}<p>The fields take part in native form submission and validation, so a plain <code>&lt;form&gt;</code> works with no JavaScript glue.</p></div>
    <div slot="panel">${block(
      `import 'msingi-ui/field';
import 'msingi-ui/button';

export function Subscribe() {
  return (
    <form onSubmit={(e) => { e.preventDefault(); /* FormData(e.currentTarget) works */ }}>
      <msi-field label="Email" name="email" type="email" required />
      <msi-button type="submit">Subscribe</msi-button>
    </form>
  );
}`,
      'tsx',
    )}<p>React 19 passes properties and events to custom elements. On React 18, set object properties (like <code>columns</code> or <code>options</code>) with a ref, and attach <code>msi-*</code> events with <code>addEventListener</code>.</p></div>
    <div slot="panel">${block(
      `// vite.config.ts
vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith('msi-') } } })

<!-- Component.vue -->
<msi-field label="Email" name="email" type="email" required @change="onChange" />`,
      'vue',
    )}<p>Tell Vue the <code>msi-</code> prefix is native. Use <code>.prop</code> for object values: <code>&lt;msi-data-table :rows.prop="rows" /&gt;</code>.</p></div>
    <div slot="panel">${block(
      `{{-- resources/views/contact.blade.php --}}
<link rel="stylesheet" href="{{ asset('vendor/msingi/tokens.css') }}">
<script type="module" src="{{ asset('vendor/msingi/index.js') }}"></script>

<form method="POST" action="{{ route('contact.store') }}">
  @csrf
  <msi-field label="Your name" name="name" value="{{ old('name') }}"
             error="{{ $errors->first('name') }}" required></msi-field>
  <msi-button type="submit">Send</msi-button>
</form>`,
      'blade',
    )}<p>The <code>error</code> attribute is built for server-side validation: it marks the field invalid and shows your message, wired to <code>aria-describedby</code>.</p></div>
    <div slot="panel">${block(
      `// functions.php
add_action('wp_enqueue_scripts', function () {
  wp_enqueue_style('msingi-tokens', get_theme_file_uri('assets/msingi/tokens.css'));
  wp_enqueue_script_module('msingi', get_theme_file_uri('assets/msingi/index.js'));
});`,
      'php',
    )}<p>Use <code>wp_enqueue_script_module</code> (WordPress 6.5+) so the library loads as an ES module, then write the elements in any block, pattern or template.</p></div>
  </msi-tabs>

  <h2>4. Rebrand in one file</h2>
  <p>Components read semantic tokens such as <code>--msi-primary-bg</code>, which are derived from two scales: <code>--msi-brand-*</code> and <code>--msi-accent-*</code>. Override those and everything follows, in light, dark and high-contrast.</p>
  ${block(
    `/* brand.css */
:root {
  --msi-brand-800: #17381f;   /* primary surfaces, text-on-light */
  --msi-brand-700: #1f4529;
  --msi-brand-900: #0f2615;
  --msi-accent-500: #e76f51;  /* the confident accent */
  --msi-accent-400: #ec845f;
  --msi-accent-300: #f2a283;
  --msi-accent-800: #7a2c14;  /* accent when used as text */
}`,
    'css',
  )}
  <p class="callout"><strong>Check your contrast.</strong>Any brand you define must still meet WCAG contrast. The repository's token test checks the built-in brands in every theme; <a href="#/tokens">the tokens page</a> explains how to run the same check on yours.</p>

  <h2>Browser support</h2>
  <p>Msingi targets evergreen browsers from 2024 onward. It uses features that are now widely available, and it does not polyfill them.</p>
  <div class="tablewrap" role="region" aria-label="Platform features" tabindex="0"><table class="api"><caption>Platform features and what they power</caption><thead><tr><th scope="col">Feature</th><th scope="col">Used for</th></tr></thead><tbody>
    <tr><th scope="row">Custom Elements, Shadow DOM, adoptedStyleSheets</th><td>Everything</td></tr>
    <tr><th scope="row">ElementInternals (form association, validity)</th><td>field, phone-field, select, combobox, date-field</td></tr>
    <tr><th scope="row">Popover API</th><td>select, combobox, menu, tooltip, date-field popup</td></tr>
    <tr><th scope="row">Native <code>&lt;dialog&gt;</code> and <code>showModal()</code></th><td>dialog</td></tr>
    <tr><th scope="row"><code>light-dark()</code>, <code>:dir()</code>, container queries</th><td>themes, RTL icons, data-table stacking</td></tr>
  </tbody></table></div>
  <p class="a11y-note">Verified in Chromium only (see the accessibility page). Firefox and Safari support these features, but the test suite has not been run there.</p>
</article>`;

  return {
    html,
    title: 'Get started',
    mount(root) {
      for (const b of root.querySelectorAll<HTMLElement>('[data-copy]')) {
        b.addEventListener('click', () => {
          const raw = b.parentElement!.querySelector('[data-raw]')!.textContent ?? '';
          copyText(raw);
        });
      }
    },
  };
}
