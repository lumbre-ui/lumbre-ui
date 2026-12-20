# Column

Status: **beta**.

`<lm-column>` lays out its children in a vertical column with a token-based gap. It is a layout primitive: it adds no semantics, so use a semantic wrapper when the group needs a heading or landmark.

It declares `container-type: inline-size`, so descendants can adjust themselves with container queries instead of media queries. Set `container="none"` to opt out when the host is a flex item that must size to its content.

Inside `lm-kanban`, or when a collection `value`, `label`, `wip-limit`, `collapsible` or `collapsed` option or a named `header`/`actions`/`empty` slot is used, the column also renders an accessible collection surface: header, card count, optional collapse toggle, empty state and list semantics for its `lm-card` children. Plain columns remain presentational.

The header chevron is opt-in per column: it appears only when the column sets `collapsible` (or `collapsible = true`). `lm-kanban` does not enable collapse automatically, so only columns marked `collapsible` show a chevron.

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/column';
```

## Examples

```html
<lm-column gap="md">
  <h2>Account</h2>
  <p>Update your profile details.</p>
  <lm-button>Save</lm-button>
</lm-column>
```

```html
<lm-column gap="lg" align="start">
  <lm-input label="Name"></lm-input>
  <lm-input label="Email" type="email"></lm-input>
</lm-column>
```

Kanban column:

```html
<lm-kanban label="Project board">
  <lm-column value="todo" label="To do" collapsible wip-limit="3">
    <lm-card value="task-1" label="Write release notes">
      <h3 slot="header">Write release notes</h3>
      <p>Cover the new renderers.</p>
    </lm-card>
  </lm-column>
</lm-kanban>
```

## API

### Attributes and properties

| Attribute     | Property      | Type                                                    | Default       | Description                                                       |
| ------------- | ------------- | ------------------------------------------------------- | ------------- | ----------------------------------------------------------------- |
| `gap`         | `gap`         | `none \| xs \| sm \| md \| lg \| xl`                    | `md`          | Space between children                                            |
| `align`       | `align`       | `start \| center \| end \| stretch \| baseline`         | `stretch`     | Cross-axis alignment                                              |
| `justify`     | `justify`     | `start \| center \| end \| between \| around \| evenly` | `start`       | Main-axis distribution                                            |
| `container`   | `container`   | `inline-size \| none`                                   | `inline-size` | Size-container behavior                                           |
| `value`       | `value`       | `string`                                                | `""`          | Stable column identifier for kanban events                        |
| `label`       | `label`       | `string`                                                | `""`          | Visible and accessible title fallback                             |
| `wip-limit`   | `wipLimit`    | `number`                                                | —             | Maximum cards allowed through kanban drops                        |
| `collapsible` | `collapsible` | `boolean`                                               | `false`       | Shows the collection collapse toggle                              |
| `collapsed`   | `collapsed`   | `boolean`                                               | `false`       | Hides the collection card list                                    |
| `drag-handle` | `dragHandle`  | `boolean`                                               | `false`       | Shows the column drag handle; enabled by `lm-kanban[reorderable]` |
| `dragging`    | `dragging`    | `boolean`                                               | `false`       | Reflects pointer relocation state; managed by the board           |

Unknown layout values fall back to the defaults.

Getters:

| Member  | Description                                      |
| ------- | ------------------------------------------------ |
| `cards` | Direct `lm-card` children in DOM order           |
| `text`  | Accessible title from header slot, label or copy |

Events:

| Event                        | Cancelable | Detail                                         |
| ---------------------------- | ---------- | ---------------------------------------------- |
| `lm-column-collapse-request` | Yes        | `{ value, collapsed }`                         |
| `lm-column-collapse`         | No         | `{ value, collapsed }` after the state changes |

### Slots

| Slot        | Description                                     |
| ----------- | ----------------------------------------------- |
| _(default)_ | Column content; `lm-card` items in a board      |
| `header`    | Visible and accessible title; wins over `label` |
| `actions`   | Header actions                                  |
| `empty`     | Replaces the default empty-column message       |

### Parts

| Part          | Description            |
| ------------- | ---------------------- |
| `base`        | Collection surface     |
| `header`      | Collection header row  |
| `collapse`    | Collapse toggle        |
| `drag-handle` | Column relocation grip |
| `heading`     | Title wrapper          |
| `count`       | Card count indicator   |
| `actions`     | Header actions wrapper |
| `list`        | Collection card list   |
| `empty`       | Empty-column message   |

### CSS custom properties

| Property              | Description                             |
| --------------------- | --------------------------------------- |
| `--lm-column-gap`     | Space between children. Overrides `gap` |
| `--lm-column-bg`      | Collection surface background           |
| `--lm-column-fg`      | Collection text color                   |
| `--lm-column-border`  | Collection border color                 |
| `--lm-column-padding` | Collection inner padding                |
| `--lm-column-radius`  | Collection corner radius                |

## Responsive behavior

The host is a size container. Match the layout to its own width rather than the viewport:

```css
lm-column {
  container-type: inline-size;
}

@container (min-width: 40rem) {
  lm-column > * {
    max-inline-size: 32rem;
  }
}
```

### Size containment

`container-type: inline-size` applies inline-size containment, so the host has no intrinsic inline size. Inside a row flex container (for example a toolbar) give it `flex: 1 1 auto` or an explicit inline size. If it must shrink-wrap its content, opt out:

```html
<lm-column container="none">…</lm-column>
```

## Accessibility

- A plain column is presentational and keeps the semantics of its children. Do
  not use it to replace lists, landmarks or headings.
- In collection mode it renders a labeled `group`, a `list` for `lm-card`
  items, a count summary for assistive tech, a collapse button with
  `aria-expanded`/`aria-controls`, and an empty message. Collapsed lists become
  `hidden` and `inert`.
- `lm-kanban[reorderable]` enables `drag-handle` and shows the decorative grip
  in the header. Relocation keeps focus on the moved column content and is
  announced by the board's live region.
- Gap and alignment are visual only; reading order follows the DOM.
- Flex layout and logical inline sizing mirror in RTL and fill narrow mobile
  containers; the host adds no focus stop or role unless it is in collection
  mode.
- Collection styles use logical properties, honor `prefers-reduced-motion` for
  the chevron transition and map states to system colors in `forced-colors`.
  Copy is localized through `msg()` with Spanish in the `es` catalog.

## Related

- [Row](./row.md)
- [Grid](./grid.md)
- [Card](./card.md)
- [Kanban](./kanban.md)
- [Responsive](../responsive.md)
