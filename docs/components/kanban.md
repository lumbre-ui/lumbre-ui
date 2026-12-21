# Kanban

Status: **experimental**.

`<lm-kanban>` is an accessible board of columns and cards. Columns are
`<lm-column>` elements and cards are `<lm-card>` elements; the host renders
them declaratively and owns the data model. Inside the board the column renders
its header, card count, optional WIP limit, collapse control and empty state,
while the card exposes its value, label and kanban states. The board
coordinates pointer and keyboard movement, roving focus, drop-target feedback,
live announcements and optional column relocation/reordering (`reorderable`).

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/column';
import '@lumbre-ui/components/card';
import '@lumbre-ui/components/kanban';
```

Importing the Kanban entry also registers `lm-column` and `lm-card`. For a
custom board with your own elements, use the generic controller separately:

```ts
import { DndController } from '@lumbre-ui/core/dnd';
```

## Examples

Basic board:

```html
<lm-kanban label="Project board" reorderable>
  <lm-column value="todo" label="To do" collapsible gap="sm">
    <lm-card value="task-1" label="Write release notes">
      <h3 slot="header">Write release notes</h3>
      <p>Cover the new chart renderers.</p>
    </lm-card>
    <lm-card value="task-2" label="Review PR">
      <h3 slot="header">Review PR</h3>
      <p>Check keyboard navigation and axe.</p>
    </lm-card>
  </lm-column>
  <lm-column value="doing" label="In progress" wip-limit="2" collapsible gap="sm">
    <lm-card value="task-3" label="Fix focus ring">
      <h3 slot="header">Fix focus ring</h3>
      <p>Keep focus on the moved card.</p>
    </lm-card>
  </lm-column>
  <lm-column value="done" label="Done" collapsible gap="sm"></lm-column>
</lm-kanban>
```

Card actions with the existing primitives:

```html
<lm-card value="task-1" label="Write release notes">
  <h3 slot="header">Write release notes</h3>
  <lm-badge slot="actions" tone="warning">High</lm-badge>
  <button slot="actions" type="button" aria-label="Actions for Write release notes">⋯</button>
  <p>Cover the current release.</p>
