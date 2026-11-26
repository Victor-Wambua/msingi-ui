import { define, defineProps } from '../core/element';
import { MsiPicker } from '../core/picker';
import css from '../styles/field.css?inline';
import pickerCss from '../styles/picker.css?inline';

export type { LoadContext, OptionLoader, PickerOption } from '../core/picker';

/**
 * `<msi-combobox>`: WAI-ARIA editable combobox with list autocomplete. Type to filter, arrow keys to
 * move through results, Enter to choose. Set `loadOptions = async (query, { signal }) => [...]` for
 * server-side search (debounced, with stale-request cancellation and announced loading/empty states).
 */
export class MsiCombobox extends MsiPicker {
  static override styles = css + pickerCss;
  static override editable = true;
}

defineProps(MsiCombobox, {
  label: 'string',
  hint: 'string',
  error: 'string',
  name: 'string',
  placeholder: 'string',
  required: 'bool',
  disabled: 'bool',
  debounce: 'number',
  'min-chars': 'number',
});
MsiCombobox.observedAttributes.push('value', 'required-message', 'loading-text', 'empty-text', 'error-text');
define('msi-combobox', MsiCombobox);
