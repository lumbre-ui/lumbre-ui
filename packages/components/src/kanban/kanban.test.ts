import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { KanbanDndController } from '@lumbre-ui/core/kanban';
import './kanban.js';
import './kanban-column.js';
import './kanban-card.js';
import type { LmKanban, KanbanCardActivateDetail, KanbanCardMoveDetail } from './kanban.js';
import type { LmKanbanColumn, KanbanColumnCollapseDetail } from './kanban-column.js';
import type { LmKanbanCard } from './kanban-card.js';

function createBoard(): {
  board: LmKanban;
  todo: LmKanbanColumn;
  doing: LmKanbanColumn;
  done: LmKanbanColumn;
  cards: Record<string, LmKanbanCard>;
} {
  const board = document.createElement('lm-kanban') as LmKanban;
  board.label = 'Project board';
  board.innerHTML = `
    <lm-kanban-column value="todo" label="To do">
      <lm-kanban-card value="a" label="Alpha">Alpha task</lm-kanban-card>
      <lm-kanban-card value="b" label="Beta">Beta task</lm-kanban-card>
      <lm-kanban-card value="c" label="Gamma" disabled>Gamma task</lm-kanban-card>
    </lm-kanban-column>
    <lm-kanban-column value="doing" label="In progress">
      <lm-kanban-card value="d" label="Delta">Delta task</lm-kanban-card>
    </lm-kanban-column>
    <lm-kanban-column value="done" label="Done"></lm-kanban-column>
  `;
  document.body.append(board);
  const [todo, doing, done] = [...board.querySelectorAll<LmKanbanColumn>('lm-kanban-column')];
  const cards = Object.fromEntries(
    [...board.querySelectorAll<LmKanbanCard>('lm-kanban-card')].map((card) => [card.value, card]),
  );
  return { board, todo: todo!, doing: doing!, done: done!, cards };
}

async function settle(
  board: LmKanban,
  columns: LmKanbanColumn[],
  cards: LmKanbanCard[],
): Promise<void> {
  await board.updateComplete;
  await Promise.all(columns.map((column) => column.updateComplete));
  await Promise.all(cards.map((card) => card.updateComplete));
  await board.updateComplete;
}

function key(target: HTMLElement, value: string, init: KeyboardEventInit = {}): void {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: value, bubbles: true, composed: true, ...init }),
  );
}

afterEach(async () => {
  document.body.replaceChildren();
  await configureLumbreLocalization({ locale: 'en' });
});

