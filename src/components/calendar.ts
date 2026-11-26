import {
  addDays,
  addMonths,
  clamp,
  compare,
  daysInMonth,
  fmt,
  parseISO,
  sameDay,
  today,
  toISO,
  weekday,
  weekStart,
  type YMD,
} from '../core/date';
import { define, defineProps, isRtl, MsiElement, observe, uid } from '../core/element';
import { type DateMessages, defaultMessages } from '../core/messages';
import css from '../styles/calendar.css?inline';

const CHEV = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="flip"><path d="${d}"/></svg>`;

/**
 * `<msi-calendar>`: an accessible month grid (WAI-ARIA Date Picker Dialog grid). Focus stays on one
 * day button (roving tabindex); arrows move by day/week, Home/End by week edge, PageUp/PageDown by
 * month (Shift: year). Used inside `<msi-date-field>`, but works standalone.
 */
export class MsiCalendar extends MsiElement {
  static override styles = css;

  declare value: string;
  declare min: string;
  declare max: string;
  declare locale: string;

  messages: DateMessages | null = null;
  #view: YMD = today(); // month being shown
  #focus: YMD = today();
  #titleId = uid('msi-cal');

  protected render(): void {
    this.root.innerHTML = `<div class="head" part="header"><button class="nav prev" part="prev" type="button">${CHEV('M15 6l-6 6 6 6')}</button><h2 class="title" id="${this.#titleId}" aria-live="polite" part="title"></h2><button class="nav next" part="next" type="button">${CHEV('M9 6l6 6-6 6')}</button></div><table role="grid" part="grid" aria-labelledby="${this.#titleId}"><thead></thead><tbody></tbody></table>`;
    this.$('.prev').addEventListener('click', () => this.#shift(-1));
    this.$('.next').addEventListener('click', () => this.#shift(1));
    const body = this.$('tbody');
    body.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('.day');
      if (b && b.getAttribute('aria-disabled') !== 'true') this.#select(parseISO(b.dataset.iso));
    });
    body.addEventListener('keydown', (e) => this.#onKey(e as KeyboardEvent));
    this.#sync(true);
  }

  protected override update(name: string): void {
    this.#sync(name === 'value' || name === 'locale');
  }

  get #loc(): string {
    return this.locale || document.documentElement.lang || navigator.language || 'en';
  }
  get #msg(): DateMessages {
    return this.messages ?? defaultMessages(this.#loc);
  }
  get #min(): YMD | null {
    return parseISO(this.min);
  }
  get #max(): YMD | null {
    return parseISO(this.max);
  }

  #sync(reset: boolean): void {
    const v = parseISO(this.value);
    if (reset) {
      this.#focus = clamp(v ?? today(), this.#min, this.#max);
      this.#view = { ...this.#focus, d: 1 };
    }
    this.#draw();
  }

  /** Show a month and place the roving focus on the given date (default: the selected date, else today). */
  open(date?: string): void {
    const d = parseISO(date) ?? parseISO(this.value) ?? today();
    this.#focus = clamp(d, this.#min, this.#max);
    this.#view = { ...this.#focus, d: 1 };
    this.#draw();
  }

  focusDay(): void {
    this.root.querySelector<HTMLElement>('.day[tabindex="0"]')?.focus();
  }

  #draw(): void {
    const loc = this.#loc;
    const msg = this.#msg;
    const first = weekStart(loc);
    const { y, m } = this.#view;
    const selected = parseISO(this.value);
    const t = today();
    const min = this.#min;
    const max = this.#max;

    this.$('.title').textContent = fmt(this.#view, loc, { month: 'long', year: 'numeric' });
    const prev = this.$('.prev');
    const next = this.$('.next');
    prev.setAttribute('aria-label', msg.previousMonth);
    next.setAttribute('aria-label', msg.nextMonth);
    prev.setAttribute('aria-disabled', String(Boolean(min && compare(addDays({ y, m, d: 1 }, -1), min) < 0)));
    next.setAttribute(
      'aria-disabled',
      String(Boolean(max && compare(addDays({ y, m, d: daysInMonth(y, m) }, 1), max) > 0)),
    );

    // Weekday headers: a full name in `abbr` for screen readers, short text for eyes
    const head = [0, 1, 2, 3, 4, 5, 6]
      .map((i) => {
        const wd = (first + i) % 7;
        const ref = { y: 2023, m: 1, d: 1 + wd }; // 1 Jan 2023 was a Sunday
        return `<th scope="col" abbr="${fmt(ref, loc, { weekday: 'long' })}">${fmt(ref, loc, { weekday: 'short' })}</th>`;
      })
      .join('');
    this.$('thead').innerHTML = `<tr>${head}</tr>`;

    const lead = (weekday({ y, m, d: 1 }) - first + 7) % 7;
    const total = daysInMonth(y, m);
    const rows: string[] = [];
    let cells: string[] = [];
    for (let i = 0; i < lead; i++) cells.push('<td></td>');
    for (let d = 1; d <= total; d++) {
      const day = { y, m, d };
      const disabled = Boolean((min && compare(day, min) < 0) || (max && compare(day, max) > 0));
      const isFocus = sameDay(day, this.#focus);
      const attrs = [
        `class="day"`,
        `type="button"`,
        `tabindex="${isFocus ? 0 : -1}"`,
        `data-iso="${toISO(day)}"`,
        `aria-label="${fmt(day, loc, { dateStyle: 'full' })}"`,
        disabled ? 'aria-disabled="true"' : '',
        sameDay(day, t) ? 'aria-current="date"' : '',
      ].join(' ');
      cells.push(
        `<td role="gridcell" aria-selected="${sameDay(day, selected)}"><button ${attrs}>${d}</button></td>`,
      );
      if (cells.length === 7) {
        rows.push(`<tr>${cells.join('')}</tr>`);
        cells = [];
      }
    }
    if (cells.length) {
      while (cells.length < 7) cells.push('<td></td>');
      rows.push(`<tr>${cells.join('')}</tr>`);
    }
    this.$('tbody').innerHTML = rows.join('');
  }

  #shift(months: number): void {
    const wasInside = Boolean(this.root.activeElement?.closest('tbody'));
    this.#focus = clamp(addMonths(this.#focus, months), this.#min, this.#max);
    this.#view = { ...this.#focus, d: 1 };
    this.#draw();
    if (wasInside) this.focusDay();
  }

  #select(v: YMD | null): void {
    if (!v) return;
    this.value = toISO(v);
    this.emit('msi-date-select', { value: this.value });
  }

  #move(next: YMD): void {
    const target = clamp(next, this.#min, this.#max);
    const sameMonth = target.y === this.#view.y && target.m === this.#view.m;
    this.#focus = target;
    if (sameMonth) {
      for (const b of this.root.querySelectorAll<HTMLElement>('.day'))
        b.tabIndex = b.dataset.iso === toISO(target) ? 0 : -1;
    } else {
      this.#view = { ...target, d: 1 };
      this.#draw();
    }
    this.focusDay();
  }

  #onKey(e: KeyboardEvent): void {
    const f = this.#focus;
    const rtl = isRtl(this);
    const first = weekStart(this.#loc);
    const step: Record<string, () => YMD> = {
      ArrowLeft: () => addDays(f, rtl ? 1 : -1),
      ArrowRight: () => addDays(f, rtl ? -1 : 1),
      ArrowUp: () => addDays(f, -7),
      ArrowDown: () => addDays(f, 7),
      Home: () => addDays(f, -((weekday(f) - first + 7) % 7)),
      End: () => addDays(f, 6 - ((weekday(f) - first + 7) % 7)),
      PageUp: () => addMonths(f, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(f, e.shiftKey ? 12 : 1),
    };
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const b = (e.target as Element).closest<HTMLElement>('.day');
      if (b && b.getAttribute('aria-disabled') !== 'true') this.#select(parseISO(b.dataset.iso));
      return;
    }
    const fn = step[e.key];
    if (!fn) return;
    e.preventDefault();
    this.#move(fn());
  }
}

defineProps(MsiCalendar, { value: 'string', min: 'string', max: 'string', locale: 'string' });
observe(MsiCalendar);
define('msi-calendar', MsiCalendar);
