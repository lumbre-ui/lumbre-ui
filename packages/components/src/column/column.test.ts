import { afterEach, describe, expect, it } from 'vitest';
import './column.js';
import '../card/card.js';
import type { LmColumn, ColumnCollapseDetail } from './column.js';
import type { LmCard } from '../card/card.js';

function createColumn(): LmColumn {
  const column = document.createElement('lm-column') as LmColumn;
  document.body.append(column);
  return column;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-column', () => {
  it('exposes defaults and renders a slot', async () => {
    const column = createColumn();
    await column.updateComplete;

    expect(column.gap).toBe('md');
    expect(column.align).toBe('stretch');
    expect(column.justify).toBe('start');
    expect(column.container).toBe('inline-size');
    expect(column.shadowRoot?.querySelector('slot')).not.toBeNull();
  });

  it('reflects spacing and alignment attributes', async () => {
    const column = createColumn();
    column.gap = 'xl';
    column.align = 'center';
    column.justify = 'between';
    await column.updateComplete;

    expect(column.getAttribute('gap')).toBe('xl');
    expect(column.getAttribute('align')).toBe('center');
    expect(column.getAttribute('justify')).toBe('between');
  });
  it('stays presentational without collection options or named slots', async () => {
    const column = createColumn();
    column.innerHTML = '<span>A</span>';
    await column.updateComplete;

    expect(column.shadowRoot?.querySelector('[part="base"]')).toBeNull();
    expect(column.shadowRoot?.querySelector('slot')).not.toBeNull();
    expect(column.getAttribute('role')).toBeNull();
    expect(column.cards).toEqual([]);
  });

  it('renders collection chrome, WIP state, collapse and empty state', async () => {
    const column = createColumn();
    column.value = 'todo';
    column.label = 'To do';
    column.collapsible = true;
    column.wipLimit = 1;
    const first = document.createElement('lm-card') as LmCard;
    first.value = 'a';
    const second = document.createElement('lm-card') as LmCard;
    second.value = 'b';
    column.append(first, second);
    await column.updateComplete;
    await first.updateComplete;
    await second.updateComplete;

    const base = column.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    const list = column.shadowRoot?.querySelector<HTMLElement>('[part="list"]');
    const toggle = column.shadowRoot?.querySelector<HTMLButtonElement>('[part="collapse"]');
    expect(base?.getAttribute('role')).toBe('group');
    expect(base?.getAttribute('aria-label')).toBe('To do');
    expect(list?.getAttribute('role')).toBe('list');
    expect(column.cards).toEqual([first, second]);
    expect(first.getAttribute('role')).toBe('listitem');
    expect(column.hasAttribute('data-over-limit')).toBe(true);
    expect(column.shadowRoot?.querySelector('[part="count"]')?.textContent).toContain('2/1');
    expect(column.shadowRoot?.querySelector('[part="empty"]')?.hasAttribute('hidden')).toBe(true);

    const requests: ColumnCollapseDetail[] = [];
    const collapses: ColumnCollapseDetail[] = [];
    column.addEventListener('lm-column-collapse-request', (event) => {
      requests.push((event as CustomEvent<ColumnCollapseDetail>).detail);
      event.preventDefault();
    });
    toggle?.click();
    await column.updateComplete;
    expect(requests).toEqual([{ value: 'todo', collapsed: true }]);
    expect(column.collapsed).toBe(false);

    column.addEventListener('lm-column-collapse', (event) =>
      collapses.push((event as CustomEvent<ColumnCollapseDetail>).detail),
    );
    column.collapsed = true;
    await column.updateComplete;
    expect(collapses).toEqual([{ value: 'todo', collapsed: true }]);
    expect(list?.hasAttribute('hidden')).toBe(true);
    expect(list?.hasAttribute('inert')).toBe(true);

    column.collapsed = false;
    first.remove();
    second.remove();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await column.updateComplete;
    expect(column.shadowRoot?.querySelector('[part="empty"]')?.hasAttribute('hidden')).toBe(false);
  });
  it('shows the relocation handle and dragging state only when enabled', async () => {
    const column = createColumn();
    column.value = 'todo';
    const handle = () => column.shadowRoot?.querySelector<HTMLElement>('[part="drag-handle"]');
    await column.updateComplete;
    expect(handle()?.hasAttribute('hidden')).toBe(true);

    column.dragHandle = true;
    await column.updateComplete;
    expect(handle()?.hasAttribute('hidden')).toBe(false);
    expect(column.hasAttribute('drag-handle')).toBe(true);

    column.dragging = true;
    await column.updateComplete;
    expect(column.hasAttribute('dragging')).toBe(true);
  });

  it('derives its text from the header slot and reacts to mutations', async () => {
    const column = createColumn();
    const header = document.createElement('span');
    header.setAttribute('slot', 'header');
    header.textContent = '  In  review  ';
    column.append(header);
    await column.updateComplete;

    expect(column.text).toBe('In review');
    expect(column.shadowRoot?.querySelector('[part="base"]')?.getAttribute('aria-label')).toBe(
      'In review',
    );

    header.textContent = 'Done';
    await new Promise((resolve) => setTimeout(resolve, 0));
    await column.updateComplete;
    expect(column.text).toBe('Done');
  });

  it('connects safely without MutationObserver', async () => {
    const original = globalThis.MutationObserver;
    Object.defineProperty(globalThis, 'MutationObserver', {
      configurable: true,
      value: undefined,
    });
    try {
      const column = document.createElement('lm-column') as LmColumn;
      column.label = 'Fallback';
      document.body.append(column);
      await column.updateComplete;
      expect(column.text).toBe('Fallback');
    } finally {
      Object.defineProperty(globalThis, 'MutationObserver', {
        configurable: true,
        value: original,
      });
    }
  });

  it('falls back to an empty header text when a slotted header has no text', async () => {
    const column = createColumn();
    const header = document.createElement('span');
    header.setAttribute('slot', 'header');
    Object.defineProperty(header, 'textContent', { configurable: true, value: null });
    column.append(header);
    await column.updateComplete;

    expect(column.text).toBe('Column');
  });
});
