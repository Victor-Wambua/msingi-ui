import { define, defineProps } from '../core/element';
import { MsiPicker } from '../core/picker';
import css from '../styles/field.css?inline';
import pickerCss from '../styles/picker.css?inline';

export type { PickerOption } from '../core/picker';

/**
 * `<msi-select>`: WAI-ARIA select-only combobox with a listbox popup, typeahead and full keyboard
 * support. Options come from `<option>` / `<optgroup>` children or the `options` property.
 * Form-associated: submits the selected option's value.
 */
export class MsiSelect extends MsiPicker {
  static override styles = css + pickerCss;
  static override editable = false;
}

defineProps(MsiSelect, {
  label: 'string',
  hint: 'string',
  error: 'string',
  name: 'string',
  placeholder: 'string',
  required: 'bool',
  disabled: 'bool',
});
MsiSelect.observedAttributes.push('value', 'required-message');
define('msi-select', MsiSelect);
