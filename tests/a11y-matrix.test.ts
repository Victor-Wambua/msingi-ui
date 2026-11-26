// Automated accessibility matrix: axe-core over every component, in its interesting states,
// in every theme (light, dark, high contrast, four brand presets). Zero violations required.
// This proves the absence of *detectable* WCAG failures. It does not replace testing with a
// screen reader (see docs/CASE-STUDY.md for what was and was not checked by hand).
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../src/index';
import type { MsiCombobox } from '../src/components/combobox';
import type { MsiDataTable } from '../src/components/data-table';
import type { MsiDateField } from '../src/components/date-field';
import type { MsiDialog } from '../src/components/dialog';
import type { MsiMenu } from '../src/components/menu';
import type { MsiSelect } from '../src/components/select';
import type { MsiToast } from '../src/components/toast';
import type { MsiTooltip } from '../src/components/tooltip';
import { axeRun, formatViolations, mount, until } from './helpers';
import { applyTheme, resetTheme, THEMES } from './themes';

afterEach(() => {
  document.body.innerHTML = '';
});
afterAll(resetTheme);

const OPTIONS =
  '<option value="nbi">Nairobi</option><option value="msa">Mombasa</option><option value="ksm">Kisumu</option>';

const STATIC = `
<main style="display:grid;gap:16px;padding:16px;max-inline-size:44rem">
  <div style="display:flex;gap:8px;flex-wrap:wrap">
    <msi-button>Primary</msi-button><msi-button variant="accent">Accent</msi-button><msi-button variant="outline">Outline</msi-button>
    <msi-button variant="ghost">Ghost</msi-button><msi-button variant="danger">Delete</msi-button>
    <msi-button disabled>Disabled</msi-button><msi-button loading>Saving</msi-button><msi-button size="sm" variant="outline">Small</msi-button>
  </div>
  <msi-field label="Full name" hint="As on your national ID" required></msi-field>
  <msi-field label="Email" type="email" error="That address is already registered" value="wanjiru@example.com"></msi-field>
  <msi-field label="Locked" disabled value="Read only"></msi-field>
  <msi-field label="Notes" multiline rows="2"></msi-field>
  <msi-phone-field label="Mobile (M-Pesa)" hint="For receipts" countries="KE,UG"></msi-phone-field>
  <msi-phone-field label="Mobile" value="12345" id="bad-phone"></msi-phone-field>
  <msi-select label="County" required hint="Where you live">${OPTIONS}</msi-select>
  <msi-select label="County" value="msa" error="Not served yet">${OPTIONS}</msi-select>
  <msi-select label="County" disabled>${OPTIONS}</msi-select>
  <msi-combobox label="Hospital" placeholder="Start typing">${OPTIONS}</msi-combobox>
  <msi-date-field label="Date of birth" locale="en-GB" required></msi-date-field>
  <msi-date-field label="Start" locale="en-US" value="2026-11-25" error="Pick a weekday"></msi-date-field>
  <msi-tabs label="Settings"><button slot="tab">Profile</button><button slot="tab">Billing</button><div slot="panel">Profile panel</div><div slot="panel">Billing panel</div></msi-tabs>
  <msi-tabs label="Vertical" orientation="vertical"><button slot="tab">One</button><button slot="tab">Two</button><div slot="panel">One panel</div><div slot="panel">Two panel</div></msi-tabs>
  <msi-accordion multiple>
    <msi-disclosure open><span slot="summary">First</span>First body</msi-disclosure>
    <msi-disclosure><span slot="summary">Second</span>Second body</msi-disclosure>
    <msi-disclosure disabled><span slot="summary">Third (disabled)</span>Body</msi-disclosure>
  </msi-accordion>
  <msi-menu label="Actions"><button>Rename</button><hr><button aria-disabled="true">Archive</button></msi-menu>
  <msi-tooltip text="Saves a draft"><msi-button variant="outline">Save</msi-button></msi-tooltip>
  <msi-data-table id="table" caption="Monthly pledges (sample data)" selectable></msi-data-table>
  <msi-toast id="toasts"></msi-toast>
</main>`;

function seed(host: HTMLElement): void {
  const table = host.querySelector('#table') as MsiDataTable;
  table.columns = [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'amount', label: 'Pledge (KES)', sortable: true, align: 'end', type: 'number' },
    { key: 'status', label: 'Status' },
  ];
  table.rows = [
    { id: '1', name: 'Wanjiru Kamau', amount: 1500, status: 'Active' },
    { id: '2', name: 'Achieng Otieno', amount: 250, status: 'Lapsed' },
  ];
  table.setAttribute('sort-key', 'amount');
  table.setAttribute('sort-dir', 'descending');
  table.selectedKeys = ['1'];
  const toasts = host.querySelector('#toasts') as MsiToast;
  for (const v of ['info', 'success', 'warning', 'error'] as const)
    toasts.show({ title: v, message: `A ${v} notice`, variant: v, duration: 0 });
  const bad = host.querySelector('#bad-phone')!;
  bad.shadowRoot!.querySelector('input')!.focus();
  bad.shadowRoot!.querySelector('input')!.blur();
  (host.querySelector('msi-tooltip') as MsiTooltip).show();
}

describe.each(THEMES)('axe: $name', (theme) => {
  it('every component in its default and error/disabled/selected states', async () => {
    applyTheme(theme);
    const host = mount(STATIC);
    seed(host);
    const v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
  });

  it('open overlays: select, combobox, menu, calendar', async () => {
    applyTheme(theme);
    const host = mount(`<main style="padding:16px;display:grid;gap:12px;max-inline-size:32rem">
      <msi-select label="County">${OPTIONS}</msi-select>
      <msi-combobox label="Hospital">${OPTIONS}</msi-combobox>
      <msi-menu label="Actions"><button>Rename</button><button role="menuitemcheckbox" aria-checked="true">Pinned</button></msi-menu>
      <msi-date-field label="Date" locale="en-GB" value="2026-11-25" min="2026-11-10"></msi-date-field></main>`);
    const select = host.querySelector('msi-select') as MsiSelect;
    select.shadowRoot!.querySelector<HTMLElement>('[role=combobox]')!.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await until(() => select.isOpen);
    let v = await axeRun(host);
    expect(v, `select open\n${formatViolations(v)}`).toEqual([]);

    const combo = host.querySelector('msi-combobox') as MsiCombobox;
    combo.shadowRoot!.querySelector('input')!.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await until(() => combo.isOpen);
    v = await axeRun(host);
    expect(v, `combobox open\n${formatViolations(v)}`).toEqual([]);

    const menu = host.querySelector('msi-menu') as MsiMenu;
    menu.open('first');
    v = await axeRun(host);
    expect(v, `menu open\n${formatViolations(v)}`).toEqual([]);

    const date = host.querySelector('msi-date-field') as MsiDateField;
    date.shadowRoot!.querySelector<HTMLElement>('.cal-btn')!.click();
    await until(() => date.shadowRoot!.querySelector('.cal-pop')!.matches(':popover-open'));
    v = await axeRun(host);
    expect(v, `calendar open\n${formatViolations(v)}`).toEqual([]);
  });

  it('modal dialog open', async () => {
    applyTheme(theme);
    const host = mount(`<msi-dialog heading="Delete this record?"><p>This cannot be undone.</p>
      <msi-field label="Type DELETE to confirm"></msi-field>
      <msi-button slot="footer" variant="outline" data-msi-close="cancel">Cancel</msi-button>
      <msi-button slot="footer" variant="danger" data-msi-close="delete">Delete</msi-button></msi-dialog>`);
    (host.firstElementChild as MsiDialog).show();
    const v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
  });
});
