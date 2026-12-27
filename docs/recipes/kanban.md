# Custom drag-and-drop with DndController

Status: **recipe**.

[`lm-kanban`](../components/kanban.md) already composes `lm-column` and
`lm-card` natively with the accessible contract: keyboard moves, roving focus,
live announcements, WIP limits and column collapse. When the product needs a
different DOM structure or a single sortable list, use the generic
`DndController` from `@lumbre-ui/core/dnd` and own the rest of the interaction.

## When to use the recipe

- The board uses custom elements or plain HTML instead of `lm-column`/`lm-card`.
- The surface is a single sortable list or a horizontal reorder row rather
  than a multi-column board.
- You want your own keyboard model, live region, collapse or WIP policy.

For the default accessible board use `lm-kanban` + `lm-column` + `lm-card`; do
not duplicate its keyboard and ARIA work unless the visual contract requires
it.

## Skeleton

```html
<style>
  .custom-board {
    display: flex;
    gap: var(--lm-space-3);
    overflow-x: auto;
    padding-block-end: var(--lm-space-2);
  }

  .custom-board [data-column] {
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
  <section data-column="todo">
    <h3>To do</h3>
    <article data-card="task-1" tabindex="0">
      <span data-drag-handle aria-hidden="true">⠿</span>
      <h4>Write release notes</h4>
      <p>Cover the new renderers.</p>
    </article>
  </section>
  <section data-column="doing">
    <h3>In progress</h3>
  </section>
</div>
```

Add your own roles (`group`, `list`, `listitem`), accessible names, roving
`tabindex`, keyboard movement and announcements.

## Pointer drag-and-drop

`DndController` resolves containers, item insertion indexes, handles, Escape
cancellation and auto-scroll. The host moves the item and updates its model:

```ts
import { animateFlip } from '@lumbre-ui/core';
import { DndController } from '@lumbre-ui/core/dnd';

const board = document.querySelector<HTMLElement>('.custom-board')!;
const containers = () => [...board.querySelectorAll<HTMLElement>('[data-column]')];
const items = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>('[data-card]'),
];
let dragged: HTMLElement | null = null;
let dragStart = { x: 0, y: 0 };
let dragPointer = { x: 0, y: 0 };
let dragScroll = { x: 0, y: 0 };

function applyPreview(): void {
  if (!dragged) return;
  const x = dragPointer.x - dragStart.x + dragScroll.x;
  const y = dragPointer.y - dragStart.y + dragScroll.y;
  dragged.style.transform = `translate(${x}px, ${y}px)`;
}

const dnd = new DndController({
  root: board,
  containers,
  items,
  containerValue: (container) => container.dataset.column ?? '',
  itemValue: (item) => item.dataset.card ?? '',
  onDragStart(item, from, start) {
    dragged = item;
    dragStart = start;
    dragPointer = { ...start };
    dragScroll = { x: 0, y: 0 };
    item.setAttribute('dragging', '');
    item.dataset.from = `${from.container}:${from.index}`;
  },
  onDragMove(item, event) {
    dragPointer = { x: event.clientX, y: event.clientY };
    applyPreview();
  },
  onDragScroll(_item, scroll) {
    // scroll is cumulative since drag start: compensate auto-scroll and
    // manual scrolling so the preview stays anchored to the pointer.
    dragScroll = scroll;
    applyPreview();
  },
  onTargetChange(target) {
    for (const container of containers()) {
      container.toggleAttribute('data-drop-target', container === target?.containerElement);
    }
  },
  onDrop(target) {
    if (!dragged || !target) return;
    const item = dragged;
    const allItems = containers().flatMap(items);
    animateFlip(
      allItems,
      () => {
        item.style.transform = '';
        target.containerElement.insertBefore(item, target.before);
      },
      { skip: item },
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
    for (const container of containers()) container.removeAttribute('data-drop-target');
  },
});
```

Set `orientation: 'horizontal'` for a single horizontal sortable list. Use
`canDrag` and `canTargetContainer` to restrict participation. Call
`dnd.destroy()` when the board is disconnected. The controller does not add
keyboard movement, WIP limits, collapse, live announcements or focus
management; those remain host responsibilities. This is why the full
`lm-kanban` + `lm-column` + `lm-card` composition is the default when those
requirements apply.

## Spike conclusion

Both paths share the same generic controller: `lm-kanban` builds on
`DndController` with `lm-column` containers and `lm-card` items, while custom
DOM can use `DndController` directly. The tradeoff for custom DOM is that all
accessible behavior above the pointer gesture must be implemented by the host.
