# Kanban card

Status: **experimental**.

`<lm-kanban-card>` is a card inside [`lm-kanban-column`](./kanban-column.md).
It provides the surface, decorative drag handle, content and actions slots, and
reflects selected, disabled and dragging states. The board owns roving focus,
keyboard movement and activation.

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/kanban';
```

## Examples

```html
<lm-kanban-card value="task-1" label="Write release notes" selected>
  <h3>Write release notes</h3>
  <p>Cover the new chart renderers.</p>
  <lm-badge slot="actions" tone="warning">High</lm-badge>
  <button slot="actions" type="button" aria-label="Actions for Write release notes">⋯</button>
</lm-kanban-card>

<lm-kanban-card value="task-2" label="Blocked task" disabled>
  <h3>Blocked task</h3>
</lm-kanban-card>
```

## API

### Attributes and properties

`lm-kanban-card` inherits `value`, `label` and `disabled` from the shared item
contract and adds:

| Attribute  | Property   | Type      | Default | Description                                                   |
| ---------- | ---------- | --------- | ------- | ------------------------------------------------------------- |
| `value`    | `value`    | `string`  | `""`    | Stable card identifier used by events                         |
| `label`    | `label`    | `string`  | `""`    | Accessible label and announcement text; falls back to content |
| `disabled` | `disabled` | `boolean` | `false` | Prevents moving, activating and focusing the card             |
| `selected` | `selected` | `boolean` | `false` | Marks the current card and sets `aria-current="true"`         |
| `dragging` | `dragging` | `boolean` | `false` | Whether the card is being dragged; managed by `lm-kanban`     |

The `text` getter returns `label`, the card text content or `value`, matching
the shared item contract.

Slots:

| Slot      | Description                              |
| --------- | ---------------------------------------- |
| —         | Card content                             |
| `actions` | Action controls shown in the card header |

Parts: `base`, `drag-handle`, `actions`, `content`.

CSS custom properties:

| Property                   | Description                      |
| -------------------------- | -------------------------------- |
| `--lm-kanban-card-bg`      | Surface background               |
| `--lm-kanban-card-fg`      | Text color                       |
| `--lm-kanban-card-border`  | Border color                     |
| `--lm-kanban-card-padding` | Inner padding                    |
| `--lm-kanban-card-radius`  | Corner radius                    |
| `--lm-kanban-card-gap`     | Space between header and content |
| `--lm-kanban-card-shadow`  | Surface shadow                   |

## Behavior

- The card is a light-DOM element so hover/focus on slotted controls is native.
  `lm-kanban` sets `role="listitem"`, its roving `tabindex` and keyboard
  behavior; the card itself only syncs `aria-label`, `aria-disabled` and
  `aria-current` from its properties.
- The drag handle is decorative (`aria-hidden="true"`) and is the pointer drag
  target. Keyboard users move the focused card with `Alt+Arrow` keys; no
  pointer gesture is required.
- Only `actions` and other nested interactive controls (buttons, menus, inputs,
  `lm-button`, `lm-menu`, etc.) keep their normal behavior; clicking them does
  not activate the card.
- Disabled cards are skipped by roving focus, arrows and drops. They remain in
  the list as read-only items and keep `aria-disabled="true"`.

## Accessibility

- The card's accessible name uses `label` when provided, otherwise its slotted
  content. Set `label` when the content is long or contains icons so live
  announcements stay concise.
- `selected` maps to `aria-current="true"`; `disabled` maps to
  `aria-disabled="true"`.
- Keyboard activation (`Enter`/`Space`) and pointer activation emit
  `lm-card-activate` from the board; no implicit navigation is performed.
- Focus uses a visible outline and stays on the card when it is moved.
- Styles use logical properties for RTL, keep card width inside narrow
  containers, map states to system colors under `forced-colors` and have no
  motion other than the board's reduced-motion-aware FLIP animation.

## Related

- [Kanban](./kanban.md)
- [Kanban column](./kanban-column.md)
- [Card](./card.md)
- [Badge](./badge.md)
- [Accessibility](../accessibility.md)
