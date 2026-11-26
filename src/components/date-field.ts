import {
  compare,
  daysInMonth,
  fmt,
  isValidYMD,
  pad,
  parseISO,
  type SegType,
  segmentLayout,
  today,
  toISO,
  type YMD,
} from '../core/date';
import { define, defineProps, isRtl, observe } from '../core/element';
import { tabbables } from '../core/focus';
import { type CheckResult, MsiFormControl } from '../core/form-control';
import { type DateMessages, defaultMessages } from '../core/messages';
import { hidePopup, positionPopup, showPopup } from '../core/popup';
import css from '../styles/date-field.css?inline';
import fieldCss from '../styles/field.css?inline';
import './calendar';
import type { MsiCalendar } from './calendar';

const CAL_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';

const LIMITS: Record<SegType, { len: number; min: number; max: number; firstDigitMax: number }> = {
  day: { len: 2, min: 1, max: 31, firstDigitMax: 3 },
  month: { len: 2, min: 1, max: 12, firstDigitMax: 1 },
  year: { len: 4, min: 1000, max: 9999, firstDigitMax: 9 },
};

/**
 * `<msi-date-field>`: a segmented, locale-aware date input (day / month / year spin buttons in the
 * order the locale uses) with an optional calendar popup. Form value is an ISO date (`2026-11-25`).
 * Type digits (focus advances), use Up/Down to step, Backspace to clear, or open the calendar.
 */
export class MsiDateField extends MsiFormControl {
  static override styles = fieldCss + css;

  declare locale: string;
  declare min: string;
  declare max: string;
  /** Override any user-facing string (for translation). */
  messages: Partial<DateMessages> | null = null;

