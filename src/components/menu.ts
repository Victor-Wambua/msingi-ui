import { define, defineProps, MsiElement, uid } from '../core/element';
import { hidePopup, positionPopup, showPopup } from '../core/popup';
import css from '../styles/menu.css?inline';

const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const ITEM = 'button,a[href],[role^="menuitem"],hr,[role="separator"]';

/**
 * `<msi-menu>`: WAI-ARIA Menu Button pattern. Put items (`<button>`, `<a href>` or elements with
 * `role="menuitemcheckbox|menuitemradio"`) and `<hr>` separators straight inside. The trigger label
 * comes from the `label` attribute or `slot="trigger"`.
 */
export class MsiMenu extends MsiElement {
  static override styles = css;
  static override shadowOptions: Partial<ShadowRootInit> = { delegatesFocus: false };

  declare label: string;
  declare placement: string;
  declare disabled: boolean;

  #buffer = '';
  #bufferTimer = 0;
  #mo?: MutationObserver;
  readonly #onOutside = (e: Event): void => {
    if (!e.composedPath().includes(this)) this.close(false);
  };
  readonly #onViewport = (): void => this.#position();

  protected render(): void {
    const id = uid('msi-menu');
    this.root.innerHTML = `<button class="trigger" part="trigger" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="${id}"><slot name="trigger"><span class="label"></span></slot>${CHEVRON}</button><div class="menu" part="menu" id="${id}" role="menu" popover="manual"><slot></slot></div>`;
    const trigger = this.trigger;
    this.$('.menu').setAttribute('aria-labelledby', (trigger.id = uid('msi-mt')));
    trigger.addEventListener('click', () => (this.isOpen ? this.close() : this.open('first')));
    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') e.preventDefault(), this.open('first');
      else if (e.key === 'ArrowUp') e.preventDefault(), this.open('last');
    });
    this.$('.menu').addEventListener('keydown', (e) => this.#onKey(e as KeyboardEvent));
    this.$('.menu').addEventListener('click', (e) => this.#onActivate(e));
    this.root.addEventListener('slotchange', () => this.#prepareItems());
    this.sync();
  }

  protected override connected(): void {
    this.#mo = new MutationObserver(() => this.#prepareItems());
    this.#mo.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled'],
    });
  }
  protected override disconnected(): void {
    this.#mo?.disconnect();
    this.close(false);
  }
  protected override update(): void {
    this.sync();
  }

  get trigger(): HTMLButtonElement {
    return this.$<HTMLButtonElement>('.trigger');
  }
  get isOpen(): boolean {
    return this.$('.menu').matches(':popover-open');
  }
  /** The actionable items, in order. */
  get items(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('[role^="menuitem"]')].filter((el) => !el.hidden);
  }

  protected sync(): void {
    this.$('.label').textContent = this.label;
    this.trigger.disabled = this.disabled;
    const aria = this.getAttribute('trigger-label');
    if (aria) this.trigger.setAttribute('aria-label', aria);
    else this.trigger.removeAttribute('aria-label');
    this.#prepareItems();
  }

  #prepareItems(): void {
    for (const el of this.querySelectorAll<HTMLElement>(ITEM)) {
      if (el.matches('hr,[role="separator"]')) {
        el.setAttribute('role', 'separator');
        continue;
      }
      if (!el.hasAttribute('role')) el.setAttribute('role', 'menuitem');
      el.tabIndex = -1;
      // Disabled items stay focusable per APG, so `disabled` becomes `aria-disabled`
      if (el.hasAttribute('disabled')) {
        el.removeAttribute('disabled');
        el.setAttribute('aria-disabled', 'true');
      }
    }
  }

  /** Open the menu and move focus to an item. */
  open(where: 'first' | 'last' | 'none' = 'first'): void {
    if (this.disabled || this.isOpen) return;
    const menu = this.$('.menu');
    this.#prepareItems();
    showPopup(menu);
    positionPopup(this.trigger, menu, { placement: this.placement === 'top' ? 'top' : 'bottom', gap: 4 });
    this.trigger.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', this.#onOutside, true);
    window.addEventListener('resize', this.#onViewport);
    window.addEventListener('scroll', this.#onViewport, true);
    const items = this.items;
    if (where === 'first') items[0]?.focus();
    else if (where === 'last') items[items.length - 1]?.focus();
    this.emit('msi-open');
  }

  close(returnFocus = true): void {
    if (!this.ready || !this.isOpen) return;
    hidePopup(this.$('.menu'));
    this.trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', this.#onOutside, true);
    window.removeEventListener('resize', this.#onViewport);
    window.removeEventListener('scroll', this.#onViewport, true);
    if (returnFocus) this.trigger.focus();
    this.emit('msi-close');
  }

  #position(): void {
    if (this.isOpen)
      positionPopup(this.trigger, this.$('.menu'), {
        placement: this.placement === 'top' ? 'top' : 'bottom',
        gap: 4,
      });
  }

  #current(): number {
    return this.items.indexOf((this.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement);
  }

  #onKey(e: KeyboardEvent): void {
    const items = this.items;
    const i = this.#current();
    const go = (n: number): void => (e.preventDefault(), items[(n + items.length) % items.length]?.focus());
    switch (e.key) {
      case 'ArrowDown':
        return go(i + 1);
      case 'ArrowUp':
        return go(i < 0 ? items.length - 1 : i - 1);
      case 'Home':
        return go(0);
      case 'End':
        return go(items.length - 1);
      case 'Escape':
        e.preventDefault();
        return this.close();
      case 'Tab':
        // Close and let the browser continue tabbing from the trigger
        return this.close();
      case 'Enter':
      case ' ':
        if (i >= 0) {
          e.preventDefault();
          items[i]!.click();
        }
        return;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          this.#buffer += e.key.toLowerCase();
          clearTimeout(this.#bufferTimer);
          this.#bufferTimer = window.setTimeout(() => (this.#buffer = ''), 600);
          const order = [...items.slice(i + 1), ...items.slice(0, i + 1)];
          const hit = order.find((el) => el.textContent?.trim().toLowerCase().startsWith(this.#buffer));
          hit?.focus();
        }
    }
  }

  #onActivate(e: Event): void {
    const item = (e.target as Element).closest<HTMLElement>('[role^="menuitem"]');
    if (!item || !this.contains(item)) return;
    if (item.getAttribute('aria-disabled') === 'true') return void e.preventDefault();
    const role = item.getAttribute('role');
    if (role === 'menuitemcheckbox')
      item.setAttribute('aria-checked', String(item.getAttribute('aria-checked') !== 'true'));
    else if (role === 'menuitemradio') {
      for (const r of this.querySelectorAll('[role="menuitemradio"]'))
        r.setAttribute('aria-checked', String(r === item));
    }
    this.emit('msi-select', { item, value: item.dataset.value ?? item.textContent?.trim() ?? '' });
    // Checkbox and radio items keep the menu open so several can be changed; others close it
    if (role === 'menuitem') this.close();
  }
}

defineProps(MsiMenu, { label: 'string', placement: 'string', disabled: 'bool' });
MsiMenu.observedAttributes.push('trigger-label');
define('msi-menu', MsiMenu);
