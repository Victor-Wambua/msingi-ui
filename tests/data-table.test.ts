import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../src/components/data-table';
import type { Column, MsiDataTable } from '../src/components/data-table';
import { axeRun, deepActive, formatViolations, mount, until } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

const columns: Column[] = [
  { key: 'name', label: 'Name', sortable: true },
  { key: 'county', label: 'County', sortable: true },
  {
    key: 'amount',
    label: 'Pledge (KES)',
    sortable: true,
    align: 'end',
    type: 'number',
    format: (v) => Number(v).toLocaleString('en-KE'),
  },
  { key: 'status', label: 'Status' },
];
// Synthetic sample data only
const rows = [
  { id: 'r1', name: 'Wanjiru Kamau', county: 'Nairobi', amount: 1500, status: 'Active' },
  { id: 'r2', name: 'Achieng Otieno', county: 'Kisumu', amount: 250, status: 'Lapsed' },
  { id: 'r3', name: 'Barasa Wekesa', county: 'Bungoma', amount: 10000, status: 'Active' },
  { id: 'r4', name: 'Amina Hassan', county: 'Mombasa', amount: 900, status: 'Active' },
];

const setup = (attrs = '') => {
  const el = mount(`<msi-data-table caption="Monthly pledges (sample data)" ${attrs}></msi-data-table>`)
    .firstElementChild as MsiDataTable;
  el.columns = columns;
  el.rows = rows;
  const root = el.shadowRoot!;
  const names = () => [...root.querySelectorAll('tbody tr th')].map((x) => x.textContent);
  const th = (key: string) => root.querySelector(`thead th[data-key="${key}"]`) as HTMLElement;
  const sortBtn = (key: string) => th(key).querySelector('button') as HTMLButtonElement;
  const status = () => root.querySelector('[role=status]')!.textContent;
  return { el, root, names, th, sortBtn, status };
};