describe('lm-kanban', () => {
  it('renders accessible regions, lists, cards and a per-column roving tabindex', async () => {
    const { board, todo, doing, done, cards } = createBoard();
    await settle(board, [todo, doing, done], Object.values(cards));

    expect(board.shadowRoot?.querySelector('[part="base"]')?.getAttribute('role')).toBe('region');
    expect(board.shadowRoot?.querySelector('[part="base"]')?.getAttribute('aria-label')).toBe(
      'Project board',
    );
    expect(todo.shadowRoot?.querySelector('[part="base"]')?.getAttribute('role')).toBe('group');
    expect(todo.shadowRoot?.querySelector('[part="list"]')?.getAttribute('role')).toBe('list');
    for (const card of Object.values(cards)) {
      expect(card.getAttribute('role')).toBe('listitem');
    }
    expect(cards.a?.tabIndex).toBe(0);
    expect(cards.b?.tabIndex).toBe(-1);
    expect(cards.c?.tabIndex).toBe(-1);
    expect(cards.c?.getAttribute('aria-disabled')).toBe('true');
    expect(cards.d?.tabIndex).toBe(0);
    expect(cards.c?.getAttribute('aria-label')).toBe('Gamma');
    expect(done.shadowRoot?.querySelector('[part="empty"]')?.hasAttribute('hidden')).toBe(false);
    expect(doing.shadowRoot?.querySelector('[part="empty"]')?.hasAttribute('hidden')).toBe(true);
  });

  it('moves cards with cancelable before events and pure move events', async () => {
    const { board, todo, doing, done, cards } = createBoard();
    await settle(board, [todo, doing, done], Object.values(cards));
    const before = vi.fn();
    const moved = vi.fn();
    board.addEventListener('lm-before-card-move', before);
    board.addEventListener('lm-card-move', moved);

    expect(board.moveCard('a', 'doing', 0)).toBe(true);
    await settle(board, [todo, doing, done], Object.values(cards));

    expect(doing.cards.map((card) => card.value)).toEqual(['a', 'd']);
    expect(todo.cards.map((card) => card.value)).toEqual(['b', 'c']);
    expect(before.mock.calls[0]?.[0]).toMatchObject({
      cancelable: true,
      detail: {
        value: 'a',
        from: { column: 'todo', index: 0 },
        to: { column: 'doing', index: 0 },
        source: 'api',
      },
    });
    expect(moved.mock.calls[0]?.[0]).toMatchObject({
      cancelable: false,
      detail: {
        value: 'a',
        from: { column: 'todo', index: 0 },
        to: { column: 'doing', index: 0 },
        source: 'api',
      },
    });
    expect(cards.a?.tabIndex).toBe(0);
    expect(cards.b?.tabIndex).toBe(0);
    expect(board.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Moved: Alpha → In progress (1/2)',
    );
  });

  it('lets the host cancel a move before the DOM changes', async () => {
    const { board, todo, doing, done, cards } = createBoard();
    await settle(board, [todo, doing, done], Object.values(cards));
    const moved = vi.fn();
    board.addEventListener('lm-before-card-move', (event) => event.preventDefault());
    board.addEventListener('lm-card-move', moved);

    expect(board.moveCard('a', 'doing', 0)).toBe(false);
    await settle(board, [todo, doing, done], Object.values(cards));

    expect(todo.cards.map((card) => card.value)).toEqual(['a', 'b', 'c']);
    expect(doing.cards.map((card) => card.value)).toEqual(['d']);
    expect(moved).not.toHaveBeenCalled();
  });

  it('reorders inside a column and supports moving to the end', async () => {
    const { board, todo, doing, done, cards } = createBoard();
    await settle(board, [todo, doing, done], Object.values(cards));

    expect(board.moveCard('a', 'todo', 2)).toBe(true);
    await settle(board, [todo, doing, done], Object.values(cards));
    expect(todo.cards.map((card) => card.value)).toEqual(['b', 'c', 'a']);

    expect(board.moveCard('b', 'todo')).toBe(true);
    await settle(board, [todo, doing, done], Object.values(cards));
    expect(todo.cards.map((card) => card.value)).toEqual(['c', 'a', 'b']);
  });

  it('enforces the WIP limit and announces the blocked move', async () => {
    const { board, todo, doing, done, cards } = createBoard();
    doing.wipLimit = 1;
    await settle(board, [todo, doing, done], Object.values(cards));

    expect(board.moveCard('a', 'doing', 0)).toBe(false);
    await settle(board, [todo, doing, done], Object.values(cards));
    expect(todo.cards.map((card) => card.value)).toEqual(['a', 'b', 'c']);
    expect(doing.cards.map((card) => card.value)).toEqual(['d']);
    expect(board.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'WIP limit reached in In progress (1)',
    );

    // Same-column reordering does not change the column count.
    expect(board.moveCard('a', 'todo', 1)).toBe(true);
    await settle(board, [todo, doing, done], Object.values(cards));
    expect(todo.cards.map((card) => card.value)).toEqual(['b', 'a', 'c']);
  });

  it('moves cards with Alt+Arrow keys, keeps focus and announces the result', async () => {
    const { board, todo, doing, done, cards } = createBoard();
    await settle(board, [todo, doing, done], Object.values(cards));
    const callback = vi.fn<(detail: KanbanCardMoveDetail) => void>();
    board.addEventListener('lm-card-move', (event) => callback((event as CustomEvent).detail));

    cards.a!.focus();
    key(cards.a!, 'ArrowDown', { altKey: true });
    await settle(board, [todo, doing, done], Object.values(cards));

    expect(todo.cards.map((card) => card.value)).toEqual(['b', 'a', 'c']);
    expect(document.activeElement).toBe(cards.a);
    expect(callback).toHaveBeenCalledWith(
      expect.objectContaining({
        value: 'a',
        from: { column: 'todo', index: 0 },
        to: { column: 'todo', index: 1 },
        source: 'keyboard',
      }),
    );
    expect(board.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Moved: Alpha → To do (2/3)',
    );

    key(cards.a!, 'ArrowRight', { altKey: true });
    await settle(board, [todo, doing, done], Object.values(cards));
    expect(doing.cards.map((card) => card.value)).toEqual(['d', 'a']);
    expect(document.activeElement).toBe(cards.a);

    key(cards.a!, 'ArrowLeft', { altKey: true });
    await settle(board, [todo, doing, done], Object.values(cards));
    expect(todo.cards.map((card) => card.value)).toEqual(['b', 'a', 'c']);
    expect(document.activeElement).toBe(cards.a);
  });

  it('navigates cards with arrows, Home/End and across columns', async () => {
    const { board, todo, doing, done, cards } = createBoard();
    await settle(board, [todo, doing, done], Object.values(cards));

    cards.a!.focus();
    key(cards.a!, 'ArrowDown');
    expect(document.activeElement).toBe(cards.b);
    key(cards.b!, 'ArrowDown');
    expect(document.activeElement).toBe(cards.b);
    key(cards.b!, 'ArrowUp');
    expect(document.activeElement).toBe(cards.a);
    key(cards.a!, 'End');
    expect(document.activeElement).toBe(cards.b);
    key(cards.b!, 'Home');
    expect(document.activeElement).toBe(cards.a);
    key(cards.a!, 'ArrowRight');
    expect(document.activeElement).toBe(cards.d);
    key(cards.d!, 'ArrowLeft');
    expect(document.activeElement).toBe(cards.a);
  });

  it('activates cards with Enter, Space and click but not from nested controls', async () => {
    const { board, todo, doing, done, cards } = createBoard();
    await settle(board, [todo, doing, done], Object.values(cards));
    const onActivate = vi.fn<(detail: KanbanCardActivateDetail) => void>();
    board.addEventListener('lm-card-activate', (event) =>
      onActivate((event as CustomEvent).detail),
    );

    cards.a!.focus();
    key(cards.a!, 'Enter');
    key(cards.a!, ' ');
    cards.a!.click();
    expect(onActivate).toHaveBeenCalledTimes(3);
    expect(onActivate.mock.calls[0]?.[0]).toEqual({ value: 'a', column: 'todo' });

    cards.a!.innerHTML = '<button type="button" data-action>Edit</button>';
    await settle(board, [todo, doing, done], Object.values(cards));
    const button = cards.a!.querySelector<HTMLButtonElement>('[data-action]')!;
    button.focus();
    key(button, 'Enter');
    button.click();
    expect(onActivate).toHaveBeenCalledTimes(3);

    cards.c!.focus();
    key(cards.c!, 'Enter');
    expect(onActivate).toHaveBeenCalledTimes(3);
  });

  it('collapses and expands columns with cancelable requests and roving updates', async () => {
    const { board, todo, doing, done, cards } = createBoard();
    todo.collapsible = true;
    await settle(board, [todo, doing, done], Object.values(cards));
    const onRequest = vi.fn<(detail: KanbanColumnCollapseDetail) => void>();
    const onCollapse = vi.fn<(detail: KanbanColumnCollapseDetail) => void>();
    todo.addEventListener('lm-column-collapse-request', (event) =>
      onRequest((event as CustomEvent).detail),
    );
    todo.addEventListener('lm-column-collapse', (event) =>
      onCollapse((event as CustomEvent).detail),
    );
    const toggle = todo.shadowRoot?.querySelector<HTMLButtonElement>('[part="collapse"]');
    const list = todo.shadowRoot?.querySelector<HTMLElement>('[part="list"]');
    if (!toggle || !list) throw new Error('Missing collapse control');

    toggle.click();
    await settle(board, [todo, doing, done], Object.values(cards));
    expect(todo.collapsed).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(list.hasAttribute('hidden')).toBe(true);
    expect(list.hasAttribute('inert')).toBe(true);
    expect(cards.a?.tabIndex).toBe(-1);
    expect(onRequest).toHaveBeenCalledWith({ value: 'todo', collapsed: true });
    expect(onCollapse).toHaveBeenCalledWith({ value: 'todo', collapsed: true });
    expect(board.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Column collapsed: To do',
    );

    toggle.click();
    await settle(board, [todo, doing, done], Object.values(cards));
    expect(todo.collapsed).toBe(false);
    expect(cards.a?.tabIndex).toBe(0);

    todo.addEventListener('lm-column-collapse-request', (event) => event.preventDefault());
    toggle.click();
    await settle(board, [todo, doing, done], Object.values(cards));
    expect(todo.collapsed).toBe(false);
  });

  it('updates counts, over-limit state and empty state when cards change', async () => {
    const { board, todo, doing, done, cards } = createBoard();
    doing.wipLimit = 1;
    await settle(board, [todo, doing, done], Object.values(cards));

    const d = cards.d!;
    const second = document.createElement('lm-kanban-card') as LmKanbanCard;
    second.value = 'e';
    second.label = 'Epsilon';
    second.textContent = 'Epsilon task';
    doing.append(second);
    await new Promise((resolve) => setTimeout(resolve, 0));
    await settle(board, [todo, doing, done], [...Object.values(cards), second]);

    expect(doing.cards.map((card) => card.value)).toEqual(['d', 'e']);
    expect(doing.hasAttribute('data-over-limit')).toBe(true);
    expect(doing.shadowRoot?.querySelector('[part="count"]')?.textContent).toContain('2/1');
    expect(doing.shadowRoot?.querySelector('.sr-only')?.textContent).toContain(
      'Cards: 2/1 (over limit)',
    );

    d.remove();
    second.remove();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await settle(board, [todo, doing, done], Object.values(cards));
    expect(doing.hasAttribute('data-over-limit')).toBe(false);
    expect(doing.shadowRoot?.querySelector('[part="empty"]')?.hasAttribute('hidden')).toBe(false);
  });

  it('focuses cards programmatically and supports card selection state', async () => {
    const { board, todo, doing, done, cards } = createBoard();
    await settle(board, [todo, doing, done], Object.values(cards));

    expect(board.focusCard('b')).toBe(true);
    expect(document.activeElement).toBe(cards.b);
    expect(cards.b?.tabIndex).toBe(0);
    expect(board.focusCard('c')).toBe(false);
    expect(board.focusCard('missing')).toBe(false);

    cards.b!.selected = true;
    await settle(board, [todo, doing, done], Object.values(cards));
    expect(cards.b?.getAttribute('aria-current')).toBe('true');
    expect(cards.b?.hasAttribute('selected')).toBe(true);
    cards.b!.selected = false;
    await cards.b!.updateComplete;
    expect(cards.b?.hasAttribute('aria-current')).toBe(false);
  });

  it('localizes labels, announcements, columns and cards in Spanish', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const board = document.createElement('lm-kanban') as LmKanban;
    board.innerHTML = `
      <lm-kanban-column value="todo"><lm-kanban-card value="a">Alpha</lm-kanban-card></lm-kanban-column>
      <lm-kanban-column value="done"></lm-kanban-column>
    `;
    document.body.append(board);
    const columns = [...board.querySelectorAll<LmKanbanColumn>('lm-kanban-column')];
    const cards = [...board.querySelectorAll<LmKanbanCard>('lm-kanban-card')];
    await settle(board, columns, cards);

    expect(board.shadowRoot?.querySelector('[part="base"]')?.getAttribute('aria-label')).toBe(
      'Tablero Kanban',
    );
    expect(columns[0]?.shadowRoot?.querySelector('[part="base"]')?.getAttribute('aria-label')).toBe(
      'Columna',
    );
    expect(columns[1]?.shadowRoot?.querySelector('[part="empty"]')?.textContent?.trim()).toBe(
      'Sin tarjetas',
    );

    board.moveCard('a', 'todo', 0);
    await settle(board, columns, cards);
    expect(columns[1]?.shadowRoot?.querySelector('[part="empty"]')?.textContent?.trim()).toBe(
      'Sin tarjetas',
    );
    expect(columns[0]?.shadowRoot?.querySelector('[part="count"]')?.textContent).toContain('1');
  });
});

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

