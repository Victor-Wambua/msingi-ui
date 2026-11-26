import { MsiElement, uid } from './element';

export interface CheckResult {
  flags: ValidityStateFlags;
  message: string;
}

const ICON_ALERT =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/></svg>';

/**
 * Shared base for form-associated controls (field, select, combobox, date-field, phone-field).
 *
 * The label, control, hint and error live in ONE shadow tree, so `for`, `aria-describedby` and
 * `aria-labelledby` resolve with plain ids. The element is form-associated through ElementInternals:
 * its value is submitted with the form and its validity feeds native `form.checkValidity()`,
 * `form.reportValidity()` and `:invalid`.
 */
export abstract class MsiFormControl extends MsiElement {
  static formAssociated = true;
  static override shadowOptions: Partial<ShadowRootInit> = { delegatesFocus: true };

  protected readonly internals: ElementInternals = this.attachInternals();
  protected readonly ids = {
    label: uid('msi-l'),
    hint: uid('msi-h'),
    error: uid('msi-e'),
    control: uid('msi-c'),
  };
  protected touched = false;
  protected customMessage = '';
  private warned = false;

  declare label: string;
  declare hint: string;
  declare error: string;
  declare name: string;
  declare required: boolean;
  declare disabled: boolean;

  /** The element that receives focus, `aria-describedby` and is the validity anchor. */
  protected abstract get anchor(): HTMLElement;
  /** Compute constraint-validation state for the current value. */
  protected abstract check(): CheckResult;
  /** Current form value. */
  abstract get value(): string;

  protected chrome(control: string): string {
    const { label, hint, error, control: c } = this.ids;
    return `<div class="field" part="field">
  <label class="label" part="label" id="${label}" for="${c}"><span class="label-text"></span><span class="req" aria-hidden="true" hidden> *</span></label>
  <div class="control" part="control">${control}</div>
  <p class="hint" part="hint" id="${hint}"></p>
  <p class="error" part="error" id="${error}" aria-live="polite"></p>
</div>`;
  }

  protected get form(): HTMLFormElement | null {
    return this.internals.form;
  }
  get validity(): ValidityState {
    return this.internals.validity;
  }
  get validationMessage(): string {
    return this.internals.validationMessage;
  }
  get willValidate(): boolean {
    return this.internals.willValidate;
  }
  get labels(): NodeList {
    return this.internals.labels;
  }
  checkValidity(): boolean {
    return this.internals.checkValidity();
  }
  reportValidity(): boolean {
    return this.internals.reportValidity();
  }
  setCustomValidity(message: string): void {
    this.customMessage = message;
    this.refresh();
  }

  override focus(options?: FocusOptions): void {
    this.anchor?.focus(options);
  }

  protected listenForInvalid(): void {
    this.addEventListener('invalid', (event) => {
      this.touched = true;
      this.refresh();
      // We show the message inline, so suppress the native bubble and move focus ourselves, but
      // only for the first invalid control in the form, exactly like the browser would.
      event.preventDefault();
      const first = [...(this.form?.elements ?? [])].find((el) => (el as HTMLElement).matches(':invalid'));
      if (!first || first === this) this.anchor.focus();
    });
  }

  /** Write label/hint/required into the chrome. Call after attributes change. */
  protected syncChrome(): void {
    if (!this.label && !this.warned) {
      this.warned = true;
      console.warn(`<${this.localName}> has no label attribute: the control has no accessible name.`, this);
    }
    this.$('.label-text').textContent = this.label;
    this.$('.req').hidden = !this.required;
    this.$('.hint').textContent = this.hint;
    this.refresh();
  }

  /** Recompute validity, publish it to the form, and update the visible error + ARIA wiring. */
  refresh(): void {
    if (!this.ready) return;
    const result = this.check();
    const external = this.error || this.customMessage;
    if (external) this.internals.setValidity({ customError: true }, external, this.anchor);
    else if (Object.values(result.flags).some(Boolean))
      this.internals.setValidity(result.flags, result.message, this.anchor);
    else this.internals.setValidity({});

    const invalid = !this.internals.validity.valid;
    const show = Boolean(this.error) || (this.touched && invalid);
    const errorEl = this.$('.error');
    const text = show ? this.internals.validationMessage : '';
    if (errorEl.dataset.text !== text) {
      errorEl.dataset.text = text;
      errorEl.innerHTML = text ? `${ICON_ALERT}<span></span>` : '';
      if (text) (errorEl.lastElementChild as HTMLElement).textContent = text;
    }
    this.toggleAttribute('invalid', show);
    const a = this.anchor;
    a.setAttribute('aria-invalid', String(show));
    const describedBy = [this.hint && this.ids.hint, text && this.ids.error].filter(Boolean).join(' ');
    if (describedBy) a.setAttribute('aria-describedby', describedBy);
    else a.removeAttribute('aria-describedby');
  }

  /** Called by the browser when the owning form is reset. */
  formResetCallback(): void {
    this.touched = false;
    this.customMessage = '';
    this.resetValue();
    this.refresh();
  }
  formDisabledCallback(disabled: boolean): void {
    this.setDisabled(disabled);
  }
  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.restoreValue(state);
  }
  protected abstract resetValue(): void;
  protected abstract restoreValue(value: string): void;
  protected abstract setDisabled(disabled: boolean): void;
}
