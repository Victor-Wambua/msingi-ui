import type { Example } from './playground';

/** Live examples per component tag. All data is synthetic. */
export const EXAMPLES: Record<string, Example[]> = {
  'msi-button': [
    {
      title: 'Variants and states',
      description:
        'Real <button> elements under the hood. Loading keeps focus (aria-disabled), disabled does not.',
      code: `<div class="row">
  <msi-button>Save</msi-button>
  <msi-button variant="accent">Donate</msi-button>
  <msi-button variant="outline">Cancel</msi-button>
  <msi-button variant="ghost">Skip</msi-button>
  <msi-button variant="danger">Delete</msi-button>
</div>
<div class="row" style="margin-top:16px">
  <msi-button size="sm">Small</msi-button>
  <msi-button size="lg">Large</msi-button>
  <msi-button loading>Saving</msi-button>
  <msi-button disabled>Disabled</msi-button>
  <msi-button href="#link" variant="outline">A link</msi-button>
</div>`,
    },
    {
      title: 'Submit a form, with a pressed toggle',
      description: 'type="submit" submits the owning form. aria-pressed is forwarded to the inner button.',
      code: `<form id="f" class="stack" style="max-width:22rem">
  <msi-field label="Your name" name="name" required></msi-field>
  <div class="row">
    <msi-button type="submit">Send</msi-button>
    <msi-button type="reset" variant="outline">Reset</msi-button>
    <msi-button id="bold" variant="outline" aria-pressed="false">Bold</msi-button>
  </div>
  <p id="out" role="status"></p>
</form>
<script type="module">
  f.addEventListener('submit', (e) => { e.preventDefault(); out.textContent = 'Submitted: ' + new FormData(f).get('name'); });
  bold.addEventListener('click', () => bold.setAttribute('aria-pressed', String(bold.getAttribute('aria-pressed') !== 'true')));
</script>`,
    },
  ],
  'msi-field': [
    {
      title: 'Label, hint, error and validation',
      description:
        'Submit the empty form: the inline errors appear and focus moves to the first invalid field. Everything is native constraint validation.',
      code: `<form id="f" class="stack" style="max-width:26rem" novalidate>
  <msi-field label="Full name" name="name" hint="As it appears on your ID" required autocomplete="name"></msi-field>
  <msi-field label="Email" name="email" type="email" required autocomplete="email"
             hint="We reply within one working day"></msi-field>
  <msi-field label="Referral code" name="code" error="That code has expired"></msi-field>
  <msi-field label="Message" name="msg" multiline rows="3" maxlength="200"></msi-field>
  <msi-button type="submit">Send</msi-button>
</form>
<script type="module">
  f.addEventListener('submit', (e) => e.preventDefault());
</script>`,
      minHeight: 560,
    },
  ],
  'msi-phone-field': [
    {
      title: 'Kenyan numbers, as people type them',
      description:
        'Try 0712 345 678, 712345678, +254 712 345 678 or 254712345678. The form value is E.164. All numbers here are fake.',
      code: `<form id="f" class="stack" style="max-width:24rem">
  <msi-phone-field label="Mobile number (M-Pesa)" name="phone" required hint="We send receipts here"></msi-phone-field>
  <msi-button type="submit">Check</msi-button>
  <output id="out" role="status"></output>
</form>
<script type="module">
  f.addEventListener('submit', (e) => { e.preventDefault(); out.textContent = 'Submitted value: ' + new FormData(f).get('phone'); });
</script>`,
    },
    {
      title: 'Several countries',
      description: 'Add countries="KE,UG,TZ" for a picker; an international number switches the country.',
      code: `<msi-phone-field label="Mobile" name="phone" countries="KE,UG,TZ,RW" format="international" value="0700 000 001" style="max-width:26rem"></msi-phone-field>`,
    },
  ],
  'msi-select': [
    {
      title: 'Select-only combobox',
      description:
        'Open with Down Arrow, type a letter to jump, Enter to choose. Disabled options are skipped.',
      code: `<form id="f" class="stack" style="max-width:22rem">
  <msi-select label="County" name="county" required hint="Where is your branch?">
    <optgroup label="Coast">
      <option value="msa">Mombasa</option><option value="kil">Kilifi</option>
    </optgroup>
    <optgroup label="Central">
      <option value="nyr">Nyeri</option><option value="mrg" disabled>Murang'a (closed)</option>
    </optgroup>
    <optgroup label="Nairobi">
      <option value="nbi">Nairobi</option>
    </optgroup>
  </msi-select>
  <msi-button type="submit">Continue</msi-button>
  <output id="out" role="status"></output>
</form>
<script type="module">
  f.addEventListener('submit', (e) => { e.preventDefault(); out.textContent = 'county = ' + new FormData(f).get('county'); });
</script>`,
      minHeight: 380,
    },
  ],
  'msi-combobox': [
    {
      title: 'Filter as you type',
      description:
        'List autocomplete. Down Arrow moves into the list, Enter chooses, Escape closes, then clears. The result count is announced.',
      code: `<msi-combobox label="Clinic" name="clinic" placeholder="Start typing a name" style="max-width:24rem">
  <option value="1">Mama Lucy Dispensary</option>
  <option value="2">Kibera South Health Centre</option>
  <option value="3">Mathare North Clinic</option>
  <option value="4">Kawangware Medical Centre</option>
  <option value="5">Korogocho Community Clinic</option>
  <option value="6">Kangemi Health Centre</option>
</msi-combobox>`,
      minHeight: 360,
    },
    {
      title: 'Async options hook',
      description:
        'loadOptions(query, { signal }) is debounced and the previous request is aborted on each keystroke. Here it searches a fake in-memory list after a delay.',
      code: `<msi-combobox id="who" label="Search staff" placeholder="Try &quot;a&quot;" debounce="250" style="max-width:24rem"></msi-combobox>
<script type="module">
  const people = ['Achieng Otieno', 'Amina Hassan', 'Barasa Wekesa', 'Wanjiru Kamau', 'Kiprop Chebet', 'Njeri Mwangi', 'Atieno Odhiambo'];
  who.loadOptions = (query, { signal }) => new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(
      people.filter((p) => p.toLowerCase().includes(query.toLowerCase())).map((p) => ({ value: p, label: p }))
    ), 600);
    signal.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('aborted', 'AbortError')); });
  });
</script>`,
      minHeight: 360,
    },
  ],
  'msi-date-field': [
    {
      title: 'Segmented date with a calendar',
      description:
        'Type 25112026, use the arrow keys on a segment, or open the calendar. Locale controls field order and the first day of the week.',
      code: `<div class="stack" style="max-width:24rem">
  <msi-date-field label="Date of birth (en-GB)" locale="en-GB" name="dob" required hint="day / month / year"></msi-date-field>
  <msi-date-field label="Appointment (en-US, 2026 only)" locale="en-US" min="2026-01-01" max="2026-12-31" value="2026-11-25"></msi-date-field>
</div>`,
      minHeight: 520,
    },
    {
      title: 'Right-to-left locale',
      description:
        'Arabic locale in an RTL container: segment order, arrows and the calendar mirror. Digits stay Latin.',
      code: `<div dir="rtl" style="max-width:24rem">
  <msi-date-field label="تاريخ الميلاد" locale="ar-EG" value="2026-11-25"></msi-date-field>
</div>`,
      minHeight: 460,
    },
  ],
  'msi-calendar': [
    {
      title: 'Standalone calendar',
      description: 'One day is tabbable at a time. Arrows move by day and week, Page Up/Down by month.',
      code: `<msi-calendar id="c" value="2026-11-25" min="2026-11-01" max="2026-12-31" locale="en-GB" style="border:1px solid var(--msi-border);border-radius:14px"></msi-calendar>
<p id="out" role="status"></p>
<script type="module">
  c.addEventListener('msi-date-select', (e) => { out.textContent = 'Selected ' + e.detail.value; });
</script>`,
      minHeight: 420,
    },
  ],
  'msi-dialog': [
    {
      title: 'Confirm a destructive action',
      description:
        'Native <dialog> in the top layer. Tab loops inside; Escape closes; focus returns to the button. autofocus puts the safe action first.',
      code: `<msi-button id="openBtn" variant="danger">Delete record…</msi-button>
<msi-dialog id="dlg" heading="Delete this record?">
  <p>This removes the sample record and cannot be undone.</p>
  <msi-field label="Type DELETE to confirm" style="margin-top:12px"></msi-field>
  <msi-button slot="footer" variant="outline" data-msi-close="cancel" autofocus>Cancel</msi-button>
  <msi-button slot="footer" variant="danger" data-msi-close="delete">Delete</msi-button>
</msi-dialog>
<p id="out" role="status"></p>
<script type="module">
  openBtn.addEventListener('click', () => dlg.show());
  dlg.addEventListener('msi-close', (e) => { out.textContent = 'Closed with: ' + e.detail.returnValue; });
</script>`,
      minHeight: 220,
    },
  ],
  'msi-tabs': [
    {
      title: 'Automatic and manual activation',
      description: 'Plain buttons and divs; roles, ids and roving tabindex are added for you.',
      code: `<msi-tabs label="Account settings">
  <button slot="tab">Profile</button>
  <button slot="tab">Billing</button>
  <button slot="tab">Team</button>
  <div slot="panel"><p>Update your name and contact details.</p></div>
  <div slot="panel"><p>Invoices and payment methods (sample).</p><msi-button size="sm" variant="outline">Download invoice</msi-button></div>
  <div slot="panel"><p>Invite colleagues and manage roles.</p></div>
</msi-tabs>
<hr style="margin:24px 0;border:0;border-top:1px solid var(--msi-border)">
<msi-tabs label="Manual activation" activation="manual" orientation="vertical">
  <button slot="tab">One</button><button slot="tab">Two</button>
  <div slot="panel">Press Enter or Space to activate a tab.</div><div slot="panel">Second panel.</div>
</msi-tabs>`,
      minHeight: 320,
    },
  ],
  'msi-disclosure': [
    {
      title: 'A single disclosure',
      description:
        "A heading containing a button. Collapsed content stays findable with the browser's find-in-page.",
      code: `<msi-disclosure level="3">
  <span slot="summary">What is M-Pesa reconciliation?</span>
  Matching every payment on the statement to an invoice, so finance can close the month with confidence.
</msi-disclosure>`,
    },
  ],
  'msi-accordion': [
    {
      title: 'Accordion with keyboard navigation',
      description: 'Up/Down/Home/End move between headers. Add "multiple" to allow several open.',
      code: `<msi-accordion>
  <msi-disclosure open><span slot="summary">Who can use this?</span>Anyone: keyboard, screen reader, switch, touch.</msi-disclosure>
  <msi-disclosure><span slot="summary">Does it need a framework?</span>No. These are custom elements; use them in plain HTML.</msi-disclosure>
  <msi-disclosure><span slot="summary">What about slow networks?</span>Each component is a few kilobytes; import only what you use.</msi-disclosure>
</msi-accordion>`,
      minHeight: 260,
    },
  ],
  'msi-menu': [
    {
      title: 'Menu button with checkbox items',
      description:
        'Arrows, Home/End, typeahead, Escape. The disabled item stays focusable. Checkbox items keep the menu open.',
      code: `<msi-menu id="m" label="Actions">
  <button>Rename</button>
  <button>Duplicate</button>
  <hr>
  <button role="menuitemcheckbox" aria-checked="true">Show archived</button>
  <button aria-disabled="true">Export (unavailable)</button>
  <a href="#delete">Delete…</a>
</msi-menu>
<p id="out" role="status" style="margin-top:12px"></p>
<script type="module">
  m.addEventListener('msi-select', (e) => { out.textContent = 'Chose: ' + e.detail.value; });
</script>`,
      minHeight: 300,
    },
  ],
  'msi-toast': [
    {
      title: 'Announcements with pause on hover and focus',
      description:
        'Errors go to the assertive region and stay put. Hover or focus pauses timers. Press F8 to move focus to the toasts.',
      code: `<msi-toast></msi-toast>
<div class="row">
  <msi-button id="a">Saved</msi-button>
  <msi-button id="b" variant="outline">With undo</msi-button>
  <msi-button id="c" variant="danger">Payment failed</msi-button>
</div>
<script type="module">
  const region = document.querySelector('msi-toast');
  a.addEventListener('click', () => region.show({ variant: 'success', title: 'Saved', message: 'Your changes are stored (sample).' }));
  b.addEventListener('click', () => region.show({ message: 'Record archived.', action: { label: 'Undo', onClick: () => region.show({ message: 'Restored.', duration: 2500 }) } }));
  c.addEventListener('click', () => region.show({ variant: 'error', title: 'Payment failed', message: 'The sample gateway timed out. Try again.' }));
</script>`,
      minHeight: 420,
    },
  ],
  'msi-tooltip': [
    {
      title: 'Describe, never name',
      description:
        'Hover, focus, or press Escape to dismiss. The tooltip is linked with aria-describedby; the icon button keeps its own aria-label.',
      code: `<div class="row">
  <msi-tooltip text="Saves a draft you can finish later"><msi-button variant="outline">Save draft</msi-button></msi-tooltip>
  <msi-tooltip text="Copy link" placement="bottom"><msi-button icon-only variant="ghost" aria-label="Copy link">
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>
  </msi-button></msi-tooltip>
</div>`,
      minHeight: 200,
    },
  ],
  'msi-data-table': [
    {
      title: 'Sortable, selectable, responsive',
      description:
        'Sort with the headers (aria-sort). Tick rows. Press "360px wide" in the preview bar to see the stacked card layout and the sort select.',
      code: `<msi-data-table id="t" caption="Monthly pledges (sample data)" selectable row-key="id"></msi-data-table>
<p id="out" role="status" style="margin-top:12px"></p>
<script type="module">
  t.columns = [
    { key: 'name', label: 'Donor', sortable: true },
    { key: 'county', label: 'County', sortable: true },
    { key: 'amount', label: 'Pledge (KES)', sortable: true, align: 'end', type: 'number', format: (v) => Number(v).toLocaleString('en-KE') },
    { key: 'status', label: 'Status' },
  ];
  t.rows = [
    { id: 'd1', name: 'Wanjiru Kamau', county: 'Nairobi', amount: 1500, status: 'Active' },
    { id: 'd2', name: 'Achieng Otieno', county: 'Kisumu', amount: 250, status: 'Lapsed' },
    { id: 'd3', name: 'Barasa Wekesa', county: 'Bungoma', amount: 10000, status: 'Active' },
    { id: 'd4', name: 'Amina Hassan', county: 'Mombasa', amount: 900, status: 'Active' },
  ];
  t.addEventListener('msi-selection-change', (e) => { out.textContent = e.detail.keys.length + ' selected'; });
</script>`,
      minHeight: 330,
    },
  ],
};
