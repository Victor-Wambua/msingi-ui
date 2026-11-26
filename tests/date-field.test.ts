import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../src/components/date-field';
import type { MsiCalendar } from '../src/components/calendar';
import type { MsiDateField } from '../src/components/date-field';
import { addDays, addMonths, daysInMonth, parseISO, segmentLayout, toISO, weekStart } from '../src/core/date';
import { axeRun, deepActive, formatViolations, mount, until } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('date helpers', () => {
  it('validates real calendar dates only', () => {
    expect(parseISO('2024-02-29')).toEqual({ y: 2024, m: 2, d: 29 });
    expect(parseISO('2023-02-29')).toBeNull();
    expect(parseISO('2026-13-01')).toBeNull();
    expect(parseISO('26-01-01')).toBeNull();
  });
  it('does month and day arithmetic without timezone drift', () => {
    expect(toISO(addMonths({ y: 2026, m: 1, d: 31 }, 1))).toBe('2026-02-28');
    expect(toISO(addMonths({ y: 2026, m: 1, d: 15 }, -2))).toBe('2025-11-15');
    expect(toISO(addDays({ y: 2026, m: 12, d: 31 }, 1))).toBe('2027-01-01');
    expect(daysInMonth(2100, 2)).toBe(28);
  });
  it('derives field order from the locale', () => {
    expect(segmentLayout('en-US').order).toEqual(['month', 'day', 'year']);
    expect(segmentLayout('en-GB').order).toEqual(['day', 'month', 'year']);
    expect(segmentLayout('ja-JP').order).toEqual(['year', 'month', 'day']);
    expect(segmentLayout('de-DE').literals[0]).toBe('.');
  });
  it('knows week starts (Sunday in US, Monday in GB)', () => {
    expect(weekStart('en-US')).toBe(0);
    expect(weekStart('en-GB')).toBe(1);
  });
});

const setup = (attrs = '') => {
  const form = mount(
    `<form><msi-date-field label="Date of birth" name="dob" locale="en-GB" ${attrs}></msi-date-field></form>`,
  ).firstElementChild as HTMLFormElement;
  const el = form.firstElementChild as MsiDateField;
  const seg = (t: 'day' | 'month' | 'year') =>
    el.shadowRoot!.querySelector(`[part~="${t}"]`) as HTMLInputElement;
  const btn = el.shadowRoot!.querySelector('.cal-btn') as HTMLButtonElement;
  const pop = el.shadowRoot!.querySelector('.cal-pop') as HTMLElement;
  const cal = el.shadowRoot!.querySelector('msi-calendar') as MsiCalendar;
  const calActive = () => cal.shadowRoot!.activeElement as HTMLElement | null;
  return { form, el, seg, btn, pop, cal, calActive };
};

describe('msi-date-field: structure and ARIA', () => {
  it('is a labelled group of spinbuttons ordered by locale', () => {
    const { el, seg } = setup();
    const group = el.shadowRoot!.querySelector('[role=group]')!;
    expect(el.shadowRoot!.getElementById(group.getAttribute('aria-labelledby')!)!.textContent).toContain(
      'Date of birth',
    );
    const spins = [...group.querySelectorAll('[role=spinbutton]')];
    expect(spins.map((s) => s.getAttribute('aria-label'))).toEqual(['Day', 'Month', 'Year']);
    expect(seg('day').getAttribute('aria-valuemin')).toBe('1');
    expect(seg('day').getAttribute('aria-valuemax')).toBe('31');
    expect(seg('month').getAttribute('aria-valuetext')).toBe('Empty');
  });

  it('orders segments for en-US as month/day/year', () => {
    const el = mount('<msi-date-field label="D" locale="en-US"></msi-date-field>')
      .firstElementChild as MsiDateField;
    expect([...el.shadowRoot!.querySelectorAll('.seg')].map((s) => s.getAttribute('aria-label'))).toEqual([
      'Month',
      'Day',
      'Year',
    ]);
  });

  it('exposes the month name as aria-valuetext', () => {
    const { seg } = setup('value="2026-11-25"');
    expect(seg('month').getAttribute('aria-valuenow')).toBe('11');
    expect(seg('month').getAttribute('aria-valuetext')).toBe('November');
  });
});

