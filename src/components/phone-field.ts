import { define, defineProps, observe } from '../core/element';
import { COUNTRIES, formatPhone, parsePhone, phoneMessage } from '../phone';
import fieldCss from '../styles/field.css?inline';
import phoneCss from '../styles/phone.css?inline';
import { MsiField } from './field';

export { COUNTRIES, formatPhone, parsePhone, phoneMessage } from '../phone';

/**
 * `<msi-phone-field>`: a mobile-number field that understands how Kenyans actually type numbers
 * (`0712 345 678`, `712345678`, `+254 712 345 678`) and submits E.164 (`+254712345678`).
 * Add `countries="KE,UG,TZ"` to show a country picker. It checks number shape only.
 */
export class MsiPhoneField extends MsiField {
  static override styles = fieldCss + phoneCss;

  declare country: string;
  declare countries: string;
  declare format: string;

  get #allowed(): string[] {
    const list = (this.countries || this.country || 'KE')
      .split(',')
      .map((c) => c.trim().toUpperCase())
      .filter((c) => c in COUNTRIES);
    return list.length ? list : ['KE'];
  }
  get #selectedCountry(): string {
    const picker = this.root?.querySelector<HTMLSelectElement>('.country');
    const c = (picker?.value || this.country || this.#allowed[0] || 'KE').toUpperCase();
    return c in COUNTRIES ? c : 'KE';
  }

  /** The E.164 number when valid, otherwise whatever was typed. */
  override get value(): string {
    const raw = super.value;
    const r = parsePhone(raw, this.#selectedCountry, this.#allowed);
    return r.ok ? r.e164 : raw;
  }
  override set value(v: string) {
    super.value = v;
    if (this.ready) this.#reformat();
  }

  protected override defaultAttrs(): Record<string, string> {
    return { type: 'tel', inputmode: 'tel', autocomplete: 'tel' };
  }

  protected override controlPrefix(): string {
    const list = this.#allowed;
    if (list.length < 2) return '';
    const opts = list.map((c) => `<option value="${c}">${c} +${COUNTRIES[c]!.dial}</option>`).join('');
    return `<select class="country" part="country" aria-label="${this.getAttribute('country-label') ?? 'Country calling code'}">${opts}</select>`;
  }

  protected override render(): void {
    super.render();
    const picker = this.root.querySelector<HTMLSelectElement>('.country');
    if (picker) {
      picker.value = this.#selectedCountryAttr();
      picker.addEventListener('change', () => {
        this.#reformat();
        this.afterValue();
        this.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
    this.input.addEventListener('blur', () => this.#reformat());
    this.sync();
    this.#reformat();
  }

  #selectedCountryAttr(): string {
    const c = (this.country || this.#allowed[0] || 'KE').toUpperCase();
    return this.#allowed.includes(c) ? c : (this.#allowed[0] ?? 'KE');
  }

  protected override sync(): void {
    super.sync();
    const c = COUNTRIES[this.#selectedCountry]!;
    if (!this.hasAttribute('placeholder')) {
      this.input.placeholder = formatPhone(
        `+${c.dial}${c.example}`,
        this.format === 'international' ? 'international' : 'national',
      );
    }
  }

  /** Show the number in a consistent, readable format once it is valid. */
  #reformat(): void {
    const r = parsePhone(this.input.value, this.#selectedCountry, this.#allowed);
    if (!r.ok) return;
    const picker = this.root.querySelector<HTMLSelectElement>('.country');
    if (picker) picker.value = r.country.code;
    this.input.value = formatPhone(r.e164, this.format === 'international' ? 'international' : 'national');
    this.afterValue();
  }

  protected override toFormValue(raw: string): string {
    const r = parsePhone(raw, this.#selectedCountry, this.#allowed);
    return r.ok ? r.e164 : raw;
  }

  protected override check() {
    const base = super.check();
    const raw = this.input.value.trim();
    if (!raw || Object.values(base.flags).some(Boolean)) return base;
    const r = parsePhone(raw, this.#selectedCountry, this.#allowed);
    if (r.ok) return base;
    return {
      flags: { patternMismatch: true },
      message: this.getAttribute('invalid-message') ?? phoneMessage(r.reason, r.country),
    };
  }
}

defineProps(MsiPhoneField, { country: 'string', countries: 'string', format: 'string' });
observe(MsiPhoneField, 'invalid-message', 'country-label');
define('msi-phone-field', MsiPhoneField);