describe('msi-data-table semantics', () => {
  it('renders a captioned table with column headers and row headers', () => {
    const { root, names } = setup();
    expect(root.querySelector('caption')!.textContent).toBe('Monthly pledges (sample data)');
    expect(root.querySelectorAll('thead th[scope=col]')).toHaveLength(4);
    expect(names()).toEqual(['Wanjiru Kamau', 'Achieng Otieno', 'Barasa Wekesa', 'Amina Hassan']);
    expect(root.querySelector('tbody th')!.getAttribute('scope')).toBe('row');
    expect(root.querySelectorAll('tbody tr:first-child td')).toHaveLength(3);
  });

  it('formats cells as plain text and never interprets HTML', () => {
    const { el, root } = setup();
    el.rows = [{ id: 'x', name: '<img src=x onerror=alert(1)>', county: 'a', amount: 1, status: 's' }];
    expect(root.querySelector('tbody img')).toBeNull();
    expect(root.querySelector('tbody th')!.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(root.querySelector('td[data-align=end]')!.textContent).toBe('1');
  });

  it('shows an empty state and a loading state with aria-busy', () => {
    const { el, root } = setup('empty-text="No pledges yet"');
    el.rows = [];
    expect(root.querySelector('tbody')!.textContent).toContain('No pledges yet');
    el.setAttribute('loading', '');
    expect(root.querySelector('table')!.getAttribute('aria-busy')).toBe('true');
    expect(root.querySelector('tbody')!.textContent).toContain('Loading');
  });
});

describe('msi-data-table sorting', () => {
  it('has no aria-sort until sorted, then only the sorted column carries it', () => {
    const { th, sortBtn } = setup();
    expect(th('name').hasAttribute('aria-sort')).toBe(false);
    sortBtn('name').click();
    expect(th('name').getAttribute('aria-sort')).toBe('ascending');
    expect(th('county').hasAttribute('aria-sort')).toBe(false);
  });

  it('cycles ascending, descending, then back to the original order', async () => {
    const { names, sortBtn, th } = setup();
    await userEvent.click(sortBtn('name'));
    expect(names()).toEqual(['Achieng Otieno', 'Amina Hassan', 'Barasa Wekesa', 'Wanjiru Kamau']);
    await userEvent.click(sortBtn('name'));
    expect(th('name').getAttribute('aria-sort')).toBe('descending');
    expect(names()[0]).toBe('Wanjiru Kamau');
    await userEvent.click(sortBtn('name'));
    expect(th('name').hasAttribute('aria-sort')).toBe(false);
    expect(names()).toEqual(['Wanjiru Kamau', 'Achieng Otieno', 'Barasa Wekesa', 'Amina Hassan']);
  });

  it('sorts numbers numerically, not as text', async () => {
    const { root, sortBtn } = setup();
    await userEvent.click(sortBtn('amount'));
    expect([...root.querySelectorAll('td[data-align=end]')].map((c) => c.textContent)).toEqual([
      '250',
      '900',
      '1,500',
      '10,000',
    ]);
  });

  it('keeps keyboard focus on the header button after sorting, and Enter/Space sort', async () => {
    const { sortBtn, th } = setup();
    sortBtn('county').focus();
    await userEvent.keyboard('{Enter}');
    expect(deepActive()).toBe(sortBtn('county'));
    expect(th('county').getAttribute('aria-sort')).toBe('ascending');
    await userEvent.keyboard(' ');
    expect(th('county').getAttribute('aria-sort')).toBe('descending');
  });

  it('announces the sort in a live region and emits msi-sort', async () => {
    const { el, sortBtn, status } = setup();
    const events: unknown[] = [];
    el.addEventListener('msi-sort', (e) => events.push((e as CustomEvent).detail));
    await userEvent.click(sortBtn('name'));
    await until(() => status() === 'Sorted by Name, ascending');
    expect(events).toEqual([{ key: 'name', direction: 'ascending' }]);
  });

  it('manual-sort leaves row order to the host (server-side sorting)', async () => {
    const { names, sortBtn, th } = setup('manual-sort');
    await userEvent.click(sortBtn('name'));
    expect(th('name').getAttribute('aria-sort')).toBe('ascending');
    expect(names()[0]).toBe('Wanjiru Kamau');
  });

  it('only sortable columns get a button', () => {
    const { root } = setup();
    expect(root.querySelectorAll('thead button')).toHaveLength(3);
  });
});

describe('msi-data-table selection', () => {
  it('adds labelled checkboxes per row and a select-all', () => {
    const { root } = setup('selectable');
    const boxes = [...root.querySelectorAll<HTMLInputElement>('input.row')];
    expect(boxes).toHaveLength(4);
    expect(boxes[0]!.getAttribute('aria-label')).toBe('Select Wanjiru Kamau');
    expect(root.querySelector('input.all')!.getAttribute('aria-label')).toBe('Select all rows');
  });

  it('selecting rows updates select-all to indeterminate, then checked', async () => {
    const { el, root } = setup('selectable');
    const boxes = [...root.querySelectorAll<HTMLInputElement>('input.row')];
    const all = root.querySelector('input.all') as HTMLInputElement;
    await userEvent.click(boxes[0]!);
    expect(all.indeterminate).toBe(true);
    expect(el.selectedKeys).toEqual(['r1']);
    await userEvent.click(all);
    expect(all.checked).toBe(true);
    expect(el.selectedKeys).toHaveLength(4);
    await userEvent.click(all);
    expect(el.selectedKeys).toEqual([]);
    expect(all.indeterminate).toBe(false);
  });

  it('keeps focus on the checkbox, announces the count and emits msi-selection-change', async () => {
    const { el, root } = setup('selectable');
    const seen: string[][] = [];
    el.addEventListener('msi-selection-change', (e) => seen.push((e as CustomEvent).detail.keys));
    const box = root.querySelector('input.row') as HTMLInputElement;
    await userEvent.click(box);
    expect(deepActive()).toBe(box);
    await until(() => root.querySelector('[role=status]')!.textContent === '1 row selected');
    expect(seen).toEqual([['r1']]);
    expect(box.closest('tr')!.hasAttribute('data-selected')).toBe(true);
  });

  it('selection survives sorting and drops rows that disappear', async () => {
    const { el, root, sortBtn } = setup('selectable');
    await userEvent.click(root.querySelector('input.row') as HTMLInputElement);
    await userEvent.click(sortBtn('name'));
    expect(el.selectedRows.map((r) => r.name)).toEqual(['Wanjiru Kamau']);
    expect((root.querySelector('tr[data-key=r1] input') as HTMLInputElement).checked).toBe(true);
    el.rows = rows.filter((r) => r.id !== 'r1');
    expect(el.selectedKeys).toEqual([]);
  });
});

describe('msi-data-table responsive layout', () => {
  it('stacks rows into labelled cards in a narrow container and keeps explicit roles', async () => {
    const host = mount('<div id="box" style="width: 340px"></div>');
    const el = document.createElement('msi-data-table') as MsiDataTable;
    el.setAttribute('caption', 'Pledges');
    host.querySelector('#box')!.append(el);
    el.columns = columns;
    el.rows = rows;
    const root = el.shadowRoot!;
    await until(() => getComputedStyle(root.querySelector('tbody tr')!).display === 'block');
    const cell = root.querySelector('tbody td') as HTMLElement;
    expect(getComputedStyle(cell).display).toBe('flex');
    expect(getComputedStyle(cell, '::before').content).toContain('County');
    expect(root.querySelector('table')!.getAttribute('role')).toBe('table');
    expect(root.querySelector('tbody tr')!.getAttribute('role')).toBe('row');
    // the visually hidden header buttons must not be tab stops in the stacked layout
    await until(() => el.hasAttribute('data-stacked'));
    expect([...root.querySelectorAll<HTMLElement>('.sort')].every((b) => b.tabIndex === -1)).toBe(true);
    // the sort control moves into a visible select for narrow layouts
    expect(getComputedStyle(root.querySelector('.sortbar')!).display).toBe('flex');
  });

  it('stays a normal table in a wide container', () => {
    const { root } = setup();
    expect(getComputedStyle(root.querySelector('tbody tr')!).display).toBe('table-row');
    expect(getComputedStyle(root.querySelector('.sortbar')!).display).toBe('none');
  });

  it('the stacked sort select sorts the table', async () => {
    const host = mount('<div style="width: 340px"></div>');
    const el = document.createElement('msi-data-table') as MsiDataTable;
    host.firstElementChild!.append(el);
    el.columns = columns;
    el.rows = rows;
    const select = el.shadowRoot!.querySelector('select') as HTMLSelectElement;
    select.value = 'name:ascending';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(el.shadowRoot!.querySelector('tbody th')!.textContent).toBe('Achieng Otieno');
  });
});

describe('msi-data-table axe', () => {
  it('has no violations: plain, sorted, selectable with selection, empty, loading, narrow', async () => {
    const a = setup('selectable');
    a.sortBtn('amount').click();
    (a.root.querySelector('input.row') as HTMLInputElement).click();
    const b = setup();
    b.el.rows = [];
    const c = setup('loading');
    const host = mount('<div style="width: 340px"></div>');
    const narrow = document.createElement('msi-data-table') as MsiDataTable;
    narrow.setAttribute('caption', 'Narrow');
    host.firstElementChild!.append(narrow);
    narrow.columns = columns;
    narrow.rows = rows;
    const v = await axeRun(document.body);
    expect(v, formatViolations(v)).toEqual([]);
    expect(c.el).toBeTruthy();
  });
});