  #segs: Record<SegType, HTMLInputElement> = {} as never;
  #order: SegType[] = [];
  #iso = '';
  #pending: string | null = null;
  #dirty = false;
  #layoutKey = '';
  #pop!: HTMLElement;
  #cal!: MsiCalendar;
  #btn!: HTMLButtonElement;
  #group!: HTMLElement;
  readonly #onOutside = (e: Event): void => {
    if (!e.composedPath().includes(this)) this.#closeCalendar(false);
  };

  get #loc(): string {
    return this.locale || document.documentElement.lang || navigator.language || 'en';
  }
  get #msg(): DateMessages {
    return { ...defaultMessages(this.#loc), ...this.messages };
  }
  protected get anchor(): HTMLElement {
    return this.#segs[this.#order[0] ?? 'day'] ?? this.#group;
  }

  protected render(): void {
    const group = `<div class="group" id="${this.ids.control}" part="group" role="group" aria-labelledby="${this.ids.label}"></div>${this.hasAttribute('no-calendar') ? '' : `<button class="cal-btn" part="calendar-button" type="button" aria-haspopup="dialog" aria-expanded="false">${CAL_ICON}</button>`}`;
    this.root.innerHTML = `${this.chrome(group)}<div class="cal-pop" part="popup" popover="manual" role="dialog"><msi-calendar></msi-calendar></div>`;
    this.#group = this.$('.group');
    this.#pop = this.$('.cal-pop');
    this.#cal = this.$<MsiCalendar>('msi-calendar');
    this.#btn = this.$<HTMLButtonElement>('.cal-btn');
    this.$('.label').addEventListener('click', () => this.anchor.focus());
    this.#group.addEventListener('focusout', (e) => {
      const next = (e as FocusEvent).relatedTarget as Node | null;
      if (next && (this.#group.contains(next) || this.root.contains(next))) return;
      this.touched = true;
      this.refresh();
    });
    this.#btn?.addEventListener('click', () =>
      this.#pop.matches(':popover-open') ? this.#closeCalendar(true) : this.#openCalendar(),
    );
    this.#cal.addEventListener('msi-date-select', (e) => {
      e.stopPropagation();
      this.#setISO((e as CustomEvent).detail.value, true);
      this.#closeCalendar(true);
    });
    this.#pop.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.#closeCalendar(true);
      } else if (e.key === 'Tab') this.#trapTab(e);
    });
    this.listenForInvalid();
    this.#buildSegments();
    this.#setISO(this.#pending ?? this.getAttribute('value') ?? '', false);
    this.#pending = null;
    this.sync();
  }

  protected override update(name: string, value: string | null): void {
    if (name === 'value' && !this.#dirty) this.#setISO(value ?? '', false);
    else this.sync();
  }

  protected sync(): void {
    const key = this.#loc;
    if (key !== this.#layoutKey) this.#buildSegments();
    for (const t of this.#order) {
      this.#segs[t].disabled = this.disabled;
      this.#segs[t].setAttribute('aria-required', String(this.required));
    }
    if (this.#btn) {
      this.#btn.disabled = this.disabled;
      const m = this.#msg;
      const v = parseISO(this.#iso);
      this.#btn.setAttribute(
        'aria-label',
        v ? `${m.changeDate}, ${fmt(v, this.#loc, { dateStyle: 'long' })}` : m.chooseDate,
      );
      this.#pop.setAttribute('aria-label', m.chooseDate);
    }
    this.#cal.setAttribute('locale', this.#loc);
    this.#cal.min = this.min;
    this.#cal.max = this.max;
    this.#cal.messages = this.#msg as DateMessages;
    this.syncChrome();
    this.#paint();
    this.#publish();
  }

  // ---- segments ------------------------------------------------------------------------------
  #buildSegments(): void {
    const loc = this.#loc;
    this.#layoutKey = loc;
    const { order, literals } = segmentLayout(loc);
    const m = this.#msg;
    const keep = this.#readSegments();
    this.#group.replaceChildren();
    this.#order = order;
    order.forEach((type, i) => {
      const el = document.createElement('input');
      el.className = 'seg';
      el.part.add('segment', type);
      el.type = 'text';
      el.inputMode = 'numeric';
      el.autocomplete = 'off';
      el.setAttribute('role', 'spinbutton');
      el.setAttribute('aria-label', m[type]);
      el.placeholder = type === 'year' ? 'yyyy' : type === 'month' ? 'mm' : 'dd';
      el.style.inlineSize = `${LIMITS[type].len + 0.8}ch`;
      el.value = keep[type] ?? '';
      el.addEventListener('input', (e) => {
        e.stopPropagation(); // the host emits one input/change per *date* change, not per keystroke
        this.#onInput(type);
      });
      el.addEventListener('keydown', (e) => this.#onKey(e, type));
      el.addEventListener('focus', () => el.select());
      el.addEventListener('blur', () => this.#onSegBlur(type));
      this.#segs[type] = el;
      this.#group.append(el);
      if (i < 2) {
        const sep = document.createElement('span');
        sep.className = 'sep';
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = literals[i] ?? '/';
        this.#group.append(sep);
      }
    });
  }

  #readSegments(): Partial<Record<SegType, string>> {
    const out: Partial<Record<SegType, string>> = {};
    for (const t of this.#order) out[t] = this.#segs[t].value;
    return out;
  }

  #nums(): { y: number; m: number; d: number } {
    return {
      y: Number(this.#segs.year.value) || 0,
      m: Number(this.#segs.month.value) || 0,
      d: Number(this.#segs.day.value) || 0,
    };
  }

  #onInput(type: SegType): void {
    const el = this.#segs[type];
    const lim = LIMITS[type];
    let digits = el.value.replace(/\D/g, '').slice(0, lim.len);
    if (type !== 'year' && digits.length === 2 && Number(digits) > lim.max) digits = String(lim.max);
    el.value = digits;
    const complete =
      digits.length === lim.len ||
      (type !== 'year' && digits.length === 1 && Number(digits) > lim.firstDigitMax);
    if (complete) {
      if (type !== 'year') el.value = pad(Number(digits));
      this.#focusSeg(type, 1);
    }
    this.#fromSegments();
  }

  #onSegBlur(type: SegType): void {
    const el = this.#segs[type];
    if (type !== 'year' && el.value.length === 1) el.value = pad(Number(el.value));
    this.#fromSegments();
  }

  #focusSeg(from: SegType, dir: 1 | -1): void {
    const i = this.#order.indexOf(from) + dir;
    const next = this.#order[i];
    if (next) this.#segs[next].focus();
  }

  #onKey(e: KeyboardEvent, type: SegType): void {
    const lim = LIMITS[type];
    const el = this.#segs[type];
    const rtl = isRtl(this);
    const step = (delta: number): void => {
      e.preventDefault();
      const now = today();
      const cur = el.value ? Number(el.value) : type === 'year' ? now.y : type === 'month' ? now.m : now.d;
      const max = type === 'day' ? this.#dayMax() : lim.max;
      const lo = lim.min;
      let n = el.value ? cur + delta : cur;
      if (type !== 'year') n = ((n - lo + (max - lo + 1)) % (max - lo + 1)) + lo;
      else n = Math.min(lim.max, Math.max(lim.min, n));
      el.value = type === 'year' ? String(n) : pad(n);
      el.select();
      this.#fromSegments();
    };
    switch (e.key) {
      case 'ArrowUp':
        return step(1);
      case 'ArrowDown':
        // Alt+Down opens the calendar, like the native date input
        if (e.altKey) {
          e.preventDefault();
          return this.#openCalendar();
        }
        return step(-1);
      case 'PageUp':
        return step(type === 'year' ? 10 : type === 'month' ? 3 : 7);
      case 'PageDown':
        return step(type === 'year' ? -10 : type === 'month' ? -3 : -7);
      case 'Home':
      case 'End': {
        e.preventDefault();
        const n = e.key === 'Home' ? lim.min : type === 'day' ? this.#dayMax() : lim.max;
        el.value = type === 'year' ? String(n) : pad(n);
        el.select();
        return this.#fromSegments();
      }
      case 'ArrowLeft':
      case 'ArrowRight':
        e.preventDefault();
        return this.#focusSeg(type, (e.key === 'ArrowRight') !== rtl ? 1 : -1);
      case 'Backspace':
      case 'Delete':
        e.preventDefault();
        if (el.value) {
          el.value =
            e.key === 'Backspace' && !el.selectionStart && el.selectionEnd === el.value.length
              ? ''
              : el.value.slice(0, -1);
          this.#fromSegments();
        } else if (e.key === 'Backspace') this.#focusSeg(type, -1);
        return;
      case '/':
      case '.':
      case '-':
      case ' ':
        e.preventDefault();
        if (el.value) {
          if (type !== 'year' && el.value.length === 1) el.value = pad(Number(el.value));
          this.#focusSeg(type, 1);
        }
        return;
      case 'Enter':
        return; // let Enter submit the form
      default:
        // Non-digit printable keys are ignored
        if (e.key.length === 1 && !/\d/.test(e.key) && !e.ctrlKey && !e.metaKey) e.preventDefault();
    }
  }

  #dayMax(): number {
    const { y, m } = this.#nums();
    return y && m ? daysInMonth(y, m) : 31;
  }

  /** Read the three segments into an ISO value (or '' when incomplete/invalid) and publish. */
  #fromSegments(): void {
    const { y, m, d } = this.#nums();
    const full = this.#segs.year.value.length === 4 && this.#segs.month.value && this.#segs.day.value;
    const next = full && isValidYMD(y, m, d) ? toISO({ y, m, d }) : '';
    const changed = next !== this.#iso;
    this.#iso = next;
    this.#dirty = this.#dirty || changed;
    this.#paint();
    this.#publish();
    if (changed) {
      this.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      this.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  #setISO(iso: string, emit: boolean): void {
    const v = parseISO(iso);
    const next = v ? toISO(v) : '';
    const changed = next !== this.#iso;
    this.#iso = next;
    if (this.#segs.day) {
      this.#segs.day.value = v ? pad(v.d) : '';
      this.#segs.month.value = v ? pad(v.m) : '';
      this.#segs.year.value = v ? pad(v.y, 4) : '';
    }
    if (emit) this.#dirty = true;
    if (this.ready) {
      this.#paint();
      this.#publish();
      this.#syncButtonLabel();
    }
    if (emit && changed) {
      this.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      this.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  #syncButtonLabel(): void {
    if (!this.#btn) return;
    const v = parseISO(this.#iso);
    const m = this.#msg;
    this.#btn.setAttribute(
      'aria-label',
      v ? `${m.changeDate}, ${fmt(v, this.#loc, { dateStyle: 'long' })}` : m.chooseDate,
    );
  }

  /** ARIA values on each spin button. */
  #paint(): void {
    const m = this.#msg;
    const loc = this.#loc;
    const { m: mo } = this.#nums();
    for (const t of this.#order) {
      const el = this.#segs[t];
      const lim = LIMITS[t];
      const max = t === 'day' ? this.#dayMax() : lim.max;
      el.setAttribute('aria-valuemin', String(lim.min));
      el.setAttribute('aria-valuemax', String(max));
      if (el.value) {
        el.setAttribute('aria-valuenow', String(Number(el.value)));
        el.setAttribute(
          'aria-valuetext',
          t === 'month' && mo >= 1 && mo <= 12
            ? fmt({ y: 2000, m: mo, d: 1 }, loc, { month: 'long' })
            : el.value,
        );
      } else {
        el.removeAttribute('aria-valuenow');
        el.setAttribute('aria-valuetext', m.empty);
      }
    }
  }

  #publish(): void {
    this.internals.setFormValue(this.#iso);
    this.refresh();
  }

  // ---- validity ------------------------------------------------------------------------------
  protected check(): CheckResult {
    const m = this.#msg;
    const loc = this.#loc;
    const vals = this.#order.map((t) => this.#segs[t].value);
    const filled = vals.filter(Boolean).length;
    if (filled === 0) return { flags: { valueMissing: this.required }, message: m.required };
    const { y, m: mo, d } = this.#nums();
    if (filled < 3 || this.#segs.year.value.length < 4)
      return { flags: { badInput: true }, message: m.incomplete };
    if (!isValidYMD(y, mo, d)) return { flags: { badInput: true }, message: m.nonexistent };
    const v: YMD = { y, m: mo, d };
    const min = parseISO(this.min);
    const max = parseISO(this.max);
    if (min && compare(v, min) < 0)
      return {
        flags: { rangeUnderflow: true },
        message: m.before.replace('{date}', fmt(min, loc, { dateStyle: 'long' })),
      };
    if (max && compare(v, max) > 0)
      return {
        flags: { rangeOverflow: true },
        message: m.after.replace('{date}', fmt(max, loc, { dateStyle: 'long' })),
      };
    return { flags: {}, message: '' };
  }

  /** `aria-describedby` goes on the group (read once on entry); `aria-invalid` on each spin button. */
  override refresh(): void {
    super.refresh();
    if (!this.ready || !this.#group) return;
    const anchor = this.anchor;
    const describedBy = anchor.getAttribute('aria-describedby');
    const invalid = anchor.getAttribute('aria-invalid') ?? 'false';
    if (describedBy) this.#group.setAttribute('aria-describedby', describedBy);
    else this.#group.removeAttribute('aria-describedby');
    for (const t of this.#order) {
      this.#segs[t].removeAttribute('aria-describedby');
      this.#segs[t].setAttribute('aria-invalid', invalid);
    }
  }

  // ---- value API -----------------------------------------------------------------------------
  /** ISO date `YYYY-MM-DD`, or '' when empty or incomplete. */
  get value(): string {
    return this.#iso;
  }
  set value(v: string) {
    this.#dirty = true;
    if (!this.ready) this.#pending = v;
    else this.#setISO(v, false);
  }
  protected resetValue(): void {
    this.#dirty = false;
    this.#setISO(this.getAttribute('value') ?? '', false);
  }
  protected restoreValue(value: string): void {
    this.#setISO(value, false);
  }
  protected setDisabled(disabled: boolean): void {
    if (!this.ready) return;
    for (const t of this.#order) this.#segs[t].disabled = disabled || this.disabled;
    if (this.#btn) this.#btn.disabled = disabled || this.disabled;
  }

  // ---- calendar popup ------------------------------------------------------------------------
  #openCalendar(): void {
    if (this.disabled || !this.#btn) return;
    this.#cal.value = this.#iso;
    this.#cal.min = this.min;
    this.#cal.max = this.max;
    this.#cal.open(this.#iso || undefined);
    showPopup(this.#pop);
    positionPopup(this.$('.control'), this.#pop, { gap: 4 });
    this.#btn.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', this.#onOutside, true);
    this.#cal.focusDay();
  }

  #closeCalendar(returnFocus: boolean): void {
    if (!this.ready || !this.#pop.matches(':popover-open')) return;
    hidePopup(this.#pop);
    this.#btn?.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', this.#onOutside, true);
    if (returnFocus) this.#btn?.focus();
  }

  /** Keep Tab inside the popup while it is open. */
  #trapTab(e: KeyboardEvent): void {
    const list = tabbables(this.#pop);
    const first = list[0];
    const last = list[list.length - 1];
    const active = this.#cal.shadowRoot?.activeElement;
    if (e.shiftKey && active === first) e.preventDefault(), last?.focus();
    else if (!e.shiftKey && active === last) e.preventDefault(), first?.focus();
  }

  protected override disconnected(): void {
    document.removeEventListener('pointerdown', this.#onOutside, true);
  }
}

defineProps(MsiDateField, {
  label: 'string',
  hint: 'string',
  error: 'string',
  name: 'string',
  required: 'bool',
  disabled: 'bool',
  locale: 'string',
  min: 'string',
  max: 'string',
});
observe(MsiDateField, 'value', 'no-calendar');
define('msi-date-field', MsiDateField);
