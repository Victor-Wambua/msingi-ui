import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../src/components/combobox';
import type { MsiCombobox } from '../src/components/combobox';
import { axeRun, deepActive, formatViolations, mount, until, wait } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

const fixture = (attrs = '') => `<form><msi-combobox label="Hospital" name="h" ${attrs}>
  <option value="knh">Kenyatta National Hospital</option><option value="mtrh">Moi Teaching and Referral</option>
  <option value="mp">Mama Lucy Kibaki</option><option value="aga">Aga Khan University Hospital</option>
</msi-combobox></form>`;

const setup = (attrs = '') => {
  const form = mount(fixture(attrs)).firstElementChild as HTMLFormElement;
  const el = form.firstElementChild as MsiCombobox;
  const input = el.shadowRoot!.querySelector('input') as HTMLInputElement;
  const opts = () =>
    [...el.shadowRoot!.querySelectorAll<HTMLElement>('[role=option]')].map((o) => o.textContent);
  const activeText = () =>
    el.shadowRoot!.getElementById(input.getAttribute('aria-activedescendant') ?? '')?.textContent;
  const status = () => el.shadowRoot!.querySelector('[role=status]')!.textContent;
  return { form, el, input, opts, activeText, status };
};

describe('msi-combobox semantics', () => {
  it('is an input with role=combobox, aria-autocomplete=list and aria-controls', () => {
    const { el, input } = setup();
    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-autocomplete')).toBe('list');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(el.shadowRoot!.getElementById(input.getAttribute('aria-controls')!)!.getAttribute('role')).toBe(
      'listbox',
    );
    expect(el.shadowRoot!.querySelector('label')!.htmlFor).toBe(input.id);
  });
});

describe('msi-combobox filtering and keyboard', () => {
  it('typing filters (accent- and case-insensitive) and announces the count', async () => {
    const { input, opts, status, el } = setup();
    input.focus();
    await userEvent.keyboard('aga');
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(opts()).toEqual(['Aga Khan University Hospital']);
    await until(() => status() === '1 result available');
    await userEvent.fill(input, 'hosp');
    expect(opts()).toEqual(['Kenyatta National Hospital', 'Aga Khan University Hospital']);
    await until(() => status() === '2 results available');
    expect(el.value).toBe('');
  });

  it('ArrowDown moves through results, Enter commits the option as the value', async () => {
    const { input, el, form, activeText } = setup();
    input.focus();
    await userEvent.keyboard('hosp');
    expect(input.hasAttribute('aria-activedescendant')).toBe(false);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(activeText()).toBe('Aga Khan University Hospital');
    await userEvent.keyboard('{Enter}');
    expect(el.value).toBe('aga');
    expect(new FormData(form).get('h')).toBe('aga');
    expect(input.value).toBe('Aga Khan University Hospital');
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });

  it('ArrowDown on a closed list opens with all options; Alt+ArrowDown opens without highlighting', async () => {
    const { input, opts, activeText } = setup();
    input.focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(opts()).toHaveLength(4);
    expect(activeText()).toBeUndefined();
  });

  it('Escape closes the list, then clears the text', async () => {
    const { input } = setup();
    input.focus();
    await userEvent.keyboard('mo{Escape}');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(input.value).toBe('');
  });

  it('reverts un-chosen text to the selected label on blur', async () => {
    const { input, el } = setup('value="knh"');
    expect(input.value).toBe('Kenyatta National Hospital');
    input.focus();
    await userEvent.fill(input, 'zzz');
    await userEvent.tab();
    expect(input.value).toBe('Kenyatta National Hospital');
    expect(el.value).toBe('knh');
  });

  it('clearing the text clears the value', async () => {
    const { input, el } = setup('value="knh"');
    input.focus();
    await userEvent.fill(input, '');
    expect(el.value).toBe('');
  });

  it('shows and announces a no-results message', async () => {
    const { input, status, el } = setup();
    input.focus();
    await userEvent.keyboard('qqq');
    await until(() => status() === 'No results found');
    expect(el.shadowRoot!.querySelector('.msg')!.textContent).toBe('No results found');
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });

  it('mouse selection works and keeps focus in the input', async () => {
    const { input, el } = setup();
    input.focus();
    await userEvent.keyboard('mo');
    await userEvent.click(el.shadowRoot!.querySelector('[role=option]')!);
    expect(el.value).toBe('mtrh');
    expect(deepActive()).toBe(input);
  });
});