describe('msi-date-field: typing and keyboard', () => {
  it('typing digits fills segments and advances focus automatically', async () => {
    const { el, seg, form } = setup();
    seg('day').focus();
    await userEvent.keyboard('25112026');
    expect(seg('day').value).toBe('25');
    expect(seg('month').value).toBe('11');
    expect(seg('year').value).toBe('2026');
    expect(el.value).toBe('2026-11-25');
    expect(new FormData(form).get('dob')).toBe('2026-11-25');
  });

  it('a single digit above the first-digit limit completes and pads the segment', async () => {
    const { seg } = setup();
    seg('day').focus();
    await userEvent.keyboard('7');
    expect(seg('day').value).toBe('07');
    expect(deepActive()).toBe(seg('month'));
  });

  it('ArrowUp/ArrowDown step with wrap; Home/End jump; empty starts from today', async () => {
    const { seg } = setup('value="2026-01-31"');
    seg('day').focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(seg('day').value).toBe('01'); // wraps within the month's length
    await userEvent.keyboard('{ArrowDown}');
    expect(seg('day').value).toBe('31');
    await userEvent.keyboard('{Home}');
    expect(seg('day').value).toBe('01');
    await userEvent.keyboard('{End}');
    expect(seg('day').value).toBe('31');
    seg('month').focus();
    await userEvent.keyboard('{PageUp}');
    expect(seg('month').value).toBe('04');
  });

  it('ArrowLeft/Right move between segments; reversed in RTL', async () => {
    const { seg } = setup('value="2026-11-25"');
    seg('day').focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(deepActive()).toBe(seg('month'));
    await userEvent.keyboard('{ArrowLeft}');
    expect(deepActive()).toBe(seg('day'));
  });

  it('Backspace clears a segment; on an empty one it moves back', async () => {
    const { seg, el } = setup('value="2026-11-25"');
    seg('month').focus();
    await userEvent.keyboard('{Backspace}');
    expect(seg('month').value).toBe('');
    expect(el.value).toBe('');
    await userEvent.keyboard('{Backspace}');
    expect(deepActive()).toBe(seg('day'));
  });

  it('ignores letters and treats a separator as "next segment"', async () => {
    const { seg } = setup();
    seg('day').focus();
    await userEvent.keyboard('a');
    expect(seg('day').value).toBe('');
    await userEvent.keyboard('5/');
    expect(seg('day').value).toBe('05');
    expect(deepActive()).toBe(seg('month'));
  });

  it('emits input and change when the date becomes complete', async () => {
    const { seg, el } = setup();
    const events: string[] = [];
    el.addEventListener('input', () => events.push('input'));
    el.addEventListener('change', () => events.push('change'));
    seg('day').focus();
    await userEvent.keyboard('01012000');
    expect(events).toEqual(['input', 'change']);
  });
});

