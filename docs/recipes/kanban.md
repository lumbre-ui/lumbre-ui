# Kanban composition with layout and card primitives

Status: **recipe**.

The [`lm-kanban`](../components/kanban.md) family provides the full contract:
accessible region/list/item semantics, roving focus, keyboard movement, WIP
limits, column collapse, live announcements and pointer drag-and-drop. When a
product needs a very different visual composition, the same behavior can be
assembled from `lm-column`, `lm-card` and the opt-in
`KanbanDndController`. This recipe records what the lower-level composition
covers and what the application must add.

## When to use the recipe

- The board needs card markup that does not fit `lm-kanban-card` slots.
- Columns have a custom width, chrome or scroll behavior.
- The application already owns its board keyboard model and live region.
- You want a minimal board without WIP limits or collapse controls.

For the default accessible board use `lm-kanban`; do not duplicate its
keyboard and ARIA work unless the visual contract requires it.

## Skeleton

```html
<style>
  .custom-board {
    display: flex;
    gap: var(--lm-space-3);
    overflow-x: auto;
    padding-block-end: var(--lm-space-2);
  }

  .custom-board lm-column {
    flex: 0 0 18rem;
    padding: var(--lm-space-2);
    border: 1px solid var(--lm-color-border);
    border-radius: var(--lm-radius-lg);
    background: var(--lm-color-surface-sunken);
  }

  .custom-board [data-card] {
    cursor: default;
  }

  .custom-board [data-drag-handle] {
    cursor: grab;
    touch-action: none;
  }
</style>

<div class="custom-board" role="region" aria-label="Project board">
  <lm-column data-column="todo" gap="sm">
    <h3>To do</h3>
    <lm-card data-card="task-1" tabindex="0">
      <span slot="header">Write release notes</span>
      <span slot="header" data-drag-handle aria-hidden="true">⠿</span>
      <p>Cover the new renderers.</p>
    </lm-card>
  </lm-column>
  <lm-column data-column="doing" gap="sm">
    <h3>In progress</h3>
  </lm-column>
</div>
```

`lm-column` is the vertical layout wrapper; `lm-card` is the card surface.
Add `tabindex`, roving `tabindex` management, roles (`group`, `list`,
`listitem`) and accessible names from the application.

## Pointer drag-and-drop

`KanbanDndController` from `@lumbre-ui/core/kanban` resolves columns, card
insertion indexes, handles, Escape cancellation and auto-scroll. The host
moves the card and updates its model:

```ts
import '@lumbre-ui/components/card';
import '@lumbre-ui/components/column';
import { animateFlip } from '@lumbre-ui/core';
import { KanbanDndController } from '@lumbre-ui/core/kanban';

const board = document.querySelector<HTMLElement>('.custom-board')!;
const columns = () => [...board.querySelectorAll<HTMLElement>('[data-column]')];
const cards = (column: HTMLElement) => [...column.querySelectorAll<HTMLElement>('[data-card]')];
let dragged: HTMLElement | null = null;

const dnd = new KanbanDndController({
  board,
  columns,
  cards,
  columnValue: (column) => column.dataset.column ?? '',
  cardValue: (card) => card.dataset.card ?? '',
  handle: (card) => card.querySelector('[data-drag-handle]'),
  onDragStart(card, from, start) {
    dragged = card;
    card.setAttribute('dragging', '');
    card.style.transform = 'translate(0, 0)';
    card.dataset.startX = String(start.x);
    card.dataset.startY = String(start.y);
    card.setAttribute('data-from', `${from.column}:${from.index}`);
  },
  onDragMove(card, event, start) {
    card.style.transform = `translate(${event.clientX - start.x}px, ${event.clientY - start.y}px)`;
  },
  onTargetChange(target) {
    for (const column of columns()) {
      column.toggleAttribute('data-drop-target', column === target?.columnElement);
    }
  },
  onDrop(target) {
    if (!dragged || !target) return;
    const card = dragged;
    const allCards = columns().flatMap(cards);
    animateFlip(
      allCards,
      () => {
        card.style.transform = '';
        target.columnElement.insertBefore(card, target.before);
      },
      { skip: card },
    );
    // Emit a host event, persist the order and announce the move here.
  },
  onCancel() {
    // Announce cancellation and restore focus.
  },
  onDragEnd() {
    dragged?.removeAttribute('dragging');
    if (dragged) dragged.style.transform = '';
    dragged = null;
    for (const column of columns()) column.removeAttribute('data-drop-target');
  },
});
```

Call `dnd.destroy()` when the board is disconnected. The controller does not
add keyboard movement, WIP limits, collapse, live announcements or focus
management; those remain host responsibilities. This is why the full
`lm-kanban` family is still the default when those requirements apply.

## Spike conclusion

A composition using `lm-column` + `lm-card` + `KanbanDndController` is viable:
the controller is DOM-agnostic and only needs element accessors, so it works
with the layout/card primitives and custom classes. The tradeoff is that all
accessible behavior above the pointer gesture must be reimplemented by the
host. Keep the recipe for visual customization and keep the family for the
complete accessible contract.
