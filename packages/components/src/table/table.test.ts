import { afterEach, describe, expect, it, vi } from 'vitest';
import './table.js';
import type { LmTable, TableColumn, TableRow } from './table.js';

const columns: TableColumn[] = [
  { key: 'name', label: 'Name', sortable: true },
  { key: 'role', label: 'Role', align: 'end' },
];

const rows: TableRow[] = [
  { name: 'Ada', role: 'Engineer' },
  { name: 'Grace', role: 'Admiral' },
];

function createTable(): LmTable {
  const table = document.createElement('lm-table') as LmTable;
  table.columns = columns;
  table.rows = rows;
  document.body.append(table);
  return table;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-table', () => {
  it('renders columns and rows', async () => {
    const table = createTable();
    await table.updateComplete;

    const headers = [...table.shadowRoot!.querySelectorAll('th')];
    const cells = [...table.shadowRoot!.querySelectorAll('tbody td')];
    expect(headers.map((header) => header.textContent?.trim())).toEqual(['Name ↕', 'Role']);
    expect(cells.map((cell) => cell.textContent?.trim())).toEqual([
      'Ada',
      'Engineer',
      'Grace',
      'Admiral',
    ]);
  });

  it('shows the empty state', async () => {
    const table = createTable();
    table.rows = [];
    table.emptyText = 'Nothing here';
    await table.updateComplete;

    expect(table.shadowRoot?.querySelector('[part~="empty"]')?.textContent).toContain(
      'Nothing here',
    );
  });

  it('uses custom renderers', async () => {
    const table = createTable();
    table.columns = [
      {
        key: 'name',
        label: 'Name',
        render: (value) => value,
      },
    ];
    await table.updateComplete;

    expect(table.shadowRoot?.querySelector('tbody td')?.textContent?.trim()).toBe('Ada');
  });

  it('emits lm-sort from a sortable header', async () => {
    const table = createTable();
    await table.updateComplete;
    const onSort = vi.fn();
    table.addEventListener('lm-sort', onSort);

    table.shadowRoot?.querySelector<HTMLButtonElement>('.sort')?.click();

    expect(onSort).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { key: 'name', direction: 'asc' } }),
    );
  });

  it('toggles the controlled sort direction', async () => {
    const table = createTable();
    table.sortKey = 'name';
    table.sortDirection = 'asc';
    await table.updateComplete;
    const onSort = vi.fn();
    table.addEventListener('lm-sort', onSort);

    table.shadowRoot?.querySelector<HTMLButtonElement>('.sort')?.click();

    expect(onSort).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { key: 'name', direction: 'desc' } }),
    );
    expect(table.shadowRoot?.querySelector('th')?.getAttribute('aria-sort')).toBe('ascending');
  });

  it('emits ascending then descending sort details and updates the header', async () => {
    const table = createTable();
    table.sortKey = 'name';
    table.sortDirection = 'asc';
    await table.updateComplete;
    const sort = vi.fn();
    table.addEventListener('lm-sort', sort);
    const button = () => table.shadowRoot?.querySelector<HTMLButtonElement>('th button.sort');

    expect(button()?.textContent?.trim()).toContain('▲');
    button()?.click();
    expect(sort).toHaveBeenLastCalledWith(
      expect.objectContaining({ detail: { key: 'name', direction: 'desc' } }),
    );

    table.sortDirection = 'desc';
    await table.updateComplete;
    expect(button()?.textContent?.trim()).toContain('▼');
    expect(table.shadowRoot?.querySelector('th[aria-sort="descending"]')).not.toBeNull();
  });

  it('supports custom cell renderers, column widths and an absent caption', async () => {
    const table = createTable();
    table.caption = '';
    table.columns = [
      { key: 'name', label: 'Name', sortable: true, width: '120px' },
      { key: 'role', label: 'Role', render: (value) => `Role: ${value}` },
    ];
    await table.updateComplete;

    expect(table.shadowRoot?.querySelector('caption')).toBeNull();
    expect(table.shadowRoot?.querySelector('th')?.getAttribute('style')).toContain(
      'inline-size:120px',
    );
    expect(table.shadowRoot?.querySelector('th[aria-sort="none"]')).not.toBeNull();
    expect(table.shadowRoot?.querySelectorAll('tbody td')[1]?.textContent?.trim()).toBe(
      'Role: Engineer',
    );
  });

  it('renders a caption and empty cells for missing row values', async () => {
    const table = createTable();
    table.caption = 'People';
    table.rows = [{ name: 'Ada' }];
    await table.updateComplete;

    expect(table.shadowRoot?.querySelector('caption')?.textContent?.trim()).toBe('People');
    expect(table.shadowRoot?.querySelectorAll('tbody td')[1]?.textContent?.trim()).toBe('');
  });
});