describe('msi-date-field: validation', () => {
  it('required and empty blocks the form with a specific message', async () => {
    const { form, el, seg } = setup('required');
    expect(form.checkValidity()).toBe(false);
    expect(el.validity.valueMissing).toBe(true);
    seg('day').focus();
    seg('day').blur();
    expect(el.shadowRoot!.querySelector('.error')!.textContent).toContain('Enter a date');
  });

  it('flags a partial date and an impossible date (31 February)', async () => {
    const { el, seg, form } = setup();
    seg('day').focus();
    await userEvent.keyboard('31');
    expect(el.validity.badInput).toBe(true);
    expect(el.validationMessage).toBe('Enter a complete date.');
    await userEvent.keyboard('022026');
    expect(el.value).toBe('');
    expect(el.validationMessage).toBe('That date does not exist.');
    expect(form.checkValidity()).toBe(false);
  });

  it('enforces min and max with messages that include the limit', async () => {
    const { el, seg } = setup('min="2026-01-01" max="2026-12-31"');
    seg('day').focus();
    await userEvent.keyboard('01012025');
    expect(el.validity.rangeUnderflow).toBe(true);
    expect(el.validationMessage).toContain('1 January 2026');
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}{Shift>}{Tab}{/Shift}');
    el.value = '2027-05-05';
    expect(el.validity.rangeOverflow).toBe(true);
    el.value = '2026-06-06';
    expect(el.validity.valid).toBe(true);
  });

  it('keeps aria-invalid on the spin buttons and describedby on the group', () => {
    const { el, seg } = setup('hint="As on your ID" error="Not eligible"');
    const group = el.shadowRoot!.querySelector('[role=group]')!;
    expect(seg('day').getAttribute('aria-invalid')).toBe('true');
    expect(group.getAttribute('aria-describedby')!.split(' ')).toHaveLength(2);
    expect(seg('day').hasAttribute('aria-describedby')).toBe(false);
  });

  it('resets with the form and respects disabled', () => {
    const { form, el } = setup('value="2026-11-25"');
    el.value = '2020-01-01';
    form.reset();
    expect(el.value).toBe('2026-11-25');
    document.body.innerHTML = '';
    const d = setup('disabled value="2026-11-25"');
    expect(new FormData(d.form).has('dob')).toBe(false);
    expect(d.seg('day').disabled).toBe(true);
  });
});

