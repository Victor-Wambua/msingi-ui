import { uid } from './element';
import { type CheckResult, MsiFormControl } from './form-control';
import { hidePopup, positionPopup, showPopup } from './popup';

export interface PickerOption {
  value: string;
  label: string;
  disabled?: boolean;
  group?: string;
}

export interface LoadContext {
  signal: AbortSignal;
}
export type OptionLoader = (query: string, ctx: LoadContext) => Promise<PickerOption[]>;

const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Shared engine for `<msi-select>` (select-only combobox) and `<msi-combobox>` (editable combobox
 * with list autocomplete). Both follow the WAI-ARIA Combobox pattern: DOM focus stays on the
 * combobox element and the highlighted option is exposed with `aria-activedescendant`.
 */
export abstract class MsiPicker extends MsiFormControl {
  static editable = false;

  declare placeholder: string;
  declare debounce: number;
  declare minChars: number;

  /** Async hook: called with the typed query, returns the options to show. Abortable. */
  loadOptions: OptionLoader | undefined = undefined;

  #options: PickerOption[] = [];
  #view: PickerOption[] = [];
  #selected: PickerOption | null = null;
  #active = -1;
  #queryDirty = false;
  #buffer = '';
  #bufferTimer = 0;
  #loadTimer = 0;
  #abort?: AbortController;
  #loading = false;
  #pendingValue: string | null = null;
  #mo?: MutationObserver;
  #combo!: HTMLElement;
  #popup!: HTMLElement;
  #list!: HTMLElement;
  #msg!: HTMLElement;
  #status!: HTMLElement;
  readonly #listId = uid('msi-lb');
  readonly #onViewport = (): void => this.#position();

