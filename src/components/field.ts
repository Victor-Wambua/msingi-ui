import { define, defineProps } from '../core/element';
import { type CheckResult, MsiFormControl } from '../core/form-control';
import css from '../styles/field.css?inline';

/** Attributes copied straight onto the inner <input>/<textarea>. */
const FORWARD = [
  'type',
  'placeholder',
  'autocomplete',
  'inputmode',
  'pattern',
  'min',
  'max',
  'minlength',
  'maxlength',
  'step',
  'rows',
  'readonly',
  'spellcheck',
  'enterkeyhint',
  'autocapitalize',
] as const;

type TextControl = HTMLInputElement | HTMLTextAreaElement;

/**
 * `<msi-field>`: a labelled, form-associated text control.
 * Label, hint and error are wired with `for` / `aria-describedby` inside one shadow tree.
 */
export class MsiField extends MsiFormControl {
  static override styles = css;

  declare type: string;
  declare placeholder: string;
  declare multiline: boolean;
  declare readonly: boolean;
  declare minlength: number;
  declare maxlength: number;
  declare pattern: string;

  protected input!: TextControl;
  #pending: string | null = null;
  #dirty = false;

  protected get anchor(): HTMLElement {
    return this.input;
  }

  get value(): string {
    return this.input ? this.input.value : (this.#pending ?? this.getAttribute('value') ?? '');
  }
  set value(v: string) {
    this.#dirty = true;
    if (!this.input) {
      this.#pending = String(v);
      return;
    }
    this.input.value = String(v);
    this.afterValue();
  }
  get defaultValue(): string {
    return this.getAttribute('value') ?? '';
  }
  set defaultValue(v: string) {
    this.setAttribute('value', v);
  }

  protected render(): void {
    const tag = this.hasAttribute('multiline') ? 'textarea' : 'input';
    this.root.innerHTML = this.chrome(
      `<${tag} id="${this.ids.control}" part="input" aria-labelledby="${this.ids.label}"></${tag}>`,
    );
    this.input = this.$<TextControl>(tag);
    this.input.removeAttribute('aria-labelledby'); // the <label for> already names it
    this.input.value = this.#pending ?? this.getAttribute('value') ?? '';
    this.#pending = null;
    this.input.addEventListener('input', () => {
      this.#dirty = true;
      this.afterValue(true);
    });
    this.input.addEventListener('change', () => this.dispatchEvent(new Event('change', { bubbles: true })));
    this.input.addEventListener('blur', () => {
      this.touched = true;
      this.refresh();
    });
    this.listenForInvalid();
    this.sync();
  }

  /** Re-read every attribute. Cheap, and keeps render and update paths identical. */
  protected sync(): void {
    for (const a of FORWARD) {
      const v = this.getAttribute(a);
      if (v === null) this.input.removeAttribute(a);
      else this.input.setAttribute(a, v);
    }
    if (!this.hasAttribute('type') && this.input instanceof HTMLInputElement) this.input.type = 'text';
    this.input.required = this.required;
    this.input.disabled = this.disabled;
    this.syncChrome();
    this.afterValue();
  }

  protected afterValue(typing = false): void {
    this.internals.setFormValue(this.toFormValue(this.input.value));
    if (typing && this.touched) this.refresh();
    else if (!typing) this.refresh();
  }

  /** Hook for subclasses: map the raw text to the submitted form value. */
  protected toFormValue(raw: string): string {
    return raw;
  }

  protected override update(name: string, value: string | null): void {
    if (name === 'value' && !this.#dirty && this.input) {
      this.input.value = value ?? '';
      this.afterValue();
      return;
    }
    this.sync();
  }

  protected check(): CheckResult {
    const v = this.input.validity;
    return {
      flags: {
        valueMissing: v.valueMissing,
        typeMismatch: v.typeMismatch,
        patternMismatch: v.patternMismatch,
        tooLong: v.tooLong,
        tooShort: v.tooShort,
        rangeUnderflow: v.rangeUnderflow,
        rangeOverflow: v.rangeOverflow,
        stepMismatch: v.stepMismatch,
        badInput: v.badInput,
      },
      message: this.input.validationMessage,
    };
  }

  protected resetValue(): void {
    this.#dirty = false;
    this.input.value = this.getAttribute('value') ?? '';
    this.afterValue();
  }
  protected restoreValue(value: string): void {
    this.input.value = value;
    this.afterValue();
  }
  protected setDisabled(disabled: boolean): void {
    if (this.input) this.input.disabled = disabled || this.disabled;
  }

  select(): void {
    this.input.select();
  }
}

defineProps(MsiField, {
  label: 'string',
  hint: 'string',
  error: 'string',
  name: 'string',
  type: 'string',
  placeholder: 'string',
  required: 'bool',
  disabled: 'bool',
  readonly: 'bool',
  multiline: 'bool',
  minlength: 'number',
  maxlength: 'number',
  pattern: 'string',
  autocomplete: 'string',
  inputmode: 'string',
  min: 'string',
  max: 'string',
  step: 'string',
  rows: 'number',
  spellcheck: 'string',
  enterkeyhint: 'string',
  autocapitalize: 'string',
  value: 'string',
});
define('msi-field', MsiField);
