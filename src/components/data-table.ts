import { define, defineProps, MsiElement, observe } from '../core/element';
import css from '../styles/data-table.css?inline';

export type Row = Record<string, unknown>;

export interface Column {
  key: string;
  label: string;
  sortable?: boolean;
  align?: 'start' | 'end';
  /** Compare as numbers (default: detected). */
  type?: 'text' | 'number';
  /** Return plain text for the cell. Never HTML. */
  format?: (value: unknown, row: Row) => string;
}

export type SortDirection = 'ascending' | 'descending';

const SORT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14l5-5 5 5"/></svg>';

/**
 * `<msi-data-table>`: a real `<table>` with sortable column headers (`aria-sort`, buttons inside
 * `th`), optional row selection (native checkboxes, select-all with tri-state), live announcements,
 * and a stacked card layout in narrow containers. Set `columns` and `rows` as properties.
 */
export class MsiDataTable extends MsiElement {
  static override styles = css;

  declare caption: string;
  declare selectable: boolean;
  declare loading: boolean;
  declare rowKey: string;
  declare sortKey: string;
  declare sortDir: string;
  declare manualSort: boolean;
  declare emptyText: string;
  declare locale: string;

  #ro?: ResizeObserver;
  #columns: Column[] = [];
  #rows: Row[] = [];
  #selected = new Set<string>();
  #view: Row[] = [];

  get columns(): Column[] {
    return this.#columns;
  }
  set columns(v: Column[]) {
    this.#columns = v;
    if (this.ready) this.draw();
  }
  get rows(): Row[] {
    return this.#rows;
  }
  set rows(v: Row[]) {
    this.#rows = v;
    const keys = new Set(v.map((r) => this.#key(r)));
    this.#selected = new Set([...this.#selected].filter((k) => keys.has(k)));
    if (this.ready) this.drawBody();
  }
  /** Keys of the selected rows. */
  get selectedKeys(): string[] {
    return [...this.#selected];
  }
  set selectedKeys(keys: string[]) {
    this.#selected = new Set(keys);
    if (this.ready) this.drawBody();
  }
  get selectedRows(): Row[] {
    return this.#rows.filter((r) => this.#selected.has(this.#key(r)));
  }

  protected render(): void {
    this.root.innerHTML = `<div class="sortbar" part="sortbar"><label for="sortsel">Sort by</label><select id="sortsel" part="sort-select"></select></div><div class="wrap" part="wrap"><table role="table" part="table"><caption part="caption"></caption><thead role="rowgroup"></thead><tbody role="rowgroup"></tbody></table></div><div class="sr-only" role="status" aria-live="polite"></div>`;
    const table = this.$('table');
    table.addEventListener('click', (e) => {
      const btn = (e.target as Element).closest<HTMLElement>('.sort');
      if (btn) this.#cycleSort(btn.dataset.key ?? '');
    });
    table.addEventListener('change', (e) => this.#onCheck(e.target as HTMLInputElement));
    this.$<HTMLSelectElement>('select').addEventListener('change', (e) => {
      const [key, dir] = (e.target as HTMLSelectElement).value.split(':');
      this.#applySort(key ?? '', (dir as SortDirection) || '');
    });
    this.draw();
  }

  protected override connected(): void {
    // In the stacked layout the header row is visually hidden, so its sort buttons must leave the
    // tab order (sorting is then done with the visible "Sort by" select).
    this.#ro = new ResizeObserver(() => this.#syncStacked());
    this.#ro.observe(this);
  }
  protected override disconnected(): void {
    this.#ro?.disconnect();
  }
  #syncStacked(): void {
    const stacked = getComputedStyle(this.$('thead')).position === 'absolute';
    this.toggleAttribute('data-stacked', stacked);
    for (const b of this.root.querySelectorAll<HTMLElement>('.sort')) b.tabIndex = stacked ? -1 : 0;
  }

  protected override update(name: string): void {
    if (name === 'sort-key' || name === 'sort-dir' || name === 'manual-sort') this.drawBody();
    else this.draw();
  }

  get #collator(): Intl.Collator {
    return new Intl.Collator(this.locale || document.documentElement.lang || undefined, {
      numeric: true,
      sensitivity: 'base',
    });
  }
  #key(r: Row): string {
    return String(r[this.rowKey || 'id'] ?? '');
  }
  get #primary(): Column | undefined {
    return this.#columns[0];
  }

