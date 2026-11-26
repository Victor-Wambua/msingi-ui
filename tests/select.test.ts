import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../src/components/select';
import type { MsiSelect } from '../src/components/select';
import { axeRun, deepActive, formatViolations, mount, until } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

const fixture = (attrs = '') => `<form><msi-select label="County" name="county" ${attrs}>
  <option value="nbi">Nairobi</option><option value="msa">Mombasa</option><option value="ksm">Kisumu</option>
  <option value="nku" disabled>Nakuru</option><option value="eld">Eldoret</option>
</msi-select></form>`;

const setup = (attrs = '') => {
  const form = mount(fixture(attrs)).firstElementChild as HTMLFormElement;
  const el = form.firstElementChild as MsiSelect;
  const combo = el.shadowRoot!.querySelector('[role=combobox]') as HTMLElement;
  const popup = el.shadowRoot!.querySelector('.popup') as HTMLElement;
  const opts = () => [...el.shadowRoot!.querySelectorAll<HTMLElement>('[role=option]')];
  const activeText = () =>
    el.shadowRoot!.getElementById(combo.getAttribute('aria-activedescendant') ?? '')?.textContent;
  return { form, el, combo, popup, opts, activeText };
};

describe('msi-select semantics', () => {
  it('exposes a labelled combobox with a listbox of options', () => {
    const { el, combo, opts } = setup();
    expect(combo.getAttribute('role')).toBe('combobox');
    expect(combo.getAttribute('aria-haspopup')).toBe('listbox');
    expect(combo.getAttribute('aria-expanded')).toBe('false');
    expect(el.shadowRoot!.getElementById(combo.getAttribute('aria-labelledby')!)!.textContent).toContain(
      'County',
    );
    expect(opts().map((o) => o.textContent)).toEqual(['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret']);
    expect(opts()[3]!.getAttribute('aria-disabled')).toBe('true');
  });

  it('reads options from the property and updates when it changes', () => {
    const { el, opts } = setup();
    el.options = [
      { value: 'a', label: 'Alpha' },
      { value: 'b', label: 'Beta', group: 'G' },
    ];
    expect(opts().map((o) => o.textContent)).toEqual(['Alpha', 'Beta']);
    expect(el.shadowRoot!.querySelector('[role=group]')).not.toBeNull();
  });

  it('reflects the initially selected <option selected> and the value attribute', () => {
    const form = mount(
      '<form><msi-select label="L" name="n" value="msa"><option value="nbi">Nairobi</option><option value="msa">Mombasa</option></msi-select></form>',
    ).firstElementChild as HTMLFormElement;
    const el = form.firstElementChild as MsiSelect;
    expect(el.value).toBe('msa');
    expect(new FormData(form).get('n')).toBe('msa');
    expect(el.shadowRoot!.querySelector('.value')!.textContent).toBe('Mombasa');
  });
});

describe('msi-select keyboard (APG select-only combobox)', () => {
  it('ArrowDown opens and highlights the first option; Enter selects', async () => {
    const { el, combo, popup, activeText, form } = setup();
    combo.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(popup.matches(':popover-open')).toBe(true);
    expect(combo.getAttribute('aria-expanded')).toBe('true');
    expect(activeText()).toBe('Nairobi');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(popup.matches(':popover-open')).toBe(false);
    expect(el.value).toBe('msa');
    expect(new FormData(form).get('county')).toBe('msa');
    expect(deepActive()).toBe(combo);
  });

  it('skips disabled options when moving', async () => {
    const { combo, activeText } = setup();
    combo.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(activeText()).toBe('Eldoret');
  });

  it('Home/End jump, PageDown clamps to the last enabled option', async () => {
    const { combo, activeText } = setup();
    combo.focus();
    await userEvent.keyboard('{ArrowDown}{End}');
    expect(activeText()).toBe('Eldoret');
    await userEvent.keyboard('{Home}');
    expect(activeText()).toBe('Nairobi');
    await userEvent.keyboard('{PageDown}');
    expect(activeText()).toBe('Eldoret');
  });

  it('Escape closes without changing the value', async () => {
    const { el, combo, popup } = setup('value="nbi"');
    combo.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Escape}');
    expect(popup.matches(':popover-open')).toBe(false);
    expect(el.value).toBe('nbi');
  });

  it('Alt+ArrowDown opens without moving; Alt+ArrowUp selects and closes', async () => {
    const { el, combo, popup } = setup('value="msa"');
    combo.focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(popup.matches(':popover-open')).toBe(true);
    await userEvent.keyboard('{ArrowDown}{Alt>}{ArrowUp}{/Alt}');
    expect(popup.matches(':popover-open')).toBe(false);
    expect(el.value).toBe('ksm');
  });

  it('typeahead moves to the matching option', async () => {
    const { combo, activeText } = setup();
    combo.focus();
    await userEvent.keyboard('m');
    expect(activeText()).toBe('Mombasa');
    await new Promise((r) => setTimeout(r, 800));
    await userEvent.keyboard('e');
    expect(activeText()).toBe('Eldoret');
  });

  it('Tab accepts the highlighted option and moves on', async () => {
    const { el, combo } = setup();
    combo.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await userEvent.tab();
    expect(el.value).toBe('msa');
  });

  it('click opens, option click selects, change event fires once', async () => {
    const { el, combo, opts, popup } = setup();
    let changes = 0;
    el.addEventListener('change', () => changes++);
    await userEvent.click(combo);
    expect(popup.matches(':popover-open')).toBe(true);
    await userEvent.click(opts()[2]!);
    expect(el.value).toBe('ksm');
    expect(changes).toBe(1);
    expect(deepActive()).toBe(combo);
  });

  it('clicking a disabled option does nothing', async () => {
    const { el, combo, opts } = setup();
    await userEvent.click(combo);
    opts()[3]!.click();
    expect(el.value).toBe('');
  });
});

describe('msi-select forms', () => {
  it('required: invalid until chosen, shows the message on blur', async () => {
    const { form, el, combo } = setup('required');
    expect(form.checkValidity()).toBe(false);
    expect(el.validity.valueMissing).toBe(true);
    combo.focus();
    combo.blur();
    expect(el.shadowRoot!.querySelector('.error')!.textContent).toContain('Choose an option');
    el.value = 'msa';
    expect(form.checkValidity()).toBe(true);
  });

  it('a blocked submit focuses the combobox', () => {
    const { form, combo } = setup('required');
    expect(form.reportValidity()).toBe(false);
    expect(deepActive()).toBe(combo);
    expect(combo.getAttribute('aria-invalid')).toBe('true');
  });

  it('resets with the form', () => {
    const { form, el } = setup('value="nbi"');
    el.value = 'msa';
    form.reset();
    expect(el.value).toBe('nbi');
  });

  it('disabled select is not focusable, openable or submitted', async () => {
    const { form, combo, popup } = setup('disabled value="nbi"');
    expect(combo.tabIndex).toBe(-1);
    combo.click();
    expect(popup.matches(':popover-open')).toBe(false);
    expect(new FormData(form).has('county')).toBe(false);
  });
});

describe('msi-select axe', () => {
  it('has no violations closed, open, with value, required-invalid and disabled', async () => {
    const host = mount(
      fixture() +
        fixture('required value="nbi" hint="Pick your county"') +
        fixture('disabled') +
        fixture('error="Choose another"'),
    );
    let v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
    const first = host.querySelector('msi-select') as MsiSelect;
    first.shadowRoot!.querySelector<HTMLElement>('[role=combobox]')!.focus();
    await userEvent.keyboard('{ArrowDown}');
    await until(() => first.isOpen);
    v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
  });
});
