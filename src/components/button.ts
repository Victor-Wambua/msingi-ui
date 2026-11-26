import { define, defineProps, MsiElement, observe } from '../core/element';
import css from '../styles/button.css?inline';

/** String ARIA attributes forwarded from the host to the real <button>. */
const ARIA = ['aria-label', 'aria-pressed', 'aria-expanded', 'aria-haspopup', 'aria-current', 'aria-checked'];
/** ID-reference attributes: forwarded as element references, which can cross the shadow boundary. */
const ARIA_REFS: Record<
  string,
  'ariaDescribedByElements' | 'ariaLabelledByElements' | 'ariaControlsElements'
> = {
  'aria-describedby': 'ariaDescribedByElements',
  'aria-labelledby': 'ariaLabelledByElements',
  'aria-controls': 'ariaControlsElements',
};

/**
 * `<msi-button>`: a real `<button>` (or `<a>` when `href` is set) inside the shadow root, so
 * activation, focus and disabled behaviour are the browser's. Form-associated: `type="submit"`
 * submits the owning form and `type="reset"` resets it.
 */
export class MsiButton extends MsiElement {
  static formAssociated = true;
  static override styles = css;
  static override shadowOptions: Partial<ShadowRootInit> = { delegatesFocus: true };

  declare variant: string;
  declare size: string;
  declare type: string;
  declare href: string;
  declare disabled: boolean;
  declare loading: boolean;
  declare block: boolean;

  readonly #internals = this.attachInternals();
  #el!: HTMLButtonElement | HTMLAnchorElement;
  #aria = new Map<string, string>();

  constructor() {
    super();
    this.addEventListener('click', (e) => {
      if (this.disabled || this.loading) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      const form = this.#internals.form;
      if (!form || e.defaultPrevented) return;
      // Deferred so author click listeners can call preventDefault() first
      queueMicrotask(() => {
        if (e.defaultPrevented) return;
        if (this.type === 'submit') form.requestSubmit();
        else if (this.type === 'reset') form.reset();
      });
    });
  }

  /** The inner focusable element (useful for tests and advanced integrations). */
  get control(): HTMLButtonElement | HTMLAnchorElement {
    return this.#el;
  }

  protected render(): void {
    this.sync();
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    // Stripping forwarded ARIA from the host fires this with null: nothing to do
    if (name.startsWith('aria-') && value === null) return;
    super.attributeChangedCallback(name, old, value);
  }

  protected override update(): void {
    this.sync();
  }

  protected sync(): void {
    const wantLink = this.hasAttribute('href') && !this.disabled;
    if (!this.#el || (this.#el.tagName === 'A') !== wantLink) {
      this.root.innerHTML = `<${wantLink ? 'a' : 'button'} class="btn" part="button"><span class="spinner" part="spinner" aria-hidden="true" hidden></span><slot></slot></${wantLink ? 'a' : 'button'}>`;
      this.#el = this.$<HTMLButtonElement | HTMLAnchorElement>('.btn');
      if (this.#el instanceof HTMLButtonElement) this.#el.type = 'button';
    }
    const el = this.#el;
    if (el instanceof HTMLAnchorElement) {
      el.href = this.href;
      for (const a of ['target', 'rel', 'download']) {
        const v = this.getAttribute(a);
        if (v === null) el.removeAttribute(a);
        else el.setAttribute(a, v);
      }
    } else {
      el.disabled = this.disabled;
      // `loading` keeps the button focusable (aria-disabled, not disabled) and announces busy state
      if (this.loading) {
        el.setAttribute('aria-disabled', 'true');
        el.setAttribute('aria-busy', 'true');
      } else {
        el.removeAttribute('aria-disabled');
        el.removeAttribute('aria-busy');
      }
    }
    el.querySelector<HTMLElement>('.spinner')!.hidden = !this.loading;
    this.forwardAria();
  }

  /** Forward ARIA from the host to the inner control, then strip it from the host (a generic
   * element must not carry aria-label). Values stay readable through `getAttribute` on `control`. */
  protected forwardAria(): void {
    for (const name of ARIA) {
      const v = this.getAttribute(name);
      if (v !== null) this.#aria.set(name, v);
      if (this.#aria.has(name)) this.#el.setAttribute(name, this.#aria.get(name)!);
    }
    for (const [name, prop] of Object.entries(ARIA_REFS)) {
      const ids = this.getAttribute(name);
      if (ids === null) continue;
      const scope = this.getRootNode() as Document | ShadowRoot;
      const els = ids
        .split(/\s+/)
        .map((id) => scope.getElementById?.(id))
        .filter((e): e is HTMLElement => Boolean(e));
      if (prop in this.#el) (this.#el as unknown as Record<string, unknown>)[prop] = els;
      this.#aria.set(name, ids);
    }
    for (const name of [...ARIA, ...Object.keys(ARIA_REFS)]) {
      if (this.hasAttribute(name)) this.#stripped(name);
    }
  }

  #stripped(name: string): void {
    // removal fires attributeChangedCallback with null, which `update` ignores for ARIA
    this.removeAttribute(name);
  }

  formDisabledCallback(disabled: boolean): void {
    if (this.ready && this.#el instanceof HTMLButtonElement) this.#el.disabled = disabled || this.disabled;
  }
}

defineProps(MsiButton, {
  variant: 'string',
  size: 'string',
  type: 'string',
  href: 'string',
  disabled: 'bool',
  loading: 'bool',
  block: 'bool',
  'icon-only': 'bool',
});
observe(MsiButton, ...ARIA, ...Object.keys(ARIA_REFS), 'target', 'rel', 'download');
define('msi-button', MsiButton);