  get #editable(): boolean {
    return (this.constructor as typeof MsiPicker).editable;
  }
  protected get anchor(): HTMLElement {
    return this.#combo;
  }

  // ---- public API ---------------------------------------------------------------------------
  get options(): PickerOption[] {
    return this.#options;
  }
  set options(list: PickerOption[]) {
    this.#options = list.map((o) => ({ ...o, value: String(o.value) }));
    this.#fromProperty = true;
    this.#afterOptions();
  }
  #fromProperty = false;

  get value(): string {
    return this.#selected?.value ?? this.#pendingValue ?? '';
  }
  set value(v: string) {
    const hit = this.#options.find((o) => o.value === String(v)) ?? null;
    this.#pendingValue = hit ? null : String(v);
    this.#setSelected(hit, false);
  }
  get selectedOption(): PickerOption | null {
    return this.#selected;
  }
  /** Set the selection to an option that may not be in the current list (e.g. async results). */
  set selectedOption(o: PickerOption | null) {
    this.#setSelected(o, false);
  }
  get isOpen(): boolean {
    return this.ready && this.#popup.matches(':popover-open');
  }

  // ---- rendering ----------------------------------------------------------------------------
  protected render(): void {
    const { control, label, error } = this.ids;
    const control$ = this.#editable
      ? `<input id="${control}" part="input" role="combobox" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-autocomplete="list" aria-haspopup="listbox" aria-expanded="false" aria-controls="${this.#listId}"><button class="toggle" part="toggle" type="button" tabindex="-1" aria-label="Show options" aria-controls="${this.#listId}">${CHEVRON}</button>`
      : `<div id="${control}" class="trigger" part="trigger" role="combobox" tabindex="0" aria-haspopup="listbox" aria-expanded="false" aria-controls="${this.#listId}" aria-labelledby="${label}"><span class="value" part="value"></span>${CHEVRON.replace('<svg', '<svg class="chev"')}</div>`;
    this.root.innerHTML = `${this.chrome(control$)}<div class="popup" part="popup" popover="manual"><div class="list" id="${this.#listId}" part="listbox" role="listbox" aria-labelledby="${label}"></div><div class="msg" part="message" aria-hidden="true" hidden></div></div><div class="sr-only" role="status" aria-live="polite"></div>`;
    void error;
    this.#combo = this.$(this.#editable ? 'input' : '.trigger');
    this.#popup = this.$('.popup');
    this.#list = this.$('.list');
    this.#msg = this.$('.msg');
    this.#status = this.$('.sr-only');

    this.#combo.addEventListener('keydown', (e) => this.#onKey(e as KeyboardEvent));
    this.#combo.addEventListener('blur', () => this.#onBlur());
    this.#popup.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus on the combobox
    this.#popup.addEventListener('click', (e) => {
      const i = this.#optionIndex(e.target);
      if (i >= 0) this.#choose(this.#view[i]!);
    });
    this.#popup.addEventListener('mousemove', (e) => {
      const i = this.#optionIndex(e.target);
      if (i >= 0 && i !== this.#active) this.#setActive(i, false);
    });
    this.$('.label').addEventListener('click', () => this.#combo.focus());
    if (this.#editable) {
      this.#combo.addEventListener('input', () => this.#onInput());
      this.$('.toggle').addEventListener('click', () => {
        this.#combo.focus();
        this.isOpen ? this.#close() : this.#open('selected');
      });
    } else {
      this.#combo.addEventListener('click', () => (this.isOpen ? this.#close() : this.#open('selected')));
    }
    this.listenForInvalid();
    this.#readLightOptions();
    this.sync();
  }

  protected override connected(): void {
    // <option> children are the declarative option source
    this.#mo = new MutationObserver(() => {
      if (!this.#fromProperty) this.#readLightOptions();
    });
    this.#mo.observe(this, { childList: true, subtree: true, attributes: true, characterData: true });
  }
  protected override disconnected(): void {
    this.#mo?.disconnect();
    this.#close(false);
  }

  protected override update(name: string, value: string | null): void {
    if (name === 'value' && !this.#selected && this.#options.length) {
      this.#pendingValue = value;
      this.#afterOptions();
      return;
    }
    this.sync();
  }

  protected sync(): void {
    const disabled = this.disabled;
    const c = this.#combo;
    if (c instanceof HTMLInputElement) {
      c.disabled = disabled;
      c.required = false; // validity is ours; native `required` on the text box would block on empty text
      c.placeholder = this.placeholder;
    } else {
      c.setAttribute('aria-disabled', String(disabled));
      c.tabIndex = disabled ? -1 : 0;
      c.toggleAttribute('aria-required', this.required);
      c.setAttribute('aria-required', String(this.required));
    }
    if (c instanceof HTMLInputElement) c.setAttribute('aria-required', String(this.required));
    this.#renderValue();
    this.syncChrome();
  }

  #readLightOptions(): void {
    if (this.#fromProperty) return;
    const list: PickerOption[] = [];
    let selectedValue: string | null = null;
    for (const node of this.querySelectorAll(':scope > option, :scope > optgroup > option')) {
      const o = node as HTMLOptionElement;
      const group = o.parentElement instanceof HTMLOptGroupElement ? o.parentElement.label : undefined;
      list.push({
        value: o.value,
        label: o.label || o.textContent?.trim() || o.value,
        disabled: o.disabled,
        group,
      });
      if (o.hasAttribute('selected')) selectedValue = o.value;
    }
    this.#options = list;
    if (selectedValue !== null && !this.#selected) this.#pendingValue = selectedValue;
    this.#afterOptions();
  }

  #afterOptions(): void {
    if (!this.ready) return;
    const want = this.#pendingValue ?? this.getAttribute('value');
    if (!this.#selected || !this.#options.some((o) => o.value === this.#selected?.value)) {
      const hit = want ? this.#options.find((o) => o.value === want) : undefined;
      // A selection made from async results survives later option updates
      if (hit) this.#setSelected(hit, false);
    }
    this.#view = this.#filtered();
    this.#renderList();
    this.#renderValue();
    this.refresh();
  }

  #filtered(): PickerOption[] {
    if (!this.#editable || !this.#queryDirty || this.loadOptions) return this.#options;
    const q = fold((this.#combo as HTMLInputElement).value.trim());
    return q ? this.#options.filter((o) => fold(o.label).includes(q)) : this.#options;
  }

  #renderList(): void {
    this.#list.replaceChildren();
    const groups = new Map<string, HTMLElement>();
    this.#view.forEach((o, i) => {
      const el = document.createElement('div');
      el.id = `${this.#listId}-${i}`;
      el.setAttribute('role', 'option');
      el.dataset.i = String(i);
      el.setAttribute('aria-selected', String(o.value === this.#selected?.value));
      if (o.disabled) el.setAttribute('aria-disabled', 'true');
      el.textContent = o.label;
      let parent: HTMLElement = this.#list;
      if (o.group) {
        let g = groups.get(o.group);
        if (!g) {
          g = document.createElement('div');
          g.setAttribute('role', 'group');
          const gl = document.createElement('div');
          gl.setAttribute('role', 'presentation');
          gl.id = `${this.#listId}-g${groups.size}`;
          gl.textContent = o.group;
          g.setAttribute('aria-labelledby', gl.id);
          g.append(gl);
          groups.set(o.group, g);
          this.#list.append(g);
        }
        parent = g;
      }
      parent.append(el);
    });
    if (this.#active >= this.#view.length) this.#active = -1;
    this.#markActive();
  }

  #renderValue(): void {
    if (!this.#combo) return;
    const label = this.#selected?.label ?? '';
    if (this.#combo instanceof HTMLInputElement) {
      if (!this.#queryDirty) this.#combo.value = label;
    } else {
      const v = this.$('.value');
      v.textContent = label || this.placeholder || ' ';
      v.classList.toggle('placeholder', !label);
    }
  }

  // ---- selection + form ---------------------------------------------------------------------
  #setSelected(o: PickerOption | null, emit: boolean): void {
    const changed = (o?.value ?? '') !== (this.#selected?.value ?? '');
    this.#selected = o;
    if (o) this.#pendingValue = null;
    this.#queryDirty = false;
    if (this.ready) {
      this.internals.setFormValue(o?.value ?? '');
      this.#renderValue();
      if (this.#view.length) this.#renderList();
      this.refresh();
    }
    if (emit && changed) {
      this.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      this.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  #choose(o: PickerOption): void {
    if (o.disabled) return;
    this.#setSelected(o, true);
    this.#close();
  }

  protected check(): CheckResult {
    const missing = this.required && !this.value;
    return {
      flags: { valueMissing: missing },
      message: this.getAttribute('required-message') ?? 'Choose an option.',
    };
  }
  protected resetValue(): void {
    this.#pendingValue = this.getAttribute('value');
    this.#setSelected(null, false);
    this.#afterOptions();
  }
  protected restoreValue(value: string): void {
    this.value = value;
  }
  protected setDisabled(disabled: boolean): void {
    if (this.ready)
      this.#combo instanceof HTMLInputElement
        ? (this.#combo.disabled = disabled || this.disabled)
        : this.#combo.setAttribute('aria-disabled', String(disabled || this.disabled));
  }

  // ---- popup ---------------------------------------------------------------------------------
  #open(where: 'selected' | 'first' | 'last' | 'none'): void {
    if (this.disabled || this.isOpen) return;
    this.#view = this.#filtered();
    this.#renderList();
    if (!this.#view.length) return this.#showMessage();
    this.#show();
    const sel = this.#view.findIndex((o) => o.value === this.#selected?.value);
    const first = this.#view.findIndex((o) => !o.disabled);
    const last = this.#view.findLastIndex((o) => !o.disabled);
    const idx = { selected: sel >= 0 ? sel : this.#editable ? -1 : first, first, last, none: -1 }[where];
    this.#setActive(idx);
    this.#announceCount();
  }

  #show(): void {
    this.#msg.hidden = true;
    showPopup(this.#popup);
    this.#position();
    this.#combo.setAttribute('aria-expanded', 'true');
    this.$('.control').toggleAttribute('data-open', true);
    window.addEventListener('resize', this.#onViewport);
    window.addEventListener('scroll', this.#onViewport, true);
  }

  #close(restoreText = true): void {
    if (!this.ready) return;
    clearTimeout(this.#loadTimer);
    this.#abort?.abort();
    this.#loading = false;
    hidePopup(this.#popup);
    this.#combo.setAttribute('aria-expanded', 'false');
    this.#combo.removeAttribute('aria-activedescendant');
    this.$('.control').removeAttribute('data-open');
    this.#active = -1;
    window.removeEventListener('resize', this.#onViewport);
    window.removeEventListener('scroll', this.#onViewport, true);
    if (restoreText && this.#editable) {
      this.#queryDirty = false;
      this.#renderValue();
    }
  }

  #position(): void {
    if (this.isOpen || !this.#msg.hidden)
      positionPopup(this.$('.control'), this.#popup, { matchWidth: true, gap: 4 });
  }

  /** Visible (and announced) message when there is nothing to pick: loading / no results. */
  #showMessage(): void {
    const text = this.#loading
      ? (this.getAttribute('loading-text') ?? 'Loading…')
      : (this.getAttribute('empty-text') ?? 'No results found');
    this.#list.replaceChildren();
    this.#msg.textContent = text;
    this.#msg.hidden = false;
    showPopup(this.#popup);
    this.#position();
    this.#combo.setAttribute('aria-expanded', 'false');
    this.#combo.removeAttribute('aria-activedescendant');
    this.#say(text);
  }

  #say(text: string): void {
    this.#status.textContent = '';
    // a short delay makes repeated identical messages announce again
    setTimeout(() => (this.#status.textContent = text), 50);
  }

  #announceCount(): void {
    if (!this.#editable) return;
    const n = this.#view.length;
    this.#say(n === 1 ? '1 result available' : `${n} results available`);
  }

  #optionIndex(target: EventTarget | null): number {
    const el = (target as Element | null)?.closest?.('[role="option"]') as HTMLElement | null;
    return el ? Number(el.dataset.i) : -1;
  }

  #setActive(i: number, scroll = true): void {
    this.#active = i;
    this.#markActive(scroll);
  }

  #markActive(scroll = true): void {
    for (const el of this.#list.querySelectorAll<HTMLElement>('[role="option"]')) {
      const on = Number(el.dataset.i) === this.#active;
      el.toggleAttribute('data-active', on);
      if (on) {
        this.#combo.setAttribute('aria-activedescendant', el.id);
        if (scroll) el.scrollIntoView({ block: 'nearest' });
      }
    }
    if (this.#active < 0) this.#combo.removeAttribute('aria-activedescendant');
  }

  #move(from: number, step: number): number {
    const n = this.#view.length;
    let i = from;
    for (let k = 0; k < n; k++) {
      i += step;
      if (i < 0 || i >= n) return from;
      if (!this.#view[i]!.disabled) return i;
    }
    return from;
  }

  // ---- input ---------------------------------------------------------------------------------
  #onBlur(): void {
    this.touched = true;
    this.#close();
    this.refresh();
  }

  #onInput(): void {
    const input = this.#combo as HTMLInputElement;
    this.#queryDirty = true;
    if (!input.value && this.#selected) this.#setSelected(null, true), (this.#queryDirty = true);
    const query = input.value;
    this.emit('msi-query', { query });
    if (this.loadOptions) {
      this.#scheduleLoad(query);
      return;
    }
    this.#view = this.#filtered();
    this.#renderList();
    if (this.#view.length) {
      this.#show();
      this.#setActive(-1);
      this.#announceCount();
    } else {
      this.#close(false);
      this.#showMessage();
    }
  }

  #scheduleLoad(query: string): void {
    clearTimeout(this.#loadTimer);
    this.#abort?.abort();
    const min = this.hasAttribute('min-chars') ? this.minChars : 1;
    if (query.trim().length < min) return this.#close(false);
    this.#loading = true;
    this.#loadTimer = window.setTimeout(
      () => void this.#load(query),
      this.hasAttribute('debounce') ? this.debounce : 200,
    );
  }

  async #load(query: string): Promise<void> {
    const controller = new AbortController();
    this.#abort = controller;
    this.#loading = true;
    this.#view = [];
    this.#showMessage();
    try {
      const result = await this.loadOptions!(query, { signal: controller.signal });
      if (controller.signal.aborted) return; // a newer keystroke superseded this request
      this.#loading = false;
      this.#options = result.map((o) => ({ ...o, value: String(o.value) }));
      this.#view = this.#options;
      this.#renderList();
      if (this.#view.length) {
        this.#msg.hidden = true;
        this.#show();
        this.#setActive(-1);
        this.#announceCount();
      } else this.#showMessage();
    } catch (err) {
      if (controller.signal.aborted) return;
      this.#loading = false;
      this.#msg.textContent = this.getAttribute('error-text') ?? 'Could not load options';
      this.#msg.hidden = false;
      this.#say(this.#msg.textContent);
      this.emit('msi-load-error', { error: err });
    }
  }

  #onKey(e: KeyboardEvent): void {
    if (this.disabled) return;
    const open = this.isOpen;
    const editable = this.#editable;
    const view = this.#view;
    const { key, altKey } = e;
    switch (key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!open)
          return this.#open(altKey && editable ? 'none' : editable && this.#selected ? 'first' : 'selected');
        if (!altKey) this.#setActive(this.#move(this.#active, 1));
        return;
      case 'ArrowUp':
        e.preventDefault();
        if (!open) return this.#open('last');
        if (altKey) return this.#active >= 0 ? this.#choose(view[this.#active]!) : this.#close();
        this.#setActive(this.#active < 0 ? this.#move(view.length, -1) : this.#move(this.#active, -1));
        return;
      case 'Home':
      case 'End':
        if (editable) return; // caret movement in the text box
        e.preventDefault();
        if (!open) return this.#open(key === 'Home' ? 'first' : 'last');
        return this.#setActive(key === 'Home' ? this.#move(-1, 1) : this.#move(view.length, -1));
      case 'PageDown':
      case 'PageUp':
        if (!open) return;
        e.preventDefault();
        return this.#setActive(this.#clamp(this.#active + (key === 'PageDown' ? 10 : -10)));
      case 'Enter':
        if (open && this.#active >= 0) {
          e.preventDefault();
          this.#choose(view[this.#active]!);
        } else if (!open && !editable) {
          e.preventDefault();
          this.#open('selected');
        }
        return;
      case ' ':
        if (editable) return;
        e.preventDefault();
        if (open && this.#buffer) return this.#typeahead(' ');
        return open && this.#active >= 0 ? this.#choose(view[this.#active]!) : this.#open('selected');
      case 'Escape':
        if (open) {
          e.preventDefault();
          e.stopPropagation(); // do not also close an enclosing dialog
          this.#close();
        } else if (editable && this.#combo instanceof HTMLInputElement && this.#combo.value) {
          e.preventDefault();
          (this.#combo as HTMLInputElement).value = '';
          this.#setSelected(null, true);
        }
        return;
      case 'Tab':
        // APG select-only: Tab accepts the highlighted option, then moves on
        if (open && !editable && this.#active >= 0) this.#choose(view[this.#active]!);
        else this.#close();
        return;
      default:
        if (!editable && key.length === 1 && !e.ctrlKey && !e.metaKey && !altKey) {
          e.preventDefault();
          this.#typeahead(key);
        }
    }
  }

  #clamp(i: number): number {
    const n = this.#view.length;
    const c = Math.max(0, Math.min(n - 1, i));
    return this.#view[c]?.disabled ? this.#active : c;
  }

  #typeahead(char: string): void {
    this.#buffer += char.toLowerCase();
    clearTimeout(this.#bufferTimer);
    this.#bufferTimer = window.setTimeout(() => (this.#buffer = ''), 700);
    if (!this.isOpen) this.#open('selected');
    const view = this.#view;
    const start = this.#active;
    const repeated = [...this.#buffer].every((c) => c === this.#buffer[0]);
    const needle = repeated ? this.#buffer[0]! : this.#buffer;
    const order = [...view.keys()];
    const rotated = [
      ...order.slice(start + (repeated ? 1 : 0)),
      ...order.slice(0, start + (repeated ? 1 : 0)),
    ];
    const hit = rotated.find((i) => !view[i]!.disabled && fold(view[i]!.label).startsWith(needle));
    if (hit !== undefined) this.#setActive(hit);
  }
}
