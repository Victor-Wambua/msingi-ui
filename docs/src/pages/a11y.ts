import stats from '../generated/stats.json';

export function renderA11y(): { html: string; title: string; mount: (root: HTMLElement) => void } {
  const html = `<article class="page prose">
  <p class="eyebrow">Accessibility</p>
  <h1>What is tested, and what is not</h1>
  <p class="lede">Accessibility claims are easy to make and hard to check. This page says what the automated tests cover, what automated testing can never prove, and which manual checks were and were not done.</p>

  <h2>What runs automatically</h2>
  <div class="tablewrap" role="region" aria-label="Automated test layers" tabindex="0"><table class="api"><caption>Automated test layers (Chromium, real browser)</caption><thead><tr><th scope="col">Layer</th><th scope="col">What it checks</th></tr></thead><tbody>
    <tr><th scope="row">Behaviour tests</th><td>Keyboard interaction using trusted key events (Tab, arrows, Home/End, Escape, typeahead, Alt+Down), ARIA attributes and relationships, form participation (FormData, <code>checkValidity</code>, reset, disabled), focus management and focus return. ${stats.tests ? `<strong>${stats.tests}</strong> tests in total across <strong>${stats.files}</strong> files.` : ''}</td></tr>
    <tr><th scope="row">axe-core matrix</th><td>Every component in its interesting states (default, hint, required, error, disabled, loading, selected, sorted, popup open, dialog open) under axe-core with WCAG 2.0 to 2.2 A/AA and best-practice rules, in <strong>${stats.themes}</strong> combinations: four brands × light/dark × normal/high contrast. Zero violations is required for the suite to pass.</td></tr>
    <tr><th scope="row">Token contrast</th><td>29 foreground/background pairs resolved from the real computed styles in all ${stats.themes} combinations: text at 4.5:1, control borders and the focus ring at 3:1.</td></tr>
    <tr><th scope="row">Negative controls</th><td>The suite proves axe can fail, including inside shadow roots, so that "0 violations" means something.</td></tr>
    <tr><th scope="row">Metadata</th><td>The documented attributes, parts, methods and keyboard tables are checked against the real elements, so the docs cannot silently drift.</td></tr>
  </tbody></table></div>

  <h2>What automated testing does not prove</h2>
  <ul>
    <li><strong>That a screen reader says anything useful.</strong> axe checks that names, roles and relationships exist and are valid. It cannot hear whether an announcement is clear, in the right order, or skipped by a particular screen reader and browser pair.</li>
    <li><strong>That labels make sense.</strong> axe accepts a label of "Field 1". A person decides whether it helps.</li>
    <li><strong>That focus order and reading order are logical</strong> in your page, or that moving focus after an action is the right call for your users.</li>
    <li><strong>That live regions announce.</strong> Toasts and the combobox result count rely on live regions. Tests confirm the right text lands in the right region; whether a given assistive technology voices it is a manual question.</li>
    <li><strong>That it is usable.</strong> Target sizes, motion tolerance, cognitive load, error message clarity, and timing (toast duration) are judgement calls that need real people.</li>
    <li><strong>Anything outside Chromium.</strong> The tests run in one browser engine.</li>
  </ul>
  <p>As a rule of thumb, automated tools detect only a minority of real accessibility barriers. Treat a green suite as a floor.</p>

  <h2>Manual checks: what was and was not done</h2>
  <div class="tablewrap" role="region" aria-label="Manual checks" tabindex="0"><table class="api"><caption>Manual and exploratory checks</caption><thead><tr><th scope="col">Check</th><th scope="col">Status</th><th scope="col">Notes</th></tr></thead><tbody>
    <tr><th scope="row">NVDA or JAWS with Chrome/Firefox/Edge</th><td><strong>Not done</strong></td><td>No Windows screen reader pass was performed.</td></tr>
    <tr><th scope="row">VoiceOver (macOS Safari, iOS)</th><td><strong>Not done</strong></td><td>Not tested.</td></tr>
    <tr><th scope="row">TalkBack (Android)</th><td><strong>Not done</strong></td><td>Not tested. Relevant: much of the intended audience is on Android.</td></tr>
    <tr><th scope="row">Firefox and Safari</th><td><strong>Not done</strong></td><td>The platform features used are supported there, but no test run exists.</td></tr>
    <tr><th scope="row">Keyboard-only operation</th><td>Automated</td><td>Covered by real key events in the test suite. No separate hand-driven pass is recorded.</td></tr>
    <tr><th scope="row">Forced colours / Windows High Contrast</th><td>Emulated</td><td>Reviewed in Chromium with <code>forcedColors: active</code> emulation. Not checked on real Windows.</td></tr>
    <tr><th scope="row">Reflow at 320 CSS px (400% zoom)</th><td>Emulated</td><td>Reviewed at a 320px viewport for the docs and the stacked data table.</td></tr>
    <tr><th scope="row">Touch target size on a device</th><td><strong>Not done</strong></td><td>Sizes come from tokens (40px default, 44px on coarse pointers); not measured on hardware.</td></tr>
    <tr><th scope="row">Cognitive and language review</th><td><strong>Not done</strong></td><td>Built-in messages are English, overridable. Translations are not reviewed.</td></tr>
  </tbody></table></div>
  <p class="callout"><strong>If you rely on this in production</strong>Run your own screen-reader pass on the exact components and browsers your users have. The tests here are a regression net, not a certificate.</p>

  <h2>Where the implementation deliberately leans on the platform</h2>
  <ul>
    <li><strong>Labels and descriptions share one shadow tree.</strong> ID references cannot cross a shadow boundary, so each form control owns its label, hint and error. This is why <code>msi-field</code> is the input, not a wrapper around one.</li>
    <li><strong>Native elements inside.</strong> Buttons are <code>&lt;button&gt;</code>, dialogs are <code>&lt;dialog&gt;</code>, text entry is <code>&lt;input&gt;</code>, tables are <code>&lt;table&gt;</code>. Behaviour the browser already gets right is not reimplemented.</li>
    <li><strong>Light-DOM authoring for composites.</strong> Tabs, menus and tooltips take real buttons and panels from you, so the ID references that matter (<code>aria-controls</code>, <code>aria-labelledby</code>, <code>aria-describedby</code>) stay in one tree.</li>
  </ul>

  <h2>Known limitations</h2>
  <ul>
    <li>While a modal <code>msi-dialog</code> is open, everything behind it, including a <code>msi-toast</code> region, is inert, so a toast raised then is not announced. Raise it inside the dialog, or after it closes.</li>
    <li><code>msi-button</code> forwards <code>aria-describedby</code>/<code>aria-labelledby</code>/<code>aria-controls</code> through ARIA element reflection. Browsers without it ignore those three; <code>aria-label</code> and the state attributes are forwarded as plain strings everywhere.</li>
    <li><code>msi-date-field</code> accepts Latin digits only and does not support non-Gregorian calendars.</li>
    <li><code>msi-phone-field</code> checks number shape for seven countries, not whether a number exists.</li>
    <li><code>msi-data-table</code> has no virtualisation and no cell editing.</li>
  </ul>
</article>`;
  return { html, title: 'Accessibility: what is tested', mount() {} };
}