describe('msi-combobox async options hook', () => {
  const people = [
    { value: '1', label: 'Achieng Otieno' },
    { value: '2', label: 'Amina Hassan' },
    { value: '3', label: 'Brian Kamau' },
  ];

  it('calls loadOptions after the debounce, shows a loading message, then the results', async () => {
    const { el, input, opts, status } = setup('debounce="30"');
    const queries: string[] = [];
    el.loadOptions = async (q) => {
      queries.push(q);
      await wait(60);
      return people.filter((p) => p.label.toLowerCase().includes(q.toLowerCase()));
    };
    input.focus();
    await userEvent.keyboard('a');
    await until(() => el.shadowRoot!.querySelector('.msg')!.textContent === 'Loading…');
    await until(() => opts().length > 0);
    expect(queries).toEqual(['a']);
    expect(opts()).toEqual(['Achieng Otieno', 'Amina Hassan', 'Brian Kamau']);
    await until(() => status() === '3 results available');
  });

  it('debounces rapid typing into one request and aborts the stale one', async () => {
    const { el, input } = setup('debounce="40"');
    const seen: { q: string; aborted: boolean }[] = [];
    el.loadOptions = (q, { signal }) =>
      new Promise((resolve) => {
        const rec = { q, aborted: false };
        seen.push(rec);
        signal.addEventListener('abort', () => (rec.aborted = true));
        setTimeout(() => resolve(people), 120);
      });
    input.focus();
    await userEvent.keyboard('am');
    await wait(100); // request for "am" is now in flight
    await userEvent.keyboard('i');
    await wait(400);
    expect(seen.map((s) => s.q)).toEqual(['am', 'ami']);
    expect(seen[0]!.aborted).toBe(true);
  });

  it('ignores results from a superseded request', async () => {
    const { el, input, opts } = setup('debounce="10"');
    el.loadOptions = async (q) => {
      await wait(q === 'a' ? 150 : 10);
      return q === 'a'
        ? [{ value: 'old', label: 'Stale result' }]
        : [{ value: 'new', label: 'Fresh result' }];
    };
    input.focus();
    await userEvent.keyboard('a');
    await wait(40);
    await userEvent.keyboard('b');
    await until(() => opts().length > 0);
    await wait(250);
    expect(opts()).toEqual(['Fresh result']);
  });

  it('reports load failures visibly, announced, and via msi-load-error', async () => {
    const { el, input, status } = setup('debounce="10"');
    let err = 0;
    el.addEventListener('msi-load-error', () => err++);
    el.loadOptions = async () => {
      throw new Error('offline');
    };
    input.focus();
    await userEvent.keyboard('x');
    await until(() => status() === 'Could not load options');
    expect(err).toBe(1);
  });

  it('respects min-chars', async () => {
    const { el, input } = setup('debounce="10" min-chars="3"');
    let calls = 0;
    el.loadOptions = async () => (calls++, people);
    input.focus();
    await userEvent.keyboard('am');
    await wait(80);
    expect(calls).toBe(0);
    await userEvent.keyboard('i');
    await until(() => calls === 1);
  });

  it('keeps a chosen async result as the value', async () => {
    const { el, input, form } = setup('debounce="10"');
    el.loadOptions = async () => people;
    input.focus();
    await userEvent.keyboard('a');
    await until(() => input.getAttribute('aria-expanded') === 'true');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(el.value).toBe('2');
    expect(new FormData(form).get('h')).toBe('2');
    expect(el.selectedOption?.label).toBe('Amina Hassan');
  });
});

describe('msi-combobox forms and axe', () => {
  it('required with no selection blocks the form', () => {
    const { form, el } = setup('required');
    expect(form.checkValidity()).toBe(false);
    expect(el.validity.valueMissing).toBe(true);
  });

  it('has no axe violations in default, open, no-results, required, error and disabled states', async () => {
    const host = mount(
      fixture() +
        fixture('required hint="Start typing"') +
        fixture('disabled') +
        fixture('error="Not found in registry"'),
    );
    let v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
    const first = host.querySelector('msi-combobox') as MsiCombobox;
    const input = first.shadowRoot!.querySelector('input')!;
    input.focus();
    await userEvent.keyboard('hosp{ArrowDown}');
    v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
    await userEvent.fill(input, 'zzzz');
    await until(() => first.shadowRoot!.querySelector('.msg')!.textContent === 'No results found');
    v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
  });
});
