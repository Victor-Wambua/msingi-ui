import { define, defineProps, MsiElement, uid } from '../core/element';
import css from '../styles/disclosure.css?inline';

/**
 * `<msi-disclosure>`: a heading containing a button that shows/hides a panel (WAI-ARIA Disclosure
 * pattern). The summary goes in `slot="summary"`. Collapsed content uses `hidden="until-found"`,
 * so browser find-in-page can still reveal it.
 */
export class MsiDisclosure extends MsiElement {
  static override styles = css;

  declare open: boolean;
  declare disabled: boolean;
  declare level: number;

  protected render(): void {
    const btn = uid('msi-dt');
    const panel = uid('msi-dp');
    this.root.innerHTML = `<div class="head" part="heading" role="heading"><button class="trigger" part="trigger" type="button" id="${btn}" aria-controls="${panel}"><span class="summary"><slot name="summary"></slot></span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div><div class="panel" part="panel" id="${panel}" role="region" aria-labelledby="${btn}"><div class="inner"><slot></slot></div></div>`;
    this.trigger.addEventListener('click', () => {
      if (!this.disabled) this.toggle();
    });
    this.$('.panel').addEventListener('beforematch', () => this.#set(true));
    this.sync();
  }

  get trigger(): HTMLButtonElement {
    return this.$<HTMLButtonElement>('.trigger');
  }

  protected override update(name: string): void {
    if (name === 'open') this.emit('msi-toggle', { open: this.open });
    this.sync();
  }

  protected sync(): void {
    const open = this.open;
    this.trigger.setAttribute('aria-expanded', String(open));
    this.trigger.setAttribute('aria-disabled', String(this.disabled));
    const panel = this.$('.panel');
    if (open) panel.removeAttribute('hidden');
    else panel.setAttribute('hidden', 'until-found');
    this.$('.head').setAttribute('aria-level', String(this.level || 3));
    // APG: too many region landmarks add noise, so the accordion turns them off beyond 6 panels
    if (this.hasAttribute('data-no-region')) panel.removeAttribute('role');
    else panel.setAttribute('role', 'region');
  }

  #set(open: boolean): void {
    this.open = open;
  }
  toggle(): void {
    this.#set(!this.open);
  }
  focusTrigger(): void {
    this.trigger.focus();
  }
}

/**
 * `<msi-accordion>`: a group of disclosures. By default opening one closes the others
 * (`multiple` allows several). Up/Down/Home/End move between headers.
 */
export class MsiAccordion extends MsiElement {
  declare multiple: boolean;

  protected render(): void {
    this.root.innerHTML = '<slot></slot>';
    this.addEventListener('msi-toggle', (e) => {
      const d = e.target as MsiDisclosure;
      if (!(d instanceof MsiDisclosure) || !(e as CustomEvent).detail.open || this.multiple) return;
      for (const other of this.items) if (other !== d && other.open) other.open = false;
    });
    this.addEventListener('keydown', (e) => this.#onKey(e));
    this.root.addEventListener('slotchange', () => this.#sync());
    this.#sync();
  }

  get items(): MsiDisclosure[] {
    return [...this.querySelectorAll<MsiDisclosure>(':scope > msi-disclosure')];
  }

  #sync(): void {
    const many = this.items.length > 6;
    for (const d of this.items) d.toggleAttribute('data-no-region', many);
    if (!this.multiple) {
      const opened = this.items.filter((d) => d.open);
      for (const d of opened.slice(1)) d.open = false;
    }
  }

  #onKey(e: KeyboardEvent): void {
    const items = this.items;
    const d = (e.target as Element).closest('msi-disclosure') as MsiDisclosure | null;
    if (!d || e.composedPath()[0] !== d.trigger) return;
    const i = items.indexOf(d);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    items[(to + items.length) % items.length]?.focusTrigger();
  }
}

defineProps(MsiDisclosure, { open: 'bool', disabled: 'bool', level: 'number' });
defineProps(MsiAccordion, { multiple: 'bool' });
define('msi-disclosure', MsiDisclosure);
define('msi-accordion', MsiAccordion);
