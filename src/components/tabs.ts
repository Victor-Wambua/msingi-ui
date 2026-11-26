import { define, defineProps, isRtl, MsiElement, uid } from '../core/element';
import css from '../styles/tabs.css?inline';

/**
 * `<msi-tabs>`: WAI-ARIA Tabs pattern. Author plain `<button slot="tab">` and `<div slot="panel">`
 * pairs (matched by order). Roles, ids, aria-controls / aria-labelledby, roving tabindex and
 * keyboard support are added for you, in the light DOM so id references just work.
 */
export class MsiTabs extends MsiElement {
  static override styles = css;

  declare label: string;
  declare orientation: string;
  declare activation: string;
  declare selected: number;

  #mo?: MutationObserver;

  protected render(): void {
    this.root.innerHTML = `<div class="list" part="tablist" role="tablist"><slot name="tab"></slot></div><div class="panels" part="panels"><slot name="panel"></slot></div>`;
    const list = this.$('.list');
    list.addEventListener('keydown', (e) => this.#onKey(e as KeyboardEvent));
    list.addEventListener('click', (e) => {
      const i = this.tabs.indexOf((e.target as Element).closest('[role="tab"]') as HTMLElement);
      if (i >= 0) this.#select(i, true);
    });
    this.root.addEventListener('slotchange', () => this.sync());
    this.sync();
  }

  protected override connected(): void {
    this.#mo = new MutationObserver((records) => {
      // Ignore the attributes we write ourselves; react to structural changes only
      if (records.some((r) => r.type === 'childList')) this.sync();
    });
    this.#mo.observe(this, { childList: true });
  }
  protected override disconnected(): void {
    this.#mo?.disconnect();
  }
  protected override update(name: string): void {
    if (name === 'selected') this.#applySelection(this.selected);
    else this.sync();
  }

  get tabs(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>(':scope > [slot="tab"]')];
  }
  get panels(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>(':scope > [slot="panel"]')];
  }

  protected sync(): void {
    const list = this.$('.list');
    if (this.label) list.setAttribute('aria-label', this.label);
    else list.removeAttribute('aria-label');
    list.setAttribute('aria-orientation', this.orientation === 'vertical' ? 'vertical' : 'horizontal');
    const tabs = this.tabs;
    const panels = this.panels;
    tabs.forEach((tab, i) => {
      const panel = panels[i];
      tab.id ||= uid('msi-tab');
      tab.setAttribute('role', 'tab');
      if (tab instanceof HTMLButtonElement) tab.type = 'button';
      if (panel) {
        panel.id ||= uid('msi-panel');
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', tab.id);
        tab.setAttribute('aria-controls', panel.id);
      }
    });
    this.#applySelection(Math.min(Math.max(this.selected || 0, 0), Math.max(tabs.length - 1, 0)));
  }

  #applySelection(index: number): void {
    const tabs = this.tabs;
    const panels = this.panels;
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      const panel = panels[i];
      if (panel) {
        panel.hidden = !on;
        // Panels with no focusable first content must themselves be reachable (APG)
        if (on && !panel.querySelector('a[href],button,input,select,textarea,[tabindex]')) panel.tabIndex = 0;
        else panel.removeAttribute('tabindex');
      }
    });
  }

  #select(index: number, focus = false): void {
    const tabs = this.tabs;
    if (index < 0 || index >= tabs.length) return;
    const changed = index !== (Number(this.getAttribute('selected')) || 0);
    this.setAttribute('selected', String(index));
    this.#applySelection(index);
    if (focus) tabs[index]!.focus();
    if (changed) this.emit('msi-tab-change', { index, tab: tabs[index], panel: this.panels[index] });
  }

  #onKey(e: KeyboardEvent): void {
    const tabs = this.tabs;
    const current = tabs.indexOf((e.target as Element).closest('[role="tab"]') as HTMLElement);
    if (current < 0) return;
    const vertical = this.orientation === 'vertical';
    const rtl = isRtl(this);
    const next = vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight';
    const prev = vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft';
    let target = -1;
    if (e.key === next) target = (current + 1) % tabs.length;
    else if (e.key === prev) target = (current - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') target = 0;
    else if (e.key === 'End') target = tabs.length - 1;
    else if ((e.key === 'Enter' || e.key === ' ') && this.activation === 'manual') {
      e.preventDefault();
      return this.#select(current, true);
    }
    if (target < 0) return;
    e.preventDefault();
    if (this.activation === 'manual') {
      // manual activation: move focus only (roving tabindex follows focus)
      for (const [i, t] of tabs.entries()) t.tabIndex = i === target ? 0 : -1;
      tabs[target]!.focus();
    } else this.#select(target, true);
  }
}

defineProps(MsiTabs, { label: 'string', orientation: 'string', activation: 'string', selected: 'number' });
define('msi-tabs', MsiTabs);
