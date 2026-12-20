import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectAxeClean } from '@test-utils/axe';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { resetViewport, setViewport } from '@test-utils/viewport';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import './kanban.js';
import './kanban-column.js';
import './kanban-card.js';
import type { LmKanban } from './kanban.js';
import type { LmKanbanColumn } from './kanban-column.js';
import type { LmKanbanCard } from './kanban-card.js';
import { kanbanStyles } from './kanban.styles.js';
import { kanbanColumnStyles } from './kanban-column.styles.js';
import { kanbanCardStyles } from './kanban-card.styles.js';

function createBoard(
  width = 700,
  threeColumns = false,
): {
  board: LmKanban;
  columns: LmKanbanColumn[];
  cards: Record<string, LmKanbanCard>;
} {
  const main = document.createElement('main');
  main.style.inlineSize = `${width}px`;
  main.style.maxInlineSize = '100%';
  const board = document.createElement('lm-kanban') as LmKanban;
  board.label = 'Project board';
  board.innerHTML = `
    <lm-kanban-column value="todo" label="To do" collapsible>
      <lm-kanban-card value="a" label="Alpha">
        <h3>Alpha task</h3>
        <p>Prepare the release notes.</p>
        <button slot="actions" type="button" aria-label="Alpha actions">⋯</button>
      </lm-kanban-card>
      <lm-kanban-card value="b" label="Beta"><p>Beta task</p></lm-kanban-card>
      <lm-kanban-card value="c" label="Gamma" disabled><p>Gamma task</p></lm-kanban-card>
    </lm-kanban-column>
    <lm-kanban-column value="doing" label="In progress">
      <lm-kanban-card value="d" label="Delta"><p>Delta task</p></lm-kanban-card>
    </lm-kanban-column>
    ${
      threeColumns
        ? `<lm-kanban-column value="done" label="Done">
            <lm-kanban-card value="e" label="Epsilon"><p>Epsilon task</p></lm-kanban-card>
          </lm-kanban-column>`
        : ''
    }
  `;
  main.append(board);
  document.body.append(main);
  const columns = [...board.querySelectorAll<LmKanbanColumn>('lm-kanban-column')];
  const cards = Object.fromEntries(
    [...board.querySelectorAll<LmKanbanCard>('lm-kanban-card')].map((card) => [card.value, card]),
  );
  return { board, columns, cards };
}

async function settle(board: LmKanban, columns: LmKanbanColumn[], cards: object): Promise<void> {
  await board.updateComplete;
  await Promise.all(columns.map((column) => column.updateComplete));
  await Promise.all(
    Object.values(cards as Record<string, LmKanbanCard>).map((card) => card.updateComplete),
  );
  await board.updateComplete;
}

function dragHandle(card: LmKanbanCard): HTMLElement {
  const handle = card.shadowRoot?.querySelector<HTMLElement>('[part~="drag-handle"]');
  if (!handle) throw new Error('Missing drag handle');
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

    const columnCss = kanbanColumnStyles.cssText;
    const cardCss = kanbanCardStyles.cssText;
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
    await expectAxeClean();
  });
});