  // ---- drawing -------------------------------------------------------------------------------
  protected draw(): void {
    const cap = this.$('caption');
    cap.textContent = this.caption;
    cap.hidden = !this.caption;
    // Without a visible caption the table still needs an accessible name
    if (this.caption) this.$('table').removeAttribute('aria-label');
    else this.$('table').setAttribute('aria-label', this.getAttribute('label') ?? '');
    const head = this.$('thead');
    const cols = this.#columns;
    const sortable = cols.some((c) => c.sortable);
    const ths = cols
      .map((c) => {
        const align = c.align === 'end' ? ' data-align="end"' : '';
        return c.sortable
          ? `<th role="columnheader" scope="col" data-key="${esc(c.key)}"${align}><button class="sort" type="button" data-key="${esc(c.key)}"><span>${esc(c.label)}</span>${SORT_ICON}</button></th>`
          : `<th role="columnheader" scope="col"${align}><span class="plain">${esc(c.label)}</span></th>`;
      })
      .join('');
    const sel = this.selectable
      ? `<th role="columnheader" scope="col" class="sel"><input type="checkbox" class="all" aria-label="${esc(this.getAttribute('select-all-label') ?? 'Select all rows')}"></th>`
      : '';
    head.innerHTML = `<tr role="row">${sel}${ths}</tr>`;

    const sb = this.$('.sortbar');
    sb.classList.toggle('has-sort', sortable);
    const select = this.$<HTMLSelectElement>('select');
    select.innerHTML =
      `<option value="">Default order</option>` +
      cols
        .filter((c) => c.sortable)
        .flatMap((c) => [
          `<option value="${esc(c.key)}:ascending">${esc(c.label)}, ascending</option>`,
          `<option value="${esc(c.key)}:descending">${esc(c.label)}, descending</option>`,
        ])
        .join('');
    this.drawBody();
    this.#syncStacked();
  }

  protected drawBody(): void {
    const cols = this.#columns;
    const key = this.sortKey;
    const dir =
      this.sortDir === 'descending' ? 'descending' : this.sortDir === 'ascending' ? 'ascending' : '';
    // aria-sort lives only on the sorted column header (APG sortable table)
    for (const th of this.root.querySelectorAll<HTMLElement>('thead th[data-key]')) {
      if (th.dataset.key === key && dir) th.setAttribute('aria-sort', dir);
      else th.removeAttribute('aria-sort');
    }
    this.$<HTMLSelectElement>('select').value = key && dir ? `${key}:${dir}` : '';

    const view = [...this.#rows];
    const col = cols.find((c) => c.key === key);
    if (col && dir && !this.manualSort) {
      const sign = dir === 'ascending' ? 1 : -1;
      const numeric =
        col.type === 'number' ||
        (col.type !== 'text' &&
          view.every(
            (r) => r[key] === null || r[key] === '' || (typeof r[key] === 'number' && !Number.isNaN(r[key])),
          ));
      const collator = this.#collator;
      view.sort((a, b) => {
        const x = a[key];
        const y = b[key];
        return sign * (numeric ? Number(x) - Number(y) : collator.compare(String(x ?? ''), String(y ?? '')));
      });
    }
    this.#view = view;

    const body = this.$('tbody');
    const span = cols.length + (this.selectable ? 1 : 0);
    if (this.loading) {
      body.innerHTML = `<tr role="row" class="state"><td role="cell" colspan="${span}">${esc(this.getAttribute('loading-text') ?? 'Loading…')}</td></tr>`;
      this.$('table').setAttribute('aria-busy', 'true');
    } else if (!view.length) {
      body.innerHTML = `<tr role="row" class="state"><td role="cell" colspan="${span}">${esc(this.emptyText || 'No records to show')}</td></tr>`;
      this.$('table').removeAttribute('aria-busy');
    } else {
      this.$('table').removeAttribute('aria-busy');
      body.replaceChildren(...view.map((r) => this.#rowEl(r)));
    }
    this.#syncAll();
  }

  #rowEl(r: Row): HTMLElement {
    const tr = document.createElement('tr');
    tr.setAttribute('role', 'row');
    const id = this.#key(r);
    tr.dataset.key = id;
    const label = this.#text(this.#primary, r);
    if (this.selectable) {
      const td = document.createElement('td');
      td.setAttribute('role', 'cell');
      td.className = 'sel';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'row';
      cb.dataset.key = id;
      cb.setAttribute('aria-label', `${this.getAttribute('select-row-label') ?? 'Select'} ${label}`);
      td.append(cb);
      tr.append(td);
    }
    this.#columns.forEach((c, i) => {
      const cell = document.createElement(i === 0 ? 'th' : 'td');
      cell.setAttribute('role', i === 0 ? 'rowheader' : 'cell');
      if (i === 0) cell.setAttribute('scope', 'row');
      else cell.dataset.label = c.label;
      if (c.align === 'end') cell.dataset.align = 'end';
      cell.textContent = this.#text(c, r);
      tr.append(cell);
    });
    return tr;
  }

