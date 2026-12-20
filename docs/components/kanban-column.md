# Kanban column

Status: **experimental**.

`<lm-kanban-column>` is a column inside [`lm-kanban`](./kanban.md). It renders a
title, card count, optional WIP limit, header actions, collapse toggle and
empty state around its `lm-kanban-card` children. The board assigns roving
focus and role semantics to the cards.

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/kanban';
```

## Examples

```html
<lm-kanban-column value="todo" label="To do" collapsible>
  <lm-button slot="actions" size="sm" aria-label="Add card">+</lm-button>
  <lm-kanban-card value="task-1" label="Write tests">
    <p>Write tests</p>
  </lm-kanban-card>
</lm-kanban-column>

<lm-kanban-column value="blocked" label="Blocked" wip-limit="2">
  <lm-empty-state slot="empty" compact heading="Nothing blocked"></lm-empty-state>
</lm-kanban-column>
```

## API

### Attributes and properties

| Attribute     | Property      | Type      | Default | Description                                               |
| ------------- | ------------- | --------- | ------- | --------------------------------------------------------- |
| `value`       | `value`       | `string`  | `""`    | Stable column identifier used by events                   |
| `label`       | `label`       | `string`  | `""`    | Visible and accessible title fallback                     |
| `wip-limit`   | `wipLimit`    | `number`  | —       | Maximum cards accepted by drops; zero/absent is unlimited |
| `collapsible` | `collapsible` | `boolean` | `false` | Shows the collapse toggle                                 |
| `collapsed`   | `collapsed`   | `boolean` | `false` | Hides the card list                                       |

Getters:

| Member  | Description                                                        |
| ------- | ------------------------------------------------------------------ |
| `cards` | Direct `lm-kanban-card` children in DOM order                      |
| `text`  | Accessible title derived from the header slot, `label` or fallback |

Events:

| Event                        | Cancelable | Detail                                         |
| ---------------------------- | ---------- | ---------------------------------------------- |
| `lm-column-collapse-request` | Yes        | `{ value, collapsed }`                         |
| `lm-column-collapse`         | No         | `{ value, collapsed }` after the state changes |

Slots:

| Slot      | Description                                     |
| --------- | ----------------------------------------------- |
| —         | `lm-kanban-card` children                       |
| `header`  | Visible and accessible title; wins over `label` |
| `actions` | Header actions                                  |
| `empty`   | Replaces the default empty message              |

Parts: `base`, `header`, `collapse`, `heading`, `count`, `actions`, `list`,
`empty`.

CSS custom properties:

| Property                     | Description                                           |
| ---------------------------- | ----------------------------------------------------- |
| `--lm-kanban-column-size`    | Column width; defaults to a container-responsive size |
| `--lm-kanban-column-bg`      | Column background                                     |
| `--lm-kanban-column-fg`      | Column text color                                     |
| `--lm-kanban-column-border`  | Column border color                                   |
| `--lm-kanban-column-padding` | Column inner padding                                  |
| `--lm-kanban-column-radius`  | Column corner radius                                  |
| `--lm-kanban-gap`            | Space between cards                                   |

## Behavior

- The visible count shows `count/limit` when a WIP limit is set. Going over the
  limit adds `data-over-limit` to the host and changes the count styling; text
  always communicates the over-limit state without relying on color alone.
- A full column still accepts same-column reordering, but drops from another
  column are rejected and announced by `lm-kanban`.
- A collapsed column hides and makes its list inert, removes its cards from the
  roving tab order and is skipped as a drop target by pointer and keyboard
  moves.
- Collapsing emits a cancelable `lm-column-collapse-request`; preventing it
  keeps the column expanded. Changing `collapsed` emits `lm-column-collapse`.
- The default empty message comes from `msg()` (`No cards` / `Sin tarjetas` in
  Spanish). Header content and actions come from the application.

## Accessibility

- The column surface is a labeled `role="group"`; the title comes from the
  `header` slot, `label` or the localized `Column` fallback.
- The card list is a `role="list"` whose cards are `role="listitem"`.
- The collapse control uses `aria-expanded`, `aria-controls` and a localized
  label including the column title; the collapsed list is `hidden` and `inert`.
- The visible count has a visually hidden localized name (`Cards: 3/5`; in
  Spanish `Tarjetas: 3/5`, with `por encima del límite` when over limit).
- Header actions keep their native semantics and focus order.
- The header uses logical properties for RTL, truncates with ellipsis and
  adapts width through container queries. Forced-colors keeps borders, focus
  and blocked/drop states visible; reduced motion removes the chevron
  transition.

## Related

- [Kanban](./kanban.md)
- [Kanban card](./kanban-card.md)
- [Empty state](./empty-state.md)
- [Accessibility](../accessibility.md)
