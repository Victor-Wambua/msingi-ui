# Case study: Msingi UI

## The problem

I work in an organisation where a handful of people build and maintain every internal tool and public form: donation pages, volunteer sign-ups, finance dashboards. The same accessibility faults keep appearing in work like this, mine included. Inputs with a placeholder instead of a label. Dropdowns that need a mouse. Dialogs where Tab walks out into the page behind. Success messages that flash for two seconds and are never announced.

People cope in two ways. They build the widget by hand, quickly, and get the keyboard behaviour 80% right. Or they pull in a large framework and a component kit, which solves some of it and costs a lot of kilobytes. In Kenya a large share of users are on Android phones with metered data. Every 100 KB of JavaScript is a cost they pay.

I wanted a small library that makes the accessible version the easy version, and that works wherever my stack takes me: plain PHP templates, Laravel Blade, WordPress, a React app.

## Goals and non-goals

**Goals.** Native Custom Elements with no runtime dependencies. Each widget implemented to its WAI-ARIA Authoring Practices pattern with the keyboard behaviour written down. Real form participation. A token system with light, dark, high-contrast and forced-colours support. Per-component imports. Measured sizes. A docs site that proves the claims instead of making them.

**Non-goals.** A full design system, a layout system, an icon set, server rendering, or competing with mature libraries. It is a portfolio build: no npm release, no real users.

## What I built

Fifteen custom elements (button, field, phone-field, select, combobox, date-field with a calendar grid, dialog, tabs, disclosure and accordion, menu, toast, tooltip, data-table), a three-layer token file, a documentation site with editable live examples that run axe-core on your edits, and 328 browser tests.

![The home page demo: a form whose invalid controls show inline errors and move focus to the first one](screenshots/home-validation.png)

## Design decisions and trade-offs

**1. Why web components at all.** The alternative was a React component library. It would have been faster to write, but it would also lock out the Blade and WordPress sites that are most of my work, and it carries a framework. Custom Elements run in all of them. The cost is real: shadow DOM complicates labelling, forms and focus (below), and React 18 needs refs for object props.

**2. The control is the input, not a wrapper.** My first instinct for `msi-field` was a wrapper around a slotted `<input>`. It cannot work: `aria-describedby` on a light-DOM input cannot point at a hint inside the shadow tree, because ID references do not cross shadow boundaries. Moving the label and hint into the light DOM works, but the component then mutates your markup. So the element _owns_ the input, and label, input, hint and error share one tree. Form participation comes from `ElementInternals`: `setFormValue` for the value, `setValidity` with the inner input as anchor for validity. The result participates in `FormData`, `form.checkValidity()` and `:invalid`.

**3. Native elements inside, where they are robust.** Buttons are `<button>`, dialogs are `<dialog>` with `showModal()`, tables are `<table>`. The browser supplies the top layer, inert background and Escape handling. I still add a Tab loop, because the native modal lets focus leave for the browser chrome, and a focus walker that goes through shadow roots, because `querySelectorAll` cannot see the buttons inside `msi-button`.

**4. Composites take real children.** Tabs, menus and tooltips are authored as plain buttons and panels. The component adds roles, IDs and `aria-controls` in the light DOM, where those references are legal. The cost is that I mutate the author's attributes, which I document.

**5. Tokens in three layers, `light-dark()` for themes.** Brand scales, semantic tokens, scale tokens. Components read only semantic tokens. `light-dark()` removed a duplicated dark block and makes nested themes work. It also bit me: a CSS minifier silently rewrote `light-dark()` into a "custom property toggle" hack that breaks nested colour schemes, and the docs hero rendered with white inputs. Pinning the CSS target fixed it, and a build check now fails if the hack reappears.

**6. One listbox engine for select and combobox.** Both are the APG combobox pattern with DOM focus on the combobox and `aria-activedescendant` on the highlighted option. The editable one adds filtering and an async hook that debounces, aborts the previous request, ignores stale responses, and announces loading, empty and error states.

## The hard parts

**Focus across shadow roots.** `document.activeElement` is the host, not the inner button. Focus return after a dialog closes, the Tab loop, and every test needed a "deepest active element" helper. A real focus trap has to walk the flat tree through slots and shadow roots.

