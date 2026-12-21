import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectAxeClean } from '@test-utils/axe';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { resetViewport, setViewport } from '@test-utils/viewport';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import './kanban.js';
import '../column/column.js';
import '../card/card.js';
import type { LmKanban } from './kanban.js';
import type { LmColumn } from '../column/column.js';
import type { LmCard } from '../card/card.js';
import { kanbanStyles } from './kanban.styles.js';
import { columnStyles } from '../column/column.styles.js';
import { cardStyles } from '../card/card.styles.js';

function createBoard(
  width = 700,
  threeColumns = false,
): {
  board: LmKanban;
  columns: LmColumn[];
  cards: Record<string, LmCard>;
} {
  const main = document.createElement('main');
  main.style.inlineSize = `${width}px`;
  main.style.maxInlineSize = '100%';
  const board = document.createElement('lm-kanban') as LmKanban;
  board.label = 'Project board';
  board.innerHTML = `
    <lm-column value="todo" label="To do" collapsible>
      <lm-card value="a" label="Alpha">
        <h3>Alpha task</h3>
        <p>Prepare the release notes.</p>
        <button slot="actions" type="button" aria-label="Alpha actions">⋯</button>
      </lm-card>
      <lm-card value="b" label="Beta"><p>Beta task</p></lm-card>
      <lm-card value="c" label="Gamma" disabled><p>Gamma task</p></lm-card>
    </lm-column>
    <lm-column value="doing" label="In progress">
      <lm-card value="d" label="Delta"><p>Delta task</p></lm-card>
    </lm-column>
    ${
      threeColumns
        ? `<lm-column value="done" label="Done">
            <lm-card value="e" label="Epsilon"><p>Epsilon task</p></lm-card>
          </lm-column>`
        : ''
    }
  `;
  main.append(board);
  document.body.append(main);
  const columns = [...board.querySelectorAll<LmColumn>('lm-column')];
  const cards = Object.fromEntries(
    [...board.querySelectorAll<LmCard>('lm-card')].map((card) => [card.value, card]),
  );
  return { board, columns, cards };
}

async function settle(board: LmKanban, columns: LmColumn[], cards: object): Promise<void> {
  await board.updateComplete;
  await Promise.all(columns.map((column) => column.updateComplete));
  await Promise.all(
    Object.values(cards as Record<string, LmCard>).map((card) => card.updateComplete),
  );
  await board.updateComplete;
}

function dragHandle(card: LmCard): HTMLElement {
  const handle = card.shadowRoot?.querySelector<HTMLElement>('[part~="drag-handle"]');
  if (!handle) throw new Error('Missing drag handle');
  return handle;
}

function columnDragHandle(column: LmColumn): HTMLElement {
  const handle = column.shadowRoot?.querySelector<HTMLElement>('[part~="drag-handle"]');
  if (!handle) throw new Error('Missing column drag handle');
  return handle;
}

function pointer(
  target: EventTarget,
  type: string,
  x: number,
  y: number,
  extra: PointerEventInit = {},
): PointerEvent {
  const event = new PointerEvent(type, {
    bubbles: true,
    composed: true,
    button: 0,
    isPrimary: true,
    clientX: x,
    clientY: y,
    ...extra,
  });
  target.dispatchEvent(event);
  return event;
}

function scrollViewport(board: LmKanban): HTMLElement {
  const scrollbar = board.shadowRoot?.querySelector('lm-scrollbar');
  const viewport = scrollbar?.shadowRoot?.querySelector<HTMLElement>('[part~="viewport"]');
  if (!viewport) throw new Error('Missing board viewport');
  return viewport;
}

afterEach(async () => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-lm-theme');
  document.documentElement.removeAttribute('dir');
  resetViewport();
  await configureLumbreLocalization({ locale: 'en' });
});

