import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../src/components/phone-field';
import type { MsiPhoneField } from '../src/components/phone-field';
import { formatPhone, parsePhone, phoneMessage } from '../src/phone';
import { axeRun, formatViolations, mount } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('parsePhone (Kenya)', () => {
  it.each([
    ['0712 345 678', '+254712345678'],
    ['0712345678', '+254712345678'],
    ['712345678', '+254712345678'],
    ['+254 712 345 678', '+254712345678'],
    ['254712345678', '+254712345678'],
    ['00254712345678', '+254712345678'],
    ['0712-345-678', '+254712345678'],
    ['(0712) 345 678', '+254712345678'],
    ['+254 0712 345 678', '+254712345678'],
    ['0700 000 001', '+254700000001'],
    ['0110 000 001', '+254110000001'],
    ['0100 000 001', '+254100000001'],
  ])('accepts %s as %s', (input, e164) => {
    const r = parsePhone(input);
    expect(r.ok && r.e164).toBe(e164);
  });

  it.each([
    ['', 'empty'],
    ['07123', 'too-short'],
    ['07123456789', 'too-long'],
    ['0212 345 678', 'not-mobile'], // 02x is a landline range
    ['0912 345 678', 'not-mobile'],
    ['0712 abc 678', 'invalid-chars'],
    ['0712+345678', 'invalid-chars'],
    ['+1 202 555 0100', 'unsupported-country'],
  ])('rejects %j as %s', (input, reason) => {
    const r = parsePhone(input);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toBe(reason);
  });

  it('is not fooled by a 254-prefixed national number of the wrong length', () => {
    expect(parsePhone('25471234').ok).toBe(false);
  });

  it('resolves another country when allowed and the number is international', () => {
    const r = parsePhone('+256 700 000 001', 'KE', ['KE', 'UG']);
    expect(r.ok && r.e164).toBe('+256700000001');
    expect(parsePhone('+256 700 000 001', 'KE', ['KE']).ok).toBe(false);
  });

  it('validates other supported countries by their own rules', () => {
    expect(parsePhone('0803 000 0001', 'NG').ok).toBe(true);
    expect(parsePhone('0700 000 001', 'NG').ok).toBe(false);
    expect(parsePhone('082 000 0001', 'ZA').ok).toBe(true);
  });
});

describe('formatPhone / phoneMessage', () => {
  it('formats national and international', () => {
    expect(formatPhone('+254712345678')).toBe('0712 345 678');
    expect(formatPhone('+254712345678', 'international')).toBe('+254 712 345 678');
    expect(formatPhone('+27820000001', 'international')).toBe('+27 82 000 0001');
    expect(formatPhone('+9999')).toBe('+9999');
  });

  it('includes a correctly formatted fake example', () => {
    const r = parsePhone('12');
    expect(!r.ok && phoneMessage(r.reason, r.country)).toBe(
      'Enter a valid Kenyan mobile number, for example 0700 000 001.',
    );
  });
});

describe('msi-phone-field', () => {
  const setup = (attrs = '') => {
    const form = mount(
      `<form><msi-phone-field label="Mobile (M-Pesa)" name="phone" ${attrs}></msi-phone-field></form>`,
    ).firstElementChild as HTMLFormElement;
    const el = form.firstElementChild as MsiPhoneField;
    const input = el.shadowRoot!.querySelector('input') as HTMLInputElement;
    return { form, el, input };
  };

  it('is a tel input with a Kenyan placeholder and autocomplete', () => {
    const { input } = setup();
    expect(input.type).toBe('tel');
    expect(input.inputMode).toBe('tel');
    expect(input.autocomplete).toBe('tel');
    expect(input.placeholder).toBe('0700 000 001');
  });

  it('submits E.164 and reformats the visible text on blur', async () => {
    const { form, el, input } = setup();
    await userEvent.fill(input, '712345678');
    await userEvent.tab();
    expect(input.value).toBe('0712 345 678');
    expect(el.value).toBe('+254712345678');
    expect(new FormData(form).get('phone')).toBe('+254712345678');
    expect(form.checkValidity()).toBe(true);
  });

  it('supports international display', async () => {
    const { input } = setup('format="international"');
    await userEvent.fill(input, '0712345678');
    await userEvent.tab();
    expect(input.value).toBe('+254 712 345 678');
  });

  it('shows a specific, example-bearing error for an invalid number and blocks the form', async () => {
    const { form, el, input } = setup();
    await userEvent.fill(input, '0212345678');
    await userEvent.tab();
    expect(form.checkValidity()).toBe(false);
    expect(el.validity.patternMismatch).toBe(true);
    expect(el.shadowRoot!.querySelector('.error')!.textContent).toContain(
      'Enter a valid Kenyan mobile number',
    );
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });

  it('required and empty is invalid; optional and empty is valid', () => {
    expect(setup('required').form.checkValidity()).toBe(false);
    document.body.innerHTML = '';
    expect(setup().form.checkValidity()).toBe(true);
  });

  it('accepts a value property in any supported format', () => {
    const { el, input } = setup();
    el.value = '+254 700 000 001';
    expect(input.value).toBe('0700 000 001');
    expect(el.value).toBe('+254700000001');
  });

  it('with several countries shows a labelled picker and parses international numbers', async () => {
    const { el, input, form } = setup('countries="KE,UG,TZ"');
    const picker = el.shadowRoot!.querySelector('select')!;
    expect(picker.getAttribute('aria-label')).toBe('Country calling code');
    expect([...picker.options].map((o) => o.value)).toEqual(['KE', 'UG', 'TZ']);
    await userEvent.fill(input, '+256 700 000 001');
    await userEvent.tab();
    expect(picker.value).toBe('UG');
    expect(new FormData(form).get('phone')).toBe('+256700000001');
  });

  it('has no axe violations (default, picker, error, disabled)', async () => {
    const host = mount(`
      <msi-phone-field label="Mobile" hint="Used for M-Pesa receipts"></msi-phone-field>
      <msi-phone-field label="Mobile" countries="KE,UG" value="0700000001" required></msi-phone-field>
      <msi-phone-field label="Mobile" value="123"></msi-phone-field>
      <msi-phone-field label="Mobile" disabled></msi-phone-field>`);
    const bad = host.children[2] as MsiPhoneField;
    bad.shadowRoot!.querySelector('input')!.focus();
    bad.shadowRoot!.querySelector('input')!.blur();
    const v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
  });
});