**Form association.** Getting `invalid` to behave took care. If a blocked submit lets the browser show its bubble, you get a native popup and no inline error. I cancel the event, show the inline error, and focus the first invalid control myself, but only when that control is first in the form, otherwise the browser's own choice of target is wrong. A subtler bug: I updated validity only after blur, so a form submitted with Enter while typing saw stale state. A test now types a valid value and submits without blurring.

**Combobox semantics.** The pattern is easy to get almost right. Details that cost time: `aria-expanded` must not be true when there are no options (an empty listbox is invalid), so "no results" is a visible message plus a live-region announcement instead; hover must not move the highlight unless the mouse actually moves (a stationary pointer under a freshly opened list stole the keyboard highlight in one test); Tab in the select-only variant accepts the highlighted option.

**Toast announcements.** A live region only announces changes to content _inside an existing region_. Inserting a whole new role=alert element is unreliable. The toast manager keeps two persistent regions (polite `status`, assertive `alert`) and inserts into them. Timers pause on hover, focus and when the tab is hidden, errors and toasts with an action never auto-dismiss, and F8 moves focus into the region. A limitation I could not remove: while a modal dialog is open, the toast region is inert, so it is not announced.

**Date field.** Locale-ordered spin-button segments, wrap-around stepping, validation that distinguishes incomplete, impossible (31 February) and out-of-range, and a calendar grid with roving focus. Date arithmetic is done on plain year/month/day values, never on local `Date` objects, to avoid timezone off-by-ones.

## How it is kept correct

Tests run in a real browser, with trusted key events, not jsdom. Behaviour tests cover keyboard, ARIA relationships, form participation and focus for every element. An axe-core matrix scans every element in its states across 16 theme combinations and must report zero violations; a contrast test resolves 29 token pairs from computed styles in each. I added negative controls so the suite proves axe _can_ fail, including inside shadow roots. A metadata test keeps the documented API honest.

### What automated axe testing does and does not prove

It proves there are no _detectable_ violations of the rules axe knows, in the states I constructed, in Chromium. It does not prove a screen reader user can finish a task. It cannot hear a live region. It accepts a label of "Field 1". It cannot judge whether focus order or error wording helps a person. Automated tools find a minority of real barriers.

**Manual checking: what I did and did not do.** I did not test with NVDA, JAWS, VoiceOver or TalkBack, and I did not run the suite in Firefox or Safari. I reviewed forced-colours and 320px reflow only through Chromium emulation and screenshots, not on real Windows or a phone. Keyboard behaviour is verified by automated tests, with no separate hand-driven pass. Touch target sizes come from tokens and were not measured on a device. These are listed on the docs [accessibility page](https://victor-wambua.github.io/msingi-ui/#/a11y) too, and they are the first things I would do next.

## Bundle-size discipline

I measure, not estimate. A script follows each entry's imports, concatenates the files, and compresses at gzip -9 and brotli -11. The whole library is 27.7 KB gzip (23.6 KB brotli) and `tokens.css` is 2.3 KB gzip; the aim was under 25 KB gzip and I missed it by 2.7 KB. Choices that kept it down: native elements instead of reimplementation, no fonts or icon files, CSS as minified strings, a shared listbox engine, per-component entry points so you pay only for what you import. The heaviest entry is the date field (10.1 KB gzip) because it contains a calendar. axe-core is in the docs preview frames only; the library has no dependencies.

## What I would do differently, and what is next

I would write the metadata file (`meta/components.json`) first: it ended up driving the docs, the manifest and the tests, and writing it late meant fixing drift. I would also have set up the minifier target before the first build. Next: real screen-reader passes, Firefox and WebKit in CI, a checkbox, radio group and switch, Swahili message packs, and npm publication with provenance.

## Status

Portfolio build. The library and docs run locally and are deployed to GitHub Pages. All data is synthetic (Kenyan-flavoured fake names, numbers like 0700 000 001). Nothing is published to npm, nothing is used in production, and nothing has been audited by a third party. Test counts (328 passing across 17 files), sizes and axe results quoted here come from runs I did on the final code.