describe('lm-kanban in the browser', () => {
  it('has no axe violations in light and dark themes', async () => {
    const { board, columns, cards } = createBoard(900);
    await settle(board, columns, cards);

    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await board.updateComplete;
      await expectAxeClean();
    }
  });

  it('drags a card between columns with the pointer and emits events', async () => {
    const { board, columns, cards } = createBoard(700);
    await settle(board, columns, cards);
    const before = vi.fn();
    const moved = vi.fn();
    const activate = vi.fn();
    board.addEventListener('lm-before-card-move', before);
    board.addEventListener('lm-card-move', moved);
    board.addEventListener('lm-card-activate', activate);

    const source = cards.a!;
    const target = columns[1]!;
    const delta = cards.d!;
    const handle = dragHandle(source);
    const handleRect = handle.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const deltaRect = delta.getBoundingClientRect();

    pointer(handle, 'pointerdown', handleRect.left + 4, handleRect.top + 4);
    pointer(document, 'pointermove', targetRect.left + targetRect.width / 2, deltaRect.top + 4);
    expect(source.dragging).toBe(true);
    const indicator = board.shadowRoot?.querySelector<HTMLElement>('[part~="drop-indicator"]');
    expect(indicator?.hidden).toBe(false);
    const indicatorRect = indicator?.getBoundingClientRect();
    expect(indicatorRect?.left).toBeGreaterThanOrEqual(targetRect.left - 1);
    expect(indicatorRect?.right).toBeLessThanOrEqual(targetRect.right + 1);
    pointer(document, 'pointerup', targetRect.left + targetRect.width / 2, deltaRect.top + 4);
    await settle(board, columns, cards);

    // Click suppression avoids activating the card after dropping it.
    source.click();
    expect(activate).not.toHaveBeenCalled();
    expect(columns[0]?.cards.map((card) => card.value)).toEqual(['b', 'c']);
    expect(columns[1]?.cards.map((card) => card.value)).toEqual(['a', 'd']);
    expect(source.dragging).toBe(false);
    expect(document.activeElement).toBe(source);
    expect(before.mock.calls[0]?.[0]).toMatchObject({
      cancelable: true,
      detail: {
        value: 'a',
        from: { column: 'todo', index: 0 },
        to: { column: 'doing', index: 0 },
        source: 'pointer',
      },
    });
    expect(moved.mock.calls[0]?.[0]).toMatchObject({
      cancelable: false,
      detail: {
        value: 'a',
        from: { column: 'todo', index: 0 },
        to: { column: 'doing', index: 0 },
        source: 'pointer',
      },
    });
  });

  it('lets the host cancel a card pointer move with lm-before-card-move', async () => {
    const { board, columns, cards } = createBoard(700);
    await settle(board, columns, cards);
    const before = vi.fn((event: Event) => event.preventDefault());
    const moved = vi.fn();
    board.addEventListener('lm-before-card-move', before);
    board.addEventListener('lm-card-move', moved);

    const source = cards.a!;
    const target = columns[1]!;
    const delta = cards.d!;
    const handle = dragHandle(source);
    const handleRect = handle.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const deltaRect = delta.getBoundingClientRect();

    pointer(handle, 'pointerdown', handleRect.left + 4, handleRect.top + 4);
    pointer(document, 'pointermove', targetRect.left + targetRect.width / 2, deltaRect.top + 4);
    pointer(document, 'pointerup', targetRect.left + targetRect.width / 2, deltaRect.top + 4);
    await settle(board, columns, cards);

    expect(before).toHaveBeenCalled();
    expect(moved).not.toHaveBeenCalled();
    expect(source.dragging).toBe(false);
    expect(columns[0]?.cards.map((card) => card.value)).toEqual(['a', 'b', 'c']);
    expect(columns[1]?.cards.map((card) => card.value)).toEqual(['d']);
  });

  it('blocks a pointer drop into a full WIP column and announces it', async () => {
    const { board, columns, cards } = createBoard(700);
    columns[1]!.wipLimit = 1;
    await settle(board, columns, cards);
    const target = columns[1]!;
    const handle = dragHandle(cards.b!);
    const handleRect = handle.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();

    pointer(handle, 'pointerdown', handleRect.left + 4, handleRect.top + 4);
    pointer(
      document,
      'pointermove',
      targetRect.left + targetRect.width / 2,
      targetRect.top + targetRect.height / 2,
    );
    expect(target.hasAttribute('data-drop-blocked')).toBe(true);
    const indicator = board.shadowRoot?.querySelector<HTMLElement>('[part~="drop-indicator"]');
    expect(indicator?.hidden).toBe(true);
    pointer(
      document,
      'pointerup',
      targetRect.left + targetRect.width / 2,
      targetRect.top + targetRect.height / 2,
    );
    await settle(board, columns, cards);

    expect(target.hasAttribute('data-drop-blocked')).toBe(false);
    expect(columns[1]?.cards.map((card) => card.value)).toEqual(['d']);
    expect(board.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'WIP limit reached in In progress (1)',
    );
  });

  it('starts and stops horizontal auto-scroll while dragging near an edge', async () => {
    const { board, columns, cards } = createBoard(360, true);
    await settle(board, columns, cards);
    const viewport = scrollViewport(board);
    const viewportRect = viewport.getBoundingClientRect();
    const handle = dragHandle(cards.a!);
    const handleRect = handle.getBoundingClientRect();
    const originalCardRect = cards.a!.getBoundingClientRect();
    expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);

    pointer(handle, 'pointerdown', handleRect.left + 4, handleRect.top + 4);
    pointer(
      document,
      'pointermove',
      viewportRect.right - 4,
      Math.max(viewportRect.top + 20, handleRect.top + 4),
    );
    await new Promise((resolve) => setTimeout(resolve, 180));
    const scrolled = viewport.scrollLeft;
    expect(scrolled).toBeGreaterThan(0);
    expect(cards.a?.dragging).toBe(true);
    const cardRect = cards.a!.getBoundingClientRect();
    const pointerX = viewportRect.right - 4;
    const pointerY = Math.max(viewportRect.top + 20, handleRect.top + 4);
    expect(cardRect.left).toBeCloseTo(
      originalCardRect.left + (pointerX - (handleRect.left + 4)),
      0,
    );
    expect(cardRect.top).toBeCloseTo(originalCardRect.top + (pointerY - (handleRect.top + 4)), 0);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle(board, columns, cards);
    expect(cards.a?.dragging).toBe(false);
    expect(columns[0]?.cards.map((card) => card.value)).toEqual(['a', 'b', 'c']);
    const afterCancel = viewport.scrollLeft;
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(viewport.scrollLeft).toBeCloseTo(afterCancel, 0);
  });

  it('reorders with Alt+Arrow keys, collapses columns and keeps axe clean', async () => {
    const { board, columns, cards } = createBoard(700);
    await settle(board, columns, cards);
    cards.a!.focus();
    cards.a!.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        altKey: true,
        bubbles: true,
        composed: true,
      }),
    );
    await settle(board, columns, cards);
    expect(columns[0]?.cards.map((card) => card.value)).toEqual(['b', 'a', 'c']);
    expect(document.activeElement).toBe(cards.a);

    const toggle = columns[0]?.shadowRoot?.querySelector<HTMLButtonElement>('[part="collapse"]');
    const list = columns[0]?.shadowRoot?.querySelector<HTMLElement>('[part="list"]');
    toggle?.click();
    await settle(board, columns, cards);
    expect(columns[0]?.collapsed).toBe(true);
    expect(list?.hasAttribute('hidden')).toBe(true);
    expect(cards.a?.tabIndex).toBe(-1);
    expect(board.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Column collapsed: To do',
    );
    await expectAxeClean();

    toggle?.click();
    await settle(board, columns, cards);
    expect(columns[0]?.collapsed).toBe(false);
    expect(cards.a?.tabIndex).toBe(0);
    await expectAxeClean();
  });

  it('keeps the drag preview anchored when the board is scrolled manually', async () => {
    const { board, columns, cards } = createBoard(360, true);
    await settle(board, columns, cards);
    const viewport = scrollViewport(board);
    const viewportRect = viewport.getBoundingClientRect();
    const source = cards.a!;
    const handle = dragHandle(source);
    const handleRect = handle.getBoundingClientRect();
    const original = source.getBoundingClientRect();
    const startX = handleRect.left + 4;
    const startY = handleRect.top + 4;

    pointer(handle, 'pointerdown', startX, startY);
    pointer(document, 'pointermove', startX + 20, startY + 12);
    expect(source.dragging).toBe(true);
    expect(board.shadowRoot?.querySelector('[part="status"]')).not.toBeNull();

    viewport.scrollLeft = 70;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(viewport.scrollLeft).toBeGreaterThan(0);
    expect(source.dragging).toBe(true);
    expect(source.style.transform).toContain('translate3d');
    const after = source.getBoundingClientRect();
    expect(after.left).toBeCloseTo(original.left + 20, 0);
    expect(after.top).toBeCloseTo(original.top + 12, 0);
    expect(after.left).toBeGreaterThan(original.left + 15);
    expect(viewportRect.width).toBeGreaterThan(0);

    pointer(document, 'pointerup', startX + 20, startY + 12);
    await settle(board, columns, cards);
    expect(source.dragging).toBe(false);
  });

  it('reorders columns with a pointer when reorderable and emits cancelable events', async () => {
    const { board, columns, cards } = createBoard(900, true);
    board.reorderable = true;
    await settle(board, columns, cards);
    const before = vi.fn();
    const moved = vi.fn();
    board.addEventListener('lm-before-column-move', before);
    board.addEventListener('lm-column-move', moved);

    const [todo, doing, done] = columns;
    expect(todo?.dragHandle).toBe(true);
    const handle = columnDragHandle(todo!);
    expect(handle.hasAttribute('hidden')).toBe(false);
    const handleRect = handle.getBoundingClientRect();
    const doneRect = done!.getBoundingClientRect();
    const targetX = doneRect.left + 10;
    const targetY = doneRect.top + 40;

    pointer(handle, 'pointerdown', handleRect.left + 8, handleRect.top + 8);
    pointer(document, 'pointermove', targetX, targetY);
    expect(todo?.dragging).toBe(true);
    expect(board.columns.map((column) => column.value)).toEqual(['doing', 'todo', 'done']);
    pointer(document, 'pointerup', targetX, targetY);
    await settle(board, columns, cards);

    expect(board.columns.map((column) => column.value)).toEqual(['doing', 'todo', 'done']);
    expect(todo?.dragging).toBe(false);
    expect(before.mock.calls[0]?.[0]).toMatchObject({
      cancelable: true,
      detail: { value: 'todo', from: 0, to: 1, source: 'pointer' },
    });
    expect(moved.mock.calls[0]?.[0]).toMatchObject({
      cancelable: false,
      detail: { value: 'todo', from: 0, to: 1, source: 'pointer' },
    });
    expect(board.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Column moved: To do (2/3)',
    );
    expect(doing?.cards.map((card) => card.value)).toEqual(['d']);
    expect(todo?.cards.map((card) => card.value)).toEqual(['a', 'b', 'c']);

    board.reorderable = false;
    await settle(board, columns, cards);
    expect(todo?.dragHandle).toBe(false);
    expect(handle.hasAttribute('hidden')).toBe(true);

    board.reorderable = true;
    board.readonly = true;
    await settle(board, columns, cards);
    expect(todo?.dragHandle).toBe(false);
    expect(handle.hasAttribute('hidden')).toBe(true);
    const cardHandle = dragHandle(cards.a!);
    expect(cardHandle.hasAttribute('hidden')).toBe(true);
  });

  it('moves a column to the end following the tabs reorder pattern', async () => {
    const { board, columns, cards } = createBoard(900, true);
    board.reorderable = true;
    await settle(board, columns, cards);
    const before = vi.fn();
    const moved = vi.fn();
    board.addEventListener('lm-before-column-move', before);
    board.addEventListener('lm-column-move', moved);

    const todo = columns[0]!;
    const done = columns[2]!;
    const handle = columnDragHandle(todo);
    const handleRect = handle.getBoundingClientRect();
    const doneRect = done.getBoundingClientRect();
    pointer(handle, 'pointerdown', handleRect.left + 8, handleRect.top + 8);
    pointer(document, 'pointermove', doneRect.right - 4, doneRect.top + 40);
    expect(board.columns.map((column) => column.value)).toEqual(['doing', 'done', 'todo']);
    pointer(document, 'pointerup', doneRect.right - 4, doneRect.top + 40);
    await settle(board, columns, cards);

    expect(board.columns.map((column) => column.value)).toEqual(['doing', 'done', 'todo']);
    expect(before).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { value: 'todo', from: 0, to: 2, source: 'pointer' },
      }),
    );
    expect(moved).toHaveBeenCalledWith(
      expect.objectContaining({
        cancelable: false,
        detail: { value: 'todo', from: 0, to: 2, source: 'pointer' },
      }),
    );
  });

  it('lets the host cancel column relocation with lm-before-column-move', async () => {
    const { board, columns, cards } = createBoard(900, true);
    board.reorderable = true;
    await settle(board, columns, cards);
    board.addEventListener('lm-before-column-move', (event) => event.preventDefault());
    const moved = vi.fn();
    board.addEventListener('lm-column-move', moved);

    const todo = columns[0]!;
    const done = columns[2]!;
    const handle = columnDragHandle(todo);
    const handleRect = handle.getBoundingClientRect();
    const doneRect = done.getBoundingClientRect();
    pointer(handle, 'pointerdown', handleRect.left + 8, handleRect.top + 8);
    pointer(document, 'pointermove', doneRect.right - 4, doneRect.top + 40);
    pointer(document, 'pointerup', doneRect.right - 4, doneRect.top + 40);
    await settle(board, columns, cards);

    expect(board.columns.map((column) => column.value)).toEqual(['todo', 'doing', 'done']);
    expect(moved).not.toHaveBeenCalled();
    expect(todo.dragging).toBe(false);
  });

  it('auto-scrolls while dragging columns toward the start like tabs', async () => {
    const { board, columns, cards } = createBoard(360, true);
    board.reorderable = true;
    await settle(board, columns, cards);
    const viewport = scrollViewport(board);
    const viewportRect = viewport.getBoundingClientRect();
    viewport.scrollLeft = viewport.scrollWidth;

    const done = columns[2]!;
    const handle = columnDragHandle(done);
    const handleRect = handle.getBoundingClientRect();
    pointer(handle, 'pointerdown', handleRect.left + 8, handleRect.top + 8);
    pointer(
      document,
      'pointermove',
      viewportRect.left + 4,
      Math.max(handleRect.top + 8, viewportRect.top + 40),
    );
    const beforeScroll = viewport.scrollLeft;
    await new Promise((resolve) => setTimeout(resolve, 220));
    expect(viewport.scrollLeft).toBeLessThan(beforeScroll);
    expect(done.dragging).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    pointer(document, 'pointerup', viewportRect.left + 4, viewportRect.top + 40);
    await settle(board, columns, cards);
    expect(done.dragging).toBe(false);
    expect(board.hasAttribute('data-reordering')).toBe(false);
  });

  it('restores columns and skips lm-column-move when a pointer drag is canceled', async () => {
    const { board, columns, cards } = createBoard(900, true);
    board.reorderable = true;
    await settle(board, columns, cards);
    const moved = vi.fn();
    board.addEventListener('lm-column-move', moved);
    const [todo, , done] = columns;
    const handle = columnDragHandle(todo!);
    const handleRect = handle.getBoundingClientRect();
    const doneRect = done!.getBoundingClientRect();
    const targetX = doneRect.left + 10;
    const targetY = doneRect.top + 40;

    pointer(handle, 'pointerdown', handleRect.left + 8, handleRect.top + 8);
    pointer(document, 'pointermove', targetX, targetY);
    expect(board.columns.map((column) => column.value)).toEqual(['doing', 'todo', 'done']);
    pointer(document, 'pointercancel', targetX, targetY);
    await settle(board, columns, cards);

    expect(board.columns.map((column) => column.value)).toEqual(['todo', 'doing', 'done']);
    expect(moved).not.toHaveBeenCalled();
    expect(todo?.dragging).toBe(false);
    expect(board.hasAttribute('data-reordering')).toBe(false);
  });

  it('accepts column shortcuts from nested shadow controls and preserves focus', async () => {
    const { board, columns, cards } = createBoard(900, true);
    board.reorderable = true;
    const host = document.createElement('span');
    host.setAttribute('slot', 'actions');
    const shadow = host.attachShadow({ mode: 'open' });
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Action';
    shadow.append(button);
    columns[0]!.append(host);
    await settle(board, columns, cards);
    await columns[0]!.updateComplete;

    button.focus();
    button.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        altKey: true,
        shiftKey: true,
        bubbles: true,
        composed: true,
      }),
    );
    await settle(board, columns, cards);
    expect(board.columns.map((column) => column.value)).toEqual(['doing', 'todo', 'done']);
    expect(shadow.activeElement).toBe(button);
  });

  it('supports RTL, narrow containers, localized labels and reduced-motion/forced-colors CSS', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    document.documentElement.dir = 'rtl';
    setViewport('mobile');
    const { board, columns, cards } = createBoard(320);
    board.label = '';
    await settle(board, columns, cards);
    await new Promise((resolve) => setTimeout(resolve, 0));
    await settle(board, columns, cards);

    expect(board.matches(':dir(rtl)')).toBe(true);
    expect(board.shadowRoot?.querySelector('[part="base"]')?.getAttribute('aria-label')).toBe(
      'Tablero Kanban',
    );
    expect(columns[0]?.shadowRoot?.querySelector('[part="base"]')?.getAttribute('aria-label')).toBe(
      'To do',
    );
    expect(columns[1]?.shadowRoot?.querySelector('[part="empty"]')?.textContent?.trim()).toBe(
      'Sin tarjetas',
    );
    expect(board.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth + 1);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );

    // In RTL, ArrowLeft moves to the next DOM column (visually on the left).
    cards.a!.focus();
    cards.a!.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        altKey: true,
        bubbles: true,
        composed: true,
      }),
    );
    await settle(board, columns, cards);
    expect(columns[1]?.cards.map((card) => card.value)).toEqual(['a', 'd']);

    board.reorderable = true;
    await settle(board, columns, cards);
    cards.a!.focus();
    cards.a!.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        altKey: true,
        shiftKey: true,
        bubbles: true,
        composed: true,
      }),
    );
    await settle(board, columns, cards);
    expect(board.columns.map((column) => column.value)).toEqual(['doing', 'todo']);
    expect(document.activeElement).toBe(cards.a);

    const columnCss = columnStyles.cssText;
    const cardCss = cardStyles.cssText;
    const boardCss = kanbanStyles.cssText;
    expect(columnCss).toContain('forced-colors: active');
    expect(columnCss).toContain('prefers-reduced-motion: reduce');
    expect(columnCss).toContain('Highlight');
    expect(columnCss).toContain('CanvasText');
    expect(columnCss).toContain('padding:');
    expect(cardCss).toContain('forced-colors: active');
    expect(cardCss).toContain('Highlight');
    expect(boardCss).toContain('forced-colors: active');
    expect(columnCss).not.toContain('transition: all');
    expect(cardCss).not.toContain('animation:');
    await expectAxeClean();
  });
});
