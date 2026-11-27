# Msingi UI

**Accessible-by-default web components. Zero dependencies. Small enough for slow, metered networks.**

[![CI](https://github.com/Victor-Wambua/msingi-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/Victor-Wambua/msingi-ui/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Web Components](https://img.shields.io/badge/Web%20Components-Custom%20Elements%20%2B%20Shadow%20DOM-14213d)
![Runtime deps](https://img.shields.io/badge/runtime%20dependencies-0-fca311)

**Live docs and playground: <https://victor-wambua.github.io/msingi-ui/>**

![Msingi UI: a form built from the library, showing native validation errors wired to each field](docs/screenshots/home-validation.png)

_Msingi_ means "foundation" in Swahili. Status: **portfolio build**. It runs locally, the docs are deployed, all data is synthetic, and it is not published to npm.

## The problem

Small teams and agencies ship interfaces that quietly exclude people: inputs with no label, dropdowns that only work with a mouse, modals that let focus escape into the page behind them. Doing these properly is slow, so it gets skipped. The usual shortcut, a large framework plus a component kit, costs real money on metered mobile data and long waits on slow connections.

Msingi is a set of native Custom Elements that get the hard parts right by default, each in a few kilobytes, usable from plain HTML, React, Vue, Laravel Blade or WordPress.

## What it does

- **15 custom elements**, each built to its WAI-ARIA Authoring Practices pattern, with the keyboard behaviour documented in a table: `msi-button`, `msi-field`, `msi-phone-field`, `msi-select`, `msi-combobox`, `msi-date-field` (+ `msi-calendar`), `msi-dialog`, `msi-tabs`, `msi-disclosure` / `msi-accordion`, `msi-menu`, `msi-toast`, `msi-tooltip`, `msi-data-table`.
- **Real forms.** Form controls are form-associated through `ElementInternals`: native `FormData`, `checkValidity()`, `:invalid`, reset, disabled, and focus on the first invalid control. Labels, hints and errors are wired with `aria-describedby` inside one shadow tree.
- **Design tokens.** Colour, type, space, radius, shadow and motion as CSS custom properties. Light, dark, high-contrast (`prefers-contrast`) and `forced-colors` support. Logical properties throughout, so RTL works. Rebrand by overriding about a dozen variables.
- **A regional example.** `msi-phone-field` accepts `0712 345 678`, `712345678`, `+254 712 345 678` and `254712345678`, shows one consistent format and submits E.164.
- **Docs and playground** with editable live examples in isolated frames, a theme and brand switcher, props/events/CSS-part/keyboard tables for every element, and an axe-core panel that re-checks your edits. A [size page](https://victor-wambua.github.io/msingi-ui/#/size) shows measured weights.
- **Per-component imports** and a [`custom-elements.json`](custom-elements.json) manifest.

| Calendar popup (APG date picker grid)                                         | Stacked data table, 360px                                                             |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| ![Date field with the calendar grid open](docs/screenshots/date-calendar.png) | ![Data table as cards with a Sort by select](docs/screenshots/data-table-stacked.png) |

| High contrast + RTL, listbox open                                                               | Brand preset (Lagoon), dark                                                      |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| ![msi-select open in high contrast and right-to-left](docs/screenshots/select-contrast-rtl.png) | ![Token page in the Lagoon brand, dark](docs/screenshots/tokens-lagoon-dark.png) |

## Quick start

Requires Node 22 or 24.

```bash
git clone https://github.com/Victor-Wambua/msingi-ui.git
cd msingi-ui
npm ci
npm run dev        # builds the library, then serves the docs at http://localhost:4190
```

Run the tests (they use a real Chromium through Playwright):

```bash
npx playwright install chromium   # once
npm test
```

Use the built library in a page (after `npm run build:lib`):

```html
<link rel="stylesheet" href="dist/tokens.css">
<script type="module">
  import './dist/button.js';   // registers <msi-button> only
  import './dist/field.js';    // registers <msi-field>
</script>

<form>
  <msi-field label="Email" name="email" type="email" required></msi-field>
  <msi-button type="submit">Subscribe</msi-button>
</form>
```

From npm (once published) the same imports are `import 'msingi-ui/button'` and `<link href="msingi-ui/tokens.css">`. Framework notes for React, Vue, Blade and WordPress are on the [Get started page](https://victor-wambua.github.io/msingi-ui/#/start).

## How it works

```mermaid
flowchart LR
  subgraph Page["Light DOM (your HTML)"]
    F["&lt;form&gt;"] --> C["&lt;msi-field label=… required&gt;"]
    T["tokens.css<br/>--msi-* custom properties"]
  end
  subgraph Shadow["Shadow DOM (per element)"]
    L["label"] --- I["native input"] --- H["hint / error<br/>(aria-describedby)"]
  end
  C --> Shadow
  I -- "ElementInternals<br/>setFormValue / setValidity" --> F
  T -. "inherited, light-dark()" .-> Shadow
```

- **Native inside.** Buttons are `<button>`, dialogs are `<dialog>`, text entry is `<input>`, tables are `<table>`. Behaviour the browser already gets right is not reimplemented.
- **One shadow tree per control.** ID references cannot cross a shadow boundary, so a form control owns its label, hint and error. `msi-field` _is_ the input, not a wrapper around one.
- **Light-DOM authoring for composites.** Tabs, menus and tooltips take real `<button>` and `<div>` children, so `aria-controls`, `aria-labelledby` and `aria-describedby` stay in one tree.
- **Tokens, not themes.** Components read semantic tokens (`--msi-primary-bg`) derived from two brand scales. `light-dark()` makes themes work on any subtree.
- **Small core.** A base class with a constructable stylesheet, reflected attributes, and helpers. No framework, no template engine.

The reasoning, the trade-offs and the hard parts (focus across shadow roots, form association, combobox semantics, toast announcements) are in the [case study](docs/CASE-STUDY.md).

## Size

Measured from the real build output (`scripts/measure-size.mjs`): entry plus every chunk it imports, concatenated, gzip level 9 and brotli quality 11. Each row includes the shared 1.4 KB core, so rows overstate the cost of using several together.

| Entry                                  |     Minified |        gzip |      brotli |
| -------------------------------------- | -----------: | ----------: | ----------: |
| `msingi-ui/disclosure` (+ accordion)   |       6.8 KB |      2.7 KB |      2.3 KB |
| `msingi-ui/tabs`                       |       8.3 KB |      3.0 KB |      2.6 KB |
| `msingi-ui/tooltip`                    |       7.5 KB |      3.0 KB |      2.6 KB |
| `msingi-ui/button`                     |       8.8 KB |      3.2 KB |      2.7 KB |
| `msingi-ui/dialog`                     |       9.0 KB |      3.4 KB |      3.0 KB |
| `msingi-ui/toast`                      |       9.9 KB |      3.7 KB |      3.2 KB |
| `msingi-ui/field`                      |      11.1 KB |      3.8 KB |      3.3 KB |
| `msingi-ui/menu`                       |      11.9 KB |      4.1 KB |      3.7 KB |
| `msingi-ui/data-table`                 |      14.8 KB |      4.8 KB |      4.2 KB |
| `msingi-ui/phone-field`                |      17.4 KB |      5.6 KB |      4.9 KB |
| `msingi-ui/select`                     |      24.8 KB |      7.8 KB |      6.9 KB |
| `msingi-ui/combobox`                   |      24.9 KB |      7.8 KB |      6.9 KB |
| `msingi-ui/date-field` (with calendar) |      31.6 KB |     10.1 KB |      9.0 KB |
| **everything (`msingi-ui`)**           | **107.2 KB** | **27.7 KB** | **23.6 KB** |
| `tokens.min.css`                       |       9.7 KB |      2.3 KB |      2.0 KB |

I aimed for under 25 KB gzip for the whole library and did not reach it with gzip (27.7 KB). With brotli it is 23.6 KB. Real servers compress at lower levels, so expect somewhat more on the wire.

## Testing

```bash
npm test          # 328 tests in 17 files, real Chromium, offline
npm run lint      # Biome
npm run typecheck # tsc --noEmit, strict
```

Last run: **328 of 328 passing**, plus clean lint and typecheck. What is covered:

- **Behaviour** (keyboard with trusted key events, ARIA relationships, form participation, focus management and return) for every element.
- **axe-core, zero violations required**, on every element in its states (default, hint, required, error, disabled, loading, selected, sorted, listbox/menu/calendar/tooltip open, dialog open) in **16 theme combinations**: four brands × light/dark × normal/high contrast.
- **Token contrast**: 29 foreground/background pairs resolved from computed styles in all 16 combinations (text 4.5:1, control borders and focus ring 3:1).
- **Negative controls** proving the axe harness can fail, including inside shadow roots.
- **Metadata**: documented attributes, parts and methods are checked against the real elements.

The tests run in **Chromium only**. Automated checks do not replace screen-reader testing: no NVDA, JAWS, VoiceOver or TalkBack pass has been done. The [accessibility page](https://victor-wambua.github.io/msingi-ui/#/a11y) lists what was and was not checked by hand.

## Project layout

```
src/
  core/            element base, form-control base, picker engine, popup, focus, date helpers
  components/      one file per element (button.ts, field.ts, select.ts, ...)
  styles/          component CSS, imported as minified strings
  tokens/tokens.css
  phone.ts         headless phone parsing (msingi-ui/phone)
meta/components.json   API metadata: feeds docs, custom-elements.json and the metadata tests
tests/             Vitest browser tests, axe matrix, token contrast
scripts/           tokens build, manifest, size measurement, package check
docs/              the documentation site (Vite), CASE-STUDY.md, screenshots/
```

## Configuration

There is no runtime configuration. Theming is CSS:

| Hook            | How                                                                                          |
| --------------- | -------------------------------------------------------------------------------------------- |
| Colour scheme   | automatic via `prefers-color-scheme`, or `data-theme="light\|dark"` on any element           |
| High contrast   | `prefers-contrast: more`, or `data-contrast="more"`                                          |
| Brand           | override `--msi-brand-*` and `--msi-accent-*` (see the `data-brand` presets in `tokens.css`) |
| Page defaults   | `data-msi-page` on `<html>` applies background and text colour                               |
| Component hooks | `--msi-button-radius`, `--msi-dialog-width`, and `::part()` names listed per element         |

## Design notes

- The docs home page uses ruled lists and tables rather than card grids: a definition list for the problem points, a figures table for the measurements, and a component index with the category as a column.
- Docs text is 14px or larger. The `--msi-text-xs` token is 13px. Checkboxes in `msi-data-table` are 24px.
- Under `forced-colors: active` the hero drops its fixed light-on-dark colours and the current-page highlight uses `Highlight` and `HighlightText`.
- The 404 page (`docs/public/404.html`) is self-contained and works out the site root at run time, so its links work under `/msingi-ui/` and at any depth.
- Narrow screens: the header nav wraps under the brand, code blocks scroll inside their own box, and the stacked data table keeps its caption on one line.

## Status and roadmap

Portfolio build. The library and docs work, the tests pass, and the docs are deployed. It is **not published to npm**, not used by any real product, and not audited by a third party.

Known limitations: while a modal `msi-dialog` is open the page behind it, including a toast region, is inert, so a toast raised then is not announced. `msi-date-field` takes Latin digits only. `msi-phone-field` checks number shape for seven countries, not whether a number exists. `msi-data-table` has no virtualisation. Tested in Chromium only.

Next steps:

1. Screen-reader passes (NVDA, VoiceOver, TalkBack) and fixes from them.
2. Run the suite in Firefox and WebKit.
3. Publish to npm with provenance.
4. Add a checkbox, radio group and switch to complete the form set.
5. Translation packs for the built-in messages (Swahili first).

---

Built by Victor Wambua — [portfolio](https://victor-wambua.github.io/victor-portfolio/) · [case studies](https://github.com/Victor-Wambua/case-studies)

Licensed under the [MIT License](LICENSE).