function pointer(type: string, init: PointerEventInit): PointerEvent {
  return new PointerEvent(type, { bubbles: true, composed: true, isPrimary: true, ...init });
}

describe('KanbanDndController', () => {
  function setupController() {
    const board = document.createElement('div');
    const first = document.createElement('section');
    const second = document.createElement('section');
    const cardA = document.createElement('article');
    const cardB = document.createElement('article');
    const handle = document.createElement('span');
    handle.dataset.dragHandle = '';
    cardA.append(handle);
    handle.textContent = 'grip';
    first.append(cardA);
    second.append(cardB);
    board.append(first, second);
    document.body.append(board);

    Object.defineProperty(first, 'getBoundingClientRect', {
      value: () => rect(0, 0, 200, 400),
    });
    Object.defineProperty(second, 'getBoundingClientRect', {
      value: () => rect(200, 0, 200, 400),
    });
    Object.defineProperty(cardA, 'getBoundingClientRect', {
      value: () => rect(0, 0, 180, 80),
    });
    Object.defineProperty(cardB, 'getBoundingClientRect', {
      value: () => rect(200, 0, 180, 80),
    });

    const onDragStart = vi.fn();
    const onDragMove = vi.fn();
    const onTargetChange = vi.fn();
    const onDrop = vi.fn();
    const onCancel = vi.fn();
    const onDragEnd = vi.fn();
    const controller = new KanbanDndController({
      board,
      columns: () => [first, second],
      cards: (column) => [...column.querySelectorAll('article')],
      columnValue: (column) => (column === first ? 'one' : 'two'),
      cardValue: (card) => (card === cardA ? 'a' : 'b'),
      canDrag: (card) => card !== cardB,
      onDragStart,
      onDragMove,
      onTargetChange,
      onDrop,
      onCancel,
      onDragEnd,
    });
    return {
      board,
      first,
      second,
      cardA,
      cardB,
      handle,
      controller,
      onDragStart,
      onDragMove,
      onTargetChange,
      onDrop,
      onCancel,
      onDragEnd,
    };
  }

  it('resolves columns and insertion indexes while dragging across columns', () => {
    const context = setupController();
    const { handle, controller, onDragStart, onDragMove, onTargetChange, onDrop } = context;

    handle.dispatchEvent(pointer('pointerdown', { button: 0, clientX: 20, clientY: 30 }));
    document.dispatchEvent(pointer('pointermove', { clientX: 220, clientY: 50 }));

    expect(controller.active).toBe(true);
    expect(controller.card).toBe(context.cardA);
    expect(onDragStart).toHaveBeenCalledWith(
      context.cardA,
      { column: 'one', index: 0 },
      { x: 20, y: 30 },
    );
    expect(onDragMove).toHaveBeenCalled();
    expect(onTargetChange.mock.lastCall?.[0]).toMatchObject({
      card: 'a',
      from: { column: 'one', index: 0 },
      to: { column: 'two', index: 1 },
      columnElement: context.second,
      before: null,
    });

    document.dispatchEvent(pointer('pointerup', { clientX: 220, clientY: 50 }));
    expect(onDrop).toHaveBeenCalledWith(
      expect.objectContaining({
        card: 'a',
        from: { column: 'one', index: 0 },
        to: { column: 'two', index: 1 },
      }),
      expect.any(PointerEvent),
    );
    expect(controller.active).toBe(false);
    context.controller.destroy();
  });

  it('does not start from disabled cards or outside the handle', () => {
    const context = setupController();
    const { handle, controller, cardA } = context;

    cardA.dispatchEvent(pointer('pointerdown', { button: 0, clientX: 20, clientY: 30 }));
    expect(controller.active).toBe(false);
    handle.dispatchEvent(
      pointer('pointerdown', { button: 0, clientX: 20, clientY: 30, pointerType: 'touch' }),
    );
    document.dispatchEvent(pointer('pointermove', { clientX: 80, clientY: 30 }));
    expect(controller.active).toBe(true);
    controller.destroy();
  });

  it('cancels with Escape and calls onCancel and onDragEnd', () => {
    const context = setupController();
    const { handle, controller, onCancel, onDrop, onDragEnd, onTargetChange } = context;

    handle.dispatchEvent(pointer('pointerdown', { button: 0, clientX: 20, clientY: 30 }));
    document.dispatchEvent(pointer('pointermove', { clientX: 220, clientY: 50 }));
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );

    expect(controller.active).toBe(false);
    expect(onCancel).toHaveBeenCalledWith('escape', expect.any(KeyboardEvent), context.cardA);
    expect(onDrop).not.toHaveBeenCalled();
    expect(onDragEnd).toHaveBeenCalled();
    expect(onTargetChange.mock.lastCall?.[0]).toBeNull();
    controller.destroy();
  });

  it('ignores pointerdown without a primary button and removes listeners on destroy', () => {
    const context = setupController();
    const { handle, controller, onDragStart } = context;

    handle.dispatchEvent(
      pointer('pointerdown', { button: 2, isPrimary: true, clientX: 20, clientY: 30 }),
    );
    expect(controller.active).toBe(false);

    controller.destroy();
    handle.dispatchEvent(pointer('pointerdown', { button: 0, clientX: 20, clientY: 30 }));
    document.dispatchEvent(pointer('pointermove', { clientX: 80, clientY: 30 }));
    expect(onDragStart).not.toHaveBeenCalled();
  });
});
