# Roadmap item

Status: **experimental**.

> **Implementation status:** this phase publishes the controlled v1 contract
> and its TypeScript types from `@lumbre-ui/components/roadmap`. The
> `<lm-roadmap-item>` element, its individual package entry, size budget, demo,
> translations and wrapper output are deferred to later phases and are not yet
> importable. The markup, parts and CSS sections below describe the target
> contract the element will implement.

`<lm-roadmap-item>` is the presentational initiative card of the
[`lm-roadmap`](./roadmap.md) family. It renders one controlled `RoadmapItem`
with its title, status, progress, tags, owner and optional link, plus an
`actions` slot for real buttons or menus. `lm-roadmap` composes it inside each
horizon/lane cell; use it directly in custom compositions when the same visual
and accessible contract is needed.

## Installation

The v1 contract types, including `RoadmapItem` and `RoadmapOwner`, are exported
from the `roadmap` package entry:

```ts
import type { RoadmapItem, RoadmapOwner } from '@lumbre-ui/components/roadmap';
```

The element and the `@lumbre-ui/components/roadmap-item` entry are deferred to a
later phase. When the element ships, importing
`@lumbre-ui/components/roadmap-item` will register `lm-roadmap-item`.

## Examples

Target element API for the deferred element:

```html
<lm-roadmap-item id="roadmap-item"></lm-roadmap-item>
```

```ts
import type { RoadmapItem } from '@lumbre-ui/components/roadmap';

const item: RoadmapItem = {
  id: 'accessible-roadmap',
  title: 'Accessible roadmap view',
  horizonId: 'now',
  laneId: 'product',
  progress: 65,
  status: 'in-progress',
  tags: ['accessibility', 'roadmap'],
  href: 'https://github.com/lumbre-ui/lumbre-ui/issues/375',
  owner: { id: 'ada', name: 'Ada Lovelace', href: '/team/ada' },
  metadata: { initiativeId: 'init-42' },
};

const card = document.querySelector('lm-roadmap-item');
card.item = item;
```

Card actions and custom supplementary content:

```html
<lm-roadmap-item id="initiative">
  <lm-badge slot="actions" tone="primary">12 votes</lm-badge>
  <button slot="actions" type="button" aria-label="Actions for Accessible roadmap view">
    ⋯
  </button>
  <p>Detailed notes supplied by the host.</p>
</lm-roadmap-item>
```

The `actions` slot accepts real controls such as `lm-button`, `lm-menu` triggers
or a vote counter; the default slot adds host content below the built-in fields.
Voting is not a dedicated API in v1.

## API

### Attributes and properties

| Property | Type                  | Default | Description                             |
| -------- | --------------------- | ------- | --------------------------------------- |
| `item`   | `RoadmapItem \| null` | `null`  | Controlled initiative object to render  |

`item` is a JavaScript property, not a reflected attribute, because it is a
structured `RoadmapItem` object. The object is read-only to the element. Its
fields and validation rules are documented in the
[roadmap model contract](./roadmap.md#model-contract).

### Slots

| Slot      | Description                                                             |
| --------- | ----------------------------------------------------------------------- |
| `actions` | Card actions such as menus, buttons, links or a host vote counter       |
| default   | Optional supplementary body content below the built-in fields           |

### Parts

`base`, `header`, `title`, `link`, `status`, `progress`, `tags`, `tag`, `owner`,
`avatar`, `actions`, `body`.

### CSS custom properties

| Property                    | Description                                   |
| --------------------------- | --------------------------------------------- |
| `--lm-roadmap-item-bg`      | Card surface background                       |
| `--lm-roadmap-item-fg`      | Primary text color                            |
| `--lm-roadmap-item-muted`   | Secondary metadata text                       |
| `--lm-roadmap-item-border`  | Card border color                             |
| `--lm-roadmap-item-padding` | Inner spacing                                 |
| `--lm-roadmap-item-radius`  | Corner radius                                 |
| `--lm-roadmap-item-accent`  | Focus and status accent fallback              |

### Events

None. `lm-roadmap` owns item activation, move and reorder events and emits them
with the controlled model. Nested buttons, links or menus in `actions` keep
their own native behavior and never activate the card.

## Behavior

- When `item` is `null` or missing required fields, the element renders a
  neutral empty placeholder without throwing or reading the DOM at module scope.
- The title is the accessible name fallback. With `item.href`, the title renders
  as a single link; the rest of the card is not clickable. Without `href`,
  activation is emitted by the containing `lm-roadmap`.
- `status` renders a readable label and non-color cue using the same tone
  mapping as `lm-badge` (`planned` neutral, `in-progress` primary, `at-risk`
  warning, `blocked` danger, `done` success). `progress` renders a determinate
  progressbar only for finite values; values are clamped to `0`–`100`.
- `tags` render as text chips in model order. `owner.name` is always visible;
  optional `owner.href` wraps the name as a link and `owner.avatar` is an image
  with empty alt because the name carries the information.
- The card surface follows the anatomy and tokens of `lm-card` and the shared
  badge/progress semantics, but it is its own element so it can expose the
  roadmap-specific parts and slots above.

## Accessibility

- The title uses the heading level appropriate to its containing horizon and
  lane; standalone cards keep a neutral heading/strong title without skipping
  document levels. The card adds no landmark role.
- Status, progress, tags and owner are readable without color. Progress exposes
  `role="progressbar"` with min/max/now and an accessible label; status text is
  present alongside any icon or tone.
- Only the title is a link when `href` exists; `actions` buttons and menus are
  real focusable controls with accessible names. Interactive controls are never
  nested inside another interactive element. Clicking a nested control does not
  activate the card.
- The card uses logical properties and wraps long titles, tags and owner names
  at narrow widths, 200% text zoom and RTL. `actions` wraps predictably.
- Forced-colors mode maps surface, borders, focus and status/progress states to
  system colors. Transitions honor `prefers-reduced-motion` and carry no
  essential information.
- All built-in labels (status names, unassigned/empty fallbacks, action
  announcements) go through `msg()` with stable ids and Spanish translations.

## Related

- [Roadmap](./roadmap.md)
- [Roadmap detail recipe](../recipes/roadmap-detail.md)
- [Card](./card.md)
- [Badge](./badge.md)
- [Progress](./progress.md)
- [ADR 0016 — Roadmap contract](../adr/0016-roadmap.md)
- [Accessibility](../accessibility.md)
