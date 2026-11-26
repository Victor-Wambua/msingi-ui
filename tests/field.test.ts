import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../src/components/button';
import '../src/components/field';
import type { MsiField } from '../src/components/field';
import { axeRun, deepActive, formatViolations, mount } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

const inner = (el: MsiField) => el.shadowRoot!.querySelector('input,textarea') as HTMLInputElement;

describe('msi-field: labelling and ARIA wiring', () => {
  it('names the input from the label and links hint via aria-describedby', () => {
    const el = mount('<msi-field label="Email" hint="We never share it"></msi-field>')
      .firstElementChild as MsiField;
    const input = inner(el);
    const label = el.shadowRoot!.querySelector('label')!;
    expect(label.htmlFor).toBe(input.id);
    expect(label.textContent).toContain('Email');
    const hintId = el.shadowRoot!.querySelector('.hint')!.id;
    expect(input.getAttribute('aria-describedby')).toBe(hintId);
    expect(input.getAttribute('aria-invalid')).toBe('false');
  });

  it('adds the error to aria-describedby and marks the input invalid', () => {
    const el = mount('<msi-field label="Email" hint="Hint" error="Already registered"></msi-field>')
      .firstElementChild as MsiField;
    const input = inner(el);
    const ids = input.getAttribute('aria-describedby')!.split(' ');
    expect(ids).toHaveLength(2);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(el.shadowRoot!.querySelector('.error')!.textContent).toContain('Already registered');
    el.removeAttribute('error');
    expect(input.getAttribute('aria-describedby')).toBe(ids[0]);
    expect(input.getAttribute('aria-invalid')).toBe('false');
  });

  it('marks required fields natively and visually', () => {
    const el = mount('<msi-field label="Name" required></msi-field>').firstElementChild as MsiField;
    expect(inner(el).required).toBe(true);
    expect(el.shadowRoot!.querySelector('.req')!.hasAttribute('hidden')).toBe(false);
  });

  it('forwards native attributes (type, autocomplete, inputmode, maxlength)', () => {
    const el = mount(
      '<msi-field label="Tel" type="tel" autocomplete="tel" inputmode="tel" maxlength="12"></msi-field>',
    ).firstElementChild as MsiField;
    const i = inner(el);
    expect([i.type, i.autocomplete, i.inputMode, i.maxLength]).toEqual(['tel', 'tel', 'tel', 12]);
  });

  it('renders a textarea when multiline', () => {
    const el = mount('<msi-field label="Notes" multiline rows="4"></msi-field>')
      .firstElementChild as MsiField;
    expect(inner(el).tagName).toBe('TEXTAREA');
  });
});