</lm-card>
```

The board enables the card's built-in drag handle and collection chrome in
`lm-column`. The application opens edit dialogs with `lm-dialog`/`lm-drawer`,
menu actions with `lm-menu` (`show({ x, y })` opens a context menu at a point)
and filters with `lm-input` + host state. Persist the model in the host by
listening to `lm-card-move` and `lm-column-collapse`.

## API

### `lm-kanban`

| Attribute     | Property      | Type      | Default | Description                                                   |
| ------------- | ------------- | --------- | ------- | ------------------------------------------------------------- |
| `label`       | `label`       | `string`  | `""`    | Accessible board name                                         |
| `reorderable` | `reorderable` | `boolean` | `false` | Enables pointer and keyboard relocation/reordering of columns |
| `readonly`    | `readonly`    | `boolean` | `false` | Disables card and column moves and hides drag handles         |

Getters:

| Member    | Description                    |
| --------- | ------------------------------ |
| `columns` | Direct `lm-column` children    |
| `cards`   | Cards of every column in order |

Methods:

| Method                            | Description                                                                                                 |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `moveCard(value, column, index?)` | Moves a card through the same events, WIP check and focus rules as user moves. Returns `true` when applied. |
| `moveColumn(value, index)`        | Moves a column to a zero-based index when `reorderable` is enabled. Emits the column move events.           |
| `focusCard(value)`                | Focuses and reveals an enabled card. Returns `false` when unavailable.                                      |

Events:

| Event                   | Cancelable | Detail                                               |
| ----------------------- | ---------- | ---------------------------------------------------- |
| `lm-before-card-move`   | Yes        | `{ value, from, to, source }` before the DOM move    |
| `lm-card-move`          | No         | `{ value, from, to, source }` after the DOM move     |
| `lm-card-activate`      | No         | `{ value, column }` when a card is activated         |
| `lm-before-column-move` | Yes        | `{ value, from, to, source }` before the column move |
| `lm-column-move`        | No         | `{ value, from, to, source }` after the column move  |

Card `from` and `to` are `{ column, index }`; column `from` and `to` are
zero-based indices; `source` is `pointer`, `keyboard` or `api`. Both DnD
layers expose cancelable before events: call `preventDefault()` on
`lm-before-card-move` or `lm-before-column-move` to block a move from host
business rules. Canceling leaves the element in its original position and
preserves focus. With `readonly`, card and column moves are disabled, drag
handles disappear and `moveCard`/`moveColumn` return `false`.

Slots:

| Slot | Description                               |
| ---- | ----------------------------------------- |
| —    | `lm-column` children containing `lm-card` |

Parts: `base`, `scroll`, `board`, `drop-indicator`, `status`.

CSS custom properties:

| Property                  | Description                                       |
| ------------------------- | ------------------------------------------------- |
| `--lm-kanban-gap`         | Space between columns                             |
| `--lm-kanban-column-size` | Shared column width (defaults to container-aware) |

### Behavior

- Pointer drags start from each card's built-in drag handle, use a 4 px
  threshold and show a drop indicator in the target column.
- Dragging near the left or right edge of the board auto-scrolls the horizontal
  scroller. Scrolling during a card drag keeps the preview anchored to the
  pointer and refreshes the resolved target. `Escape` cancels a card drag and
  restores the source order.
- With `reorderable`, each column header shows a second drag handle for live
  column relocation/reordering using the same `ReorderGesture` pattern as
  `lm-tabs`: moving the pointer over another column swaps it into place with
  FLIP animations for the remaining columns, including the final position, and
  horizontal auto-scroll brings off-screen columns into reach. Column counts
  and cards move together; WIP limits are preserved.
- `readonly` hides all card and column drag handles and blocks pointer,
  keyboard and API moves; card activation and column collapse remain
  available.
- Dropping over a column whose WIP limit is reached marks it blocked, rejects
  the move and announces the limit through the live region.
- The board does not mutate host data beyond moving the light-DOM card or
  column. Listen for `lm-card-move` and `lm-column-move` and collapse events to
  update and persist state.
- The board uses container queries and scrolls horizontally in narrow
  containers; columns never force page overflow.

## Accessibility

- The board renders a labeled `region`, columns render a labeled `group` and
  `role="list"` container, and cards are `role="listitem"` elements.
- Each column has one roving tab stop among enabled cards; disabled cards are
  skipped. Focus stays on the moved card after reordering.
- Keyboard: `ArrowUp`/`ArrowDown` move focus in a column, `ArrowLeft`/
  `ArrowRight` move focus across columns, `Home`/`End` jump to the first or
  last card, `Enter`/`Space` emit `lm-card-activate`, and `Alt+Arrow` moves the
  focused card within or across columns. With `reorderable`,
  `Alt+Shift+ArrowLeft`/`Alt+Shift+ArrowRight` relocates the focused column
  (from a card or column control) and keeps focus on the moved column content.
  In RTL, horizontal arrows follow the visual direction.
- Moves, WIP rejections, cancellations and column collapse/expand changes are
  announced in a polite `role="status"` live region with localized messages.
- Clicking nested controls (buttons, menus, inputs) never activates the card.
  Disabled cards are not focusable or movable and expose `aria-disabled`.
- Selected cards expose `aria-current="true"`.
- Styles use logical properties, honor `prefers-reduced-motion`, and map states
  to system colors under `forced-colors`. Copy is localized through `msg()`
  (`Tablero Kanban` and Spanish announcements in the `es` catalog).

## Customization

Compose `lm-kanban` with `lm-menu`, `lm-dialog`/`lm-drawer`, `lm-field`,
`lm-input`, `lm-select`, `lm-badge`, `lm-empty-state` and `lm-tabs` for actions,
editing, filters and alternative views.

If the family is too opinionated, build a custom board with `lm-column`,
`lm-card` and the generic `DndController` from `@lumbre-ui/core/dnd`; see the
[Kanban composition recipe](../recipes/kanban.md).

## Related

- [Column](./column.md)
- [Card](./card.md)
- [Kanban composition recipe](../recipes/kanban.md)
- [Accessibility](../accessibility.md)
