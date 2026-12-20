# Kanban

Status: **experimental**.

`<lm-kanban>` is an accessible board of columns and cards. Columns are
`lm-kanban-column` elements and cards are `lm-kanban-card` elements; the host
renders them declaratively and owns the data model. The board coordinates
pointer and keyboard movement, roving focus, WIP limits, collapse state,
drop-target feedback and live announcements.

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/kanban';
```

For a custom board without the Kanban elements, the opt-in drag controller is
available separately:

```ts
import { KanbanDndController } from '@lumbre-ui/core/kanban';
```

## Examples

Basic board:

```html
<lm-kanban label="Project board">
  <lm-kanban-column value="todo" label="To do" collapsible>
    <lm-kanban-card value="task-1" label="Write release notes">
      <h3>Write release notes</h3>
      <p>Cover the new chart renderers.</p>
    </lm-kanban-card>
    <lm-kanban-card value="task-2" label="Review PR">
      <h3>Review PR</h3>
      <p>Check keyboard navigation and axe.</p>
    </lm-kanban-card>
  </lm-kanban-column>
  <lm-kanban-column value="doing" label="In progress" wip-limit="2">
    <lm-kanban-card value="task-3" label="Fix focus ring">
      <h3>Fix focus ring</h3>
    </lm-kanban-card>
  </lm-kanban-column>
  <lm-kanban-column value="done" label="Done"></lm-kanban-column>
</lm-kanban>
```

Card actions with the existing primitives:

```html
<lm-kanban-card value="task-1" label="Write release notes">
  <h3>Write release notes</h3>
  <lm-badge slot="actions" tone="warning">High</lm-badge>
  <button slot="actions" type="button" aria-label="Actions for Write release notes">⋯</button>
</lm-kanban-card>
```

The application opens edit dialogs with `lm-dialog`/`lm-drawer`, menu actions
with `lm-menu` (`show({ x, y })` opens a context menu at a point) and filters
with `lm-input` + host state. Persist the model in the host by listening to
`lm-card-move` and column collapse events.

## API

### `lm-kanban`

| Attribute | Property | Type     | Default | Description           |
| --------- | -------- | -------- | ------- | --------------------- |
| `label`   | `label`  | `string` | `""`    | Accessible board name |

Getters:

| Member    | Description                        |
| --------- | ---------------------------------- |
| `columns` | Direct `lm-kanban-column` children |
| `cards`   | Cards of every column in DOM order |

Methods:

| Method                            | Description                                                                                                 |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `moveCard(value, column, index?)` | Moves a card through the same events, WIP check and focus rules as user moves. Returns `true` when applied. |
| `focusCard(value)`                | Focuses and reveals an enabled card. Returns `false` when unavailable.                                      |

Events:

| Event                 | Cancelable | Detail                                            |
| --------------------- | ---------- | ------------------------------------------------- |
| `lm-before-card-move` | Yes        | `{ value, from, to, source }` before the DOM move |
| `lm-card-move`        | No         | `{ value, from, to, source }` after the DOM move  |
| `lm-card-activate`    | No         | `{ value, column }` when a card is activated      |

`from` and `to` are `{ column, index }`; `source` is `pointer`, `keyboard` or
`api`. Canceling `lm-before-card-move` leaves the card in its original
position and focus is preserved.

Slots:

| Slot | Description                 |
| ---- | --------------------------- |
| —    | `lm-kanban-column` children |

Parts: `base`, `scroll`, `board`, `drop-indicator`, `status`.

CSS custom properties:

| Property                  | Description                                  |
| ------------------------- | -------------------------------------------- |
| `--lm-kanban-gap`         | Space between columns                        |
| `--lm-kanban-column-size` | Shared column width (see `lm-kanban-column`) |

### Behavior

- Pointer drags start from each card's drag handle, use a 4 px threshold and
  show a drop indicator in the target column.
- Dragging near the left or right edge of the board auto-scrolls the horizontal
  scroller. `Escape` cancels a drag and restores the source order.
- Dropping over a column whose WIP limit is reached marks it blocked, rejects
  the move and announces the limit through the live region.
- The board does not mutate host data beyond moving the light-DOM card. Listen
  for `lm-card-move` and `lm-column-collapse` to update and persist state.
- The board uses container queries and scrolls horizontally in narrow
  containers; columns never force page overflow.

## Accessibility

- The board renders a labeled `region`, columns are labeled `group`s, cards
  live in `role="list"` containers as `role="listitem"` elements.
- Each column has one roving tab stop among enabled cards; disabled cards are
  skipped. Focus stays on the moved card after reordering.
- Keyboard: `ArrowUp`/`ArrowDown` move focus in a column, `ArrowLeft`/
  `ArrowRight` move focus across columns, `Home`/`End` jump to the first or
  last card, `Enter`/`Space` emit `lm-card-activate`, and `Alt+Arrow` moves the
  focused card within or across columns. In RTL, horizontal arrows follow the
  visual direction.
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

If the family is too opinionated, build a custom board on `lm-column` and
`lm-card` using `KanbanDndController` from `@lumbre-ui/core/kanban`; see the
[Kanban composition recipe](../recipes/kanban.md).

## Related

- [Kanban column](./kanban-column.md)
- [Kanban card](./kanban-card.md)
- [Kanban composition recipe](../recipes/kanban.md)
- [Card](./card.md)
- [Accessibility](../accessibility.md)