describe('msi-field: form participation', () => {
  it('submits its value with FormData under its name', () => {
    const form = mount('<form><msi-field label="Email" name="email" value="a@b.co"></msi-field></form>')
      .firstElementChild as HTMLFormElement;
    expect(new FormData(form).get('email')).toBe('a@b.co');
  });

  it('follows property updates and typing', async () => {
    const form = mount('<form><msi-field label="Name" name="name"></msi-field></form>')
      .firstElementChild as HTMLFormElement;
    const el = form.firstElementChild as MsiField;
    el.value = 'Wanjiru';
    expect(new FormData(form).get('name')).toBe('Wanjiru');
    await userEvent.fill(inner(el), 'Achieng');
    expect(el.value).toBe('Achieng');
    expect(new FormData(form).get('name')).toBe('Achieng');
  });

  it('blocks native form validation when required and empty', () => {
    const form = mount('<form><msi-field label="Email" name="email" required></msi-field></form>')
      .firstElementChild as HTMLFormElement;
    const el = form.firstElementChild as MsiField;
    expect(form.checkValidity()).toBe(false);
    expect(el.validity.valueMissing).toBe(true);
    el.value = 'x';
    expect(form.checkValidity()).toBe(true);
  });

  it('applies type validation (email) through the inner input', () => {
    const form = mount(
      '<form><msi-field label="Email" type="email" name="e" value="nope"></msi-field></form>',
    ).firstElementChild as HTMLFormElement;
    const el = form.firstElementChild as MsiField;
    expect(el.validity.typeMismatch).toBe(true);
    expect(form.checkValidity()).toBe(false);
    el.value = 'ok@example.com';
    expect(form.checkValidity()).toBe(true);
  });

  it('on a blocked submit shows the inline error and focuses the first invalid field', async () => {
    const form = mount(`<form>
      <msi-field label="First" name="a" value="fine"></msi-field>
      <msi-field label="Second" name="b" required></msi-field>
      <msi-field label="Third" name="c" required></msi-field></form>`).firstElementChild as HTMLFormElement;
    const [, second, third] = [...form.children] as MsiField[];
    expect(form.reportValidity()).toBe(false);
    expect(deepActive()).toBe(inner(second!));
    expect(second!.shadowRoot!.querySelector('.error')!.textContent).not.toBe('');
    expect(inner(second!).getAttribute('aria-invalid')).toBe('true');
    expect(third!.hasAttribute('invalid')).toBe(true);
  });

  it('shows the error after blur, and clears it once fixed', async () => {
    const el = mount('<msi-field label="Name" required></msi-field>').firstElementChild as MsiField;
    inner(el).focus();
    inner(el).blur();
    expect(el.hasAttribute('invalid')).toBe(true);
    await userEvent.fill(inner(el), 'Ok');
    expect(el.hasAttribute('invalid')).toBe(false);
    expect(el.shadowRoot!.querySelector('.error')!.textContent).toBe('');
  });

  it('supports setCustomValidity like a native control', () => {
    const form = mount('<form><msi-field label="Code" name="c" value="x"></msi-field></form>')
      .firstElementChild as HTMLFormElement;
    const el = form.firstElementChild as MsiField;
    el.setCustomValidity('Code expired');
    expect(form.checkValidity()).toBe(false);
    expect(el.validationMessage).toBe('Code expired');
    el.setCustomValidity('');
    expect(form.checkValidity()).toBe(true);
  });

  it('resets to its default value when the form resets', () => {
    const form = mount('<form><msi-field label="Name" name="n" value="start"></msi-field></form>')
      .firstElementChild as HTMLFormElement;
    const el = form.firstElementChild as MsiField;
    el.value = 'changed';
    form.reset();
    expect(el.value).toBe('start');
  });

  it('is excluded from submission and validation when disabled', () => {
    const form = mount(
      '<form><fieldset disabled><msi-field label="N" name="n" required></msi-field></fieldset></form>',
    ).firstElementChild as HTMLFormElement;
    expect(form.checkValidity()).toBe(true);
    expect(new FormData(form).has('n')).toBe(false);
  });

  it('re-fires change from the host', async () => {
    const el = mount('<msi-field label="N"></msi-field>').firstElementChild as MsiField;
    let changes = 0;
    el.addEventListener('change', () => changes++);
    await userEvent.fill(inner(el), 'abc');
    await userEvent.keyboard('{Tab}');
    expect(changes).toBe(1);
  });

  it('is reached with Tab and is the focus target of focus()', async () => {
    const host = mount('<msi-button>Before</msi-button><msi-field label="N"></msi-field>');
    await userEvent.tab();
    await userEvent.tab();
    expect(deepActive()).toBe(inner(host.children[1] as MsiField));
    (host.children[1] as MsiField).blur();
    (host.children[1] as MsiField).focus();
    expect(deepActive()).toBe(inner(host.children[1] as MsiField));
  });
});

describe('msi-field: axe', () => {
  it('has no violations in default, hint, required, error, disabled and multiline states', async () => {
    const host = mount(`
      <msi-field label="Full name"></msi-field>
      <msi-field label="Email" type="email" hint="We reply within a day" required></msi-field>
      <msi-field label="Username" error="That username is taken" value="wanjiru"></msi-field>
      <msi-field label="Locked" disabled value="read only"></msi-field>
      <msi-field label="Notes" multiline rows="3" hint="Optional"></msi-field>`);
    const v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
  });
});

describe('msi-field: submit without blur', () => {
  it('keeps validity current while typing, so Enter-to-submit sees the right state', async () => {
    const form = mount('<form><msi-field label="Email" type="email" name="e" required></msi-field></form>')
      .firstElementChild as HTMLFormElement;
    const el = form.firstElementChild as MsiField;
    expect(form.checkValidity()).toBe(false);
    inner(el).focus();
    await userEvent.keyboard('a@b.co');
    expect(form.checkValidity()).toBe(true);
    expect(el.hasAttribute('invalid')).toBe(false);
  });
});