  #text(c: Column | undefined, r: Row): string {
    if (!c) return '';
    const v = r[c.key];
    return c.format ? c.format(v, r) : v === null || v === undefined ? '' : String(v);
  }

  // ---- sorting -------------------------------------------------------------------------------
  #cycleSort(key: string): void {
    const same = this.sortKey === key;
    const next: SortDirection | '' =
      !same || !this.sortDir ? 'ascending' : this.sortDir === 'ascending' ? 'descending' : '';
    this.#applySort(next ? key : '', next);
  }

  #applySort(key: string, dir: SortDirection | ''): void {
    if (key && dir) {
      this.setAttribute('sort-key', key);
      this.setAttribute('sort-dir', dir);
    } else {
      this.removeAttribute('sort-key');
      this.removeAttribute('sort-dir');
    }
    // attributeChangedCallback has already redrawn the body
    const col = this.#columns.find((c) => c.key === key);
    this.#say(col && dir ? `Sorted by ${col.label}, ${dir}` : 'Sorting cleared');
    this.emit('msi-sort', { key: key || null, direction: dir || null });
  }

  // ---- selection -----------------------------------------------------------------------------
  #onCheck(el: HTMLInputElement): void {
    if (el.classList.contains('all')) {
      this.#selected = el.checked ? new Set(this.#view.map((r) => this.#key(r))) : new Set();
    } else if (el.classList.contains('row')) {
      const k = el.dataset.key ?? '';
      if (el.checked) this.#selected.add(k);
      else this.#selected.delete(k);
    } else return;
    this.#syncSelection();
    const n = this.#selected.size;
    this.#say(n === 1 ? '1 row selected' : `${n} rows selected`);
    this.emit('msi-selection-change', { keys: this.selectedKeys, rows: this.selectedRows });
  }

  #syncAll(): void {
    this.#syncSelection();
  }

  /** Update checkbox states in place (no re-render, so focus is never lost). */
  #syncSelection(): void {
    for (const cb of this.root.querySelectorAll<HTMLInputElement>('input.row')) {
      const on = this.#selected.has(cb.dataset.key ?? '');
      cb.checked = on;
      cb.closest('tr')!.toggleAttribute('data-selected', on);
    }
    const all = this.root.querySelector<HTMLInputElement>('input.all');
    if (all) {
      const n = this.#selected.size;
      const total = this.#view.length;
      all.checked = total > 0 && n === total;
      all.indeterminate = n > 0 && n < total;
      all.disabled = total === 0;
    }
  }

  #say(text: string): void {
    const s = this.$('.sr-only');
    s.textContent = '';
    setTimeout(() => (s.textContent = text), 50);
  }
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

defineProps(MsiDataTable, {
  caption: 'string',
  selectable: 'bool',
  loading: 'bool',
  'row-key': 'string',
  'sort-key': 'string',
  'sort-dir': 'string',
  'manual-sort': 'bool',
  'empty-text': 'string',
  locale: 'string',
});
observe(MsiDataTable, 'label', 'loading-text', 'select-all-label', 'select-row-label');
define('msi-data-table', MsiDataTable);