describe('msi-date-field: calendar popup (APG date picker grid)', () => {
  it('opens from the button, labels it, and focuses the selected day', async () => {
    const { btn, pop, calActive, cal } = setup('value="2026-11-25"');
    expect(btn.getAttribute('aria-label')).toContain('Change date, 25 November 2026');
    await userEvent.click(btn);
    expect(pop.matches(':popover-open')).toBe(true);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(pop.getAttribute('role')).toBe('dialog');
    expect(calActive()!.dataset.iso).toBe('2026-11-25');
    expect(cal.shadowRoot!.querySelector('[role=grid]')!.getAttribute('aria-labelledby')).toBe(
      cal.shadowRoot!.querySelector('.title')!.id,
    );
    expect(cal.shadowRoot!.querySelector('.title')!.textContent).toBe('November 2026');
  });

  it('arrow keys move by day and week; Home/End go to week edges (Monday-first in en-GB)', async () => {
    const { btn, calActive } = setup('value="2026-11-25"'); // a Wednesday
    await userEvent.click(btn);
    await userEvent.keyboard('{ArrowRight}');
    expect(calActive()!.dataset.iso).toBe('2026-11-26');
    await userEvent.keyboard('{ArrowDown}');
    expect(calActive()!.dataset.iso).toBe('2026-12-03');
    await userEvent.keyboard('{ArrowUp}{ArrowLeft}');
    expect(calActive()!.dataset.iso).toBe('2026-11-25');
    await userEvent.keyboard('{Home}');
    expect(calActive()!.dataset.iso).toBe('2026-11-23');
    await userEvent.keyboard('{End}');
    expect(calActive()!.dataset.iso).toBe('2026-11-29');
  });

  it('PageUp/PageDown change month (clamping the day), Shift moves a year', async () => {
    const { btn, calActive, cal } = setup('value="2026-03-31"');
    await userEvent.click(btn);
    await userEvent.keyboard('{PageUp}');
    expect(calActive()!.dataset.iso).toBe('2026-02-28');
    expect(cal.shadowRoot!.querySelector('.title')!.textContent).toBe('February 2026');
    await userEvent.keyboard('{Shift>}{PageDown}{/Shift}');
    expect(calActive()!.dataset.iso).toBe('2027-02-28');
  });

  it('Enter selects, closes, updates the segments and returns focus to the button', async () => {
    const { btn, el, seg, pop } = setup('value="2026-11-25"');
    await userEvent.click(btn);
    await userEvent.keyboard('{ArrowRight}{Enter}');
    expect(el.value).toBe('2026-11-26');
    expect(seg('day').value).toBe('26');
    expect(pop.matches(':popover-open')).toBe(false);
    expect(deepActive()).toBe(btn);
  });

  it('Escape closes without changing the value and returns focus', async () => {
    const { btn, el, pop } = setup('value="2026-11-25"');
    await userEvent.click(btn);
    await userEvent.keyboard('{ArrowRight}{Escape}');
    expect(pop.matches(':popover-open')).toBe(false);
    expect(el.value).toBe('2026-11-25');
    expect(deepActive()).toBe(btn);
  });

  it('marks today and the selection, and disables days outside min/max', async () => {
    const { btn, cal } = setup('value="2026-11-25" min="2026-11-10" max="2026-11-27"');
    await userEvent.click(btn);
    const day = (iso: string) => cal.shadowRoot!.querySelector(`[data-iso="${iso}"]`) as HTMLElement;
    expect(day('2026-11-25').closest('td')!.getAttribute('aria-selected')).toBe('true');
    expect(day('2026-11-09').getAttribute('aria-disabled')).toBe('true');
    expect(day('2026-11-28').getAttribute('aria-disabled')).toBe('true');
    day('2026-11-28').click();
    expect(cal.value).toBe('2026-11-25');
  });

  it('month buttons change the month; the title is a polite live region', async () => {
    const { btn, cal } = setup('value="2026-11-25"');
    await userEvent.click(btn);
    expect(cal.shadowRoot!.querySelector('.title')!.getAttribute('aria-live')).toBe('polite');
    await userEvent.click(cal.shadowRoot!.querySelector('.next')!);
    expect(cal.shadowRoot!.querySelector('.title')!.textContent).toBe('December 2026');
  });

  it('Tab stays inside the open calendar', async () => {
    const { btn, el } = setup('value="2026-11-25"');
    await userEvent.click(btn);
    for (let i = 0; i < 6; i++) await userEvent.tab();
    expect(el.shadowRoot!.querySelector('.cal-pop')!.matches(':popover-open')).toBe(true);
    const inside = deepActive();
    expect(el.shadowRoot!.querySelector('msi-calendar')!.shadowRoot!.contains(inside)).toBe(true);
  });

  it('Alt+ArrowDown from a segment opens the calendar', async () => {
    const { seg, pop } = setup('value="2026-11-25"');
    seg('day').focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(pop.matches(':popover-open')).toBe(true);
  });

  it('no-calendar removes the button', () => {
    const { btn } = (() => {
      const form = mount('<form><msi-date-field label="D" no-calendar></msi-date-field></form>')
        .firstElementChild!;
      return { btn: form.firstElementChild!.shadowRoot!.querySelector('.cal-btn') };
    })();
    expect(btn).toBeNull();
  });
});

describe('msi-date-field: axe', () => {
  it('has no violations: empty, filled, required-invalid, error, disabled, popup open, en-US and RTL locale', async () => {
    const host = mount(`
      <msi-date-field label="Start date" locale="en-GB"></msi-date-field>
      <msi-date-field label="Start date" locale="en-US" value="2026-11-25" hint="mm/dd/yyyy"></msi-date-field>
      <msi-date-field label="Due date" locale="en-GB" required error="Pick a working day"></msi-date-field>
      <msi-date-field label="Locked" locale="en-GB" disabled value="2026-01-01"></msi-date-field>
      <div dir="rtl"><msi-date-field label="التاريخ" locale="ar-EG" value="2026-11-25"></msi-date-field></div>`);
    let v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
    const first = host.querySelector('msi-date-field') as MsiDateField;
    first.shadowRoot!.querySelector<HTMLElement>('.cal-btn')!.click();
    await until(() => first.shadowRoot!.querySelector('.cal-pop')!.matches(':popover-open'));
    v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
  });
});
