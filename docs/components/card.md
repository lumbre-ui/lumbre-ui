# Card

Status: **beta**.

`<lm-card>` groups related content on a surface. It composes optional media, header, actions and footer regions around a body slot. Inside `lm-kanban`, the card also carries its value, label and kanban states (selected, disabled, dragging) and exposes the built-in drag handle.

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/card';
```

## Examples

```html
<lm-card>
  <h2 slot="header">Account</h2>
  <p>Signed in as Ada Lovelace.</p>
  <lm-badge slot="footer" tone="success">Active</lm-badge>
</lm-card>

<lm-card variant="elevated">
  <img slot="media" src="/cover.jpg" alt="Mountain trail" />
  <h3 slot="header">Weekend trail</h3>
  <p>12 km, moderate difficulty.</p>
</lm-card>
```

Kanban card:

```html
<lm-kanban label="Project board">
  <lm-column value="todo" label="To do" gap="sm">
    <lm-card value="task-1" label="Write release notes">
      <h3 slot="header">Write release notes</h3>
      <lm-badge slot="actions" tone="warning">High</lm-badge>
      <p>Cover the new renderers.</p>
    </lm-card>
  </lm-column>
</lm-kanban>
```

`lm-kanban` sets `role="listitem"`, roving `tabindex`, keyboard movement,
selected state and the drag handle on its cards. The built-in handle can also
be shown outside a board with the `drag-handle` attribute.

## API

### Attributes and properties

| Attribute     | Property     | Type                            | Default   | Description                                        |
| ------------- | ------------ | ------------------------------- | --------- | -------------------------------------------------- |
| `variant`     | `variant`    | `default \| elevated \| filled` | `default` | Surface treatment                                  |
| `value`       | `value`      | `string`                        | `""`      | Stable card identifier for `lm-kanban` events      |
| `label`       | `label`      | `string`                        | `""`      | Accessible card name fallback                      |
| `disabled`    | `disabled`   | `boolean`                       | `false`   | Disables the card in `lm-kanban`                   |
| `selected`    | `selected`   | `boolean`                       | `false`   | Marks the current card (`aria-current="true"`)     |
| `dragging`    | `dragging`   | `boolean`                       | `false`   | Reflects pointer drag state; managed by the board  |
| `drag-handle` | `dragHandle` | `boolean`                       | `false`   | Shows the built-in drag handle; enabled in a board |

Getters:

| Member | Description                                         |
| ------ | --------------------------------------------------- |
| `text` | Fallback name from `label`, text content or `value` |

### Slots

| Slot      | Description                            |
| --------- | -------------------------------------- |
| —         | The card body                          |
| `media`   | Edge-to-edge media above the body      |
| `header`  | Title or summary above the body        |
| `actions` | Optional action controls in the header |
| `footer`  | Actions or metadata below the body     |

### Parts

| Part          | Description            |
| ------------- | ---------------------- |
| `base`        | Card surface           |
| `media`       | Media region           |
| `header`      | Header region          |
| `heading`     | Header content wrapper |
| `actions`     | Header actions wrapper |
| `drag-handle` | Built-in drag handle   |
| `body`        | Body region            |
| `footer`      | Footer region          |

### CSS custom properties

| Property            | Description                                 |
| ------------------- | ------------------------------------------- |
| `--lm-card-bg`      | Surface background                          |
| `--lm-card-border`  | Border color                                |
| `--lm-card-padding` | Inner padding                               |
| `--lm-card-radius`  | Corner radius                               |
| `--lm-card-shadow`  | Surface shadow                              |
| `--lm-card-cursor`  | Pointer cursor (`lm-kanban` sets `pointer`) |

## Accessibility

- Cards add no landmark or heading semantics. Use the correct heading level inside `header` or the body.
- Provide meaningful `alt` text for `media` images, or `alt=""` when decorative.
- If the whole card is clickable, wrap it in a single link or button instead of adding click handlers to the surface.
- Footer and header actions must remain real buttons or links with keyboard
  support. Nested controls never activate the card in `lm-kanban`.
- `label` maps to `aria-label`, `disabled` to `aria-disabled` and `selected` to
  `aria-current="true"`. Drag handles are decorative and hidden from assistive
  tech; keyboard moves remain available through `Alt+Arrow`.
- Padding, borders and block sizing use logical properties, and the card fills
  its container without overflowing narrow or RTL layouts.
- Forced-colors mode maps the card, header/footer borders and kanban states to
  system colors (`CanvasText`, `Highlight`, `GrayText`); default, elevated and
  filled variants remain distinguishable without relying on shadow.
- State styles honor `prefers-reduced-motion` through the board's FLIP
  animation controls and contain no automatic transitions.

## Related

- [Table ↔ cards recipe](../recipes/table-cards.md)
- [Badge](./badge.md)
- [Divider](./divider.md)
- [Column](./column.md)
- [Kanban](./kanban.md)
- [Accessibility](../accessibility.md)
