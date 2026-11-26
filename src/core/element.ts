import baseCss from '../styles/base.css?inline';

let counter = 0;
/** Unique id for wiring ARIA relationships inside one shadow tree or across the light DOM. */
export const uid = (prefix = 'msi'): string => `${prefix}-${++counter}`;

const sheets = new WeakMap<object, CSSStyleSheet>();

type PropKind = 'bool' | 'string' | 'number';

/**
 * Minimal base class: an open shadow root with a constructable stylesheet, a one-time `render()`
 * and attribute-driven `update()`. No framework, no templating dependency.
 */
export abstract class MsiElement extends HTMLElement {
  static styles = '';
  static observedAttributes: string[] = [];
  static shadowOptions: Partial<ShadowRootInit> = {};

  readonly root: ShadowRoot;
  protected ready = false;

  constructor() {
    super();
    const ctor = this.constructor as typeof MsiElement;
    this.root = this.attachShadow({ mode: 'open', ...ctor.shadowOptions });
    let sheet = sheets.get(ctor);
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(baseCss + ctor.styles);
      sheets.set(ctor, sheet);
    }
    this.root.adoptedStyleSheets = [sheet];
  }

  connectedCallback(): void {
    if (!this.ready) {
      this.ready = true;
      this.#upgradeProperties();
      this.render();
    }
    this.connected();
  }

  disconnectedCallback(): void {
    this.disconnected();
  }

  /**
   * A property set on the element *before* it was upgraded (a script ran before the definition
   * loaded) is an own data property that shadows our accessor. Re-apply it through the accessor.
   */
  #upgradeProperties(): void {
    const proto = Object.getPrototypeOf(this) as object;
    for (const key of Object.keys(this)) {
      if (key in proto) {
        const value = (this as Record<string, unknown>)[key];
        delete (this as Record<string, unknown>)[key];
        (this as Record<string, unknown>)[key] = value;
      }
    }
  }

  attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    if (this.ready && old !== value) this.update(name, value);
  }

  protected abstract render(): void;
  protected update(_name: string, _value: string | null): void {}
  protected connected(): void {}
  protected disconnected(): void {}

  protected $<T extends Element = HTMLElement>(selector: string): T {
    return this.root.querySelector(selector) as T;
  }

  /** Dispatch a composed, bubbling CustomEvent. Returns false if a listener cancelled it. */
  emit<T>(name: string, detail?: T, cancelable = false): boolean {
    return this.dispatchEvent(
      new CustomEvent<T>(name, { detail, bubbles: true, composed: true, cancelable }),
    );
  }
}

/** Define reflected attribute/property pairs on a class and register them as observed attributes. */
export function defineProps(ctor: typeof MsiElement, spec: Record<string, PropKind>): void {
  const inherited = ctor.observedAttributes ?? [];
  ctor.observedAttributes = [...new Set([...inherited, ...Object.keys(spec)])];
  for (const [name, kind] of Object.entries(spec)) {
    // camelCase property for kebab-case attribute names
    const prop = name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    if (Object.hasOwn(ctor.prototype, prop)) continue; // hand-written accessor wins
    Object.defineProperty(ctor.prototype, prop, {
      configurable: true,
      get(this: HTMLElement) {
        if (kind === 'bool') return this.hasAttribute(name);
        const v = this.getAttribute(name);
        return kind === 'number' ? (v === null ? 0 : Number(v)) : (v ?? '');
      },
      set(this: HTMLElement, v: unknown) {
        if (kind === 'bool') this.toggleAttribute(name, Boolean(v));
        else if (v === null || v === undefined) this.removeAttribute(name);
        else this.setAttribute(name, String(v));
      },
    });
  }
}

export function define(tag: string, ctor: CustomElementConstructor): void {
  if (!customElements.get(tag)) customElements.define(tag, ctor);
}

/** Add attributes to the observed list without creating accessors (for ARIA forwarding etc). */
export function observe(ctor: typeof MsiElement, ...names: string[]): void {
  ctor.observedAttributes = [...new Set([...(ctor.observedAttributes ?? []), ...names])];
}

/** The element that really has focus, looking through open shadow roots. */
export function deepActiveElement(root: Document | ShadowRoot = document): Element | null {
  let el = root.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el;
}

export const isRtl = (el: Element): boolean => getComputedStyle(el).direction === 'rtl';
