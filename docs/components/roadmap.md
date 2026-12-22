# Roadmap

Status: **experimental**.

> **Implementation status:** this phase publishes the controlled v1 contract
> and its TypeScript types from `@lumbre-ui/components/roadmap`. The
> `<lm-roadmap>` and `<lm-roadmap-item>` elements, their individual package
> entries, pure utilities, size budgets, demos, translations and wrapper
> outputs are deferred to later phases and are not yet importable. The markup,
> interaction and CSS sections below describe the target contract those
> elements will implement.

`<lm-roadmap>` is a presentational product roadmap for initiatives grouped by
horizon and optional swimlanes. It renders **horizon** columns or bands with
sticky headings, optional **lanes**, initiative cards, an optional **today**
marker on date-ranged horizons, host-controlled filters and sorting, and a
stacked mobile layout. The host owns the model, validation and persistence; the
roadmap owns grouping, layout, localized labels, focus and accessible
alternatives.

The v1 contract is deliberately explicit about boundaries:

- `horizons`, `lanes` and `items` are controlled properties; the component never
  mutates or persists them.
- Horizons are declarative and ordered. An optional inclusive `start`/`end`
  date range only positions the visual today marker; there is no continuous
  calendar scale.
- `today` is an explicit host-supplied `YYYY-MM-DD` date. The component does
  not read the system clock, so SSR and screenshots stay deterministic.
- Interactions are opt-in and cancelable. The host validates rules, updates its
  own model and reassigns `items`.
- The stacked mobile layout is the accessible alternative and keeps the same
  filters, cards, actions and events.

The presentation piece is `<lm-roadmap-item>`, also available for custom
compositions with the same contract.

## Installation

The v1 contract types are exported from the `roadmap` package entry:

```ts
import type {
  RoadmapActivateDetail,
  RoadmapCell,
  RoadmapEventMap,
  RoadmapFilter,
  RoadmapHorizon,
  RoadmapInteractionSource,
  RoadmapItem,
  RoadmapItemStatus,
  RoadmapLane,
  RoadmapMetadata,
  RoadmapMoveDetail,
  RoadmapOwner,
  RoadmapReorderDetail,
  RoadmapSort,
  RoadmapSortDirection,
  RoadmapSortField,
  RoadmapTone,
} from '@lumbre-ui/components/roadmap';
```

This entry is types-only in the current phase and does not register
`lm-roadmap` or `lm-roadmap-item`. The elements and the individual
`@lumbre-ui/components/roadmap-item` entry are deferred to later phases. When
the elements ship, importing `@lumbre-ui/components/roadmap` will register
`lm-roadmap` together with `lm-roadmap-item`.

## Examples

These examples show the target element API for the deferred elements; the
contract types above are usable now.

Basic roadmap with horizons, lanes and card data supplied through properties:

```html
<lm-roadmap
  label="Product roadmap"
  today="2026-12-21"
  interactive
></lm-roadmap>
```

```ts
import type {
  RoadmapHorizon,
  RoadmapItem,
  RoadmapLane,
} from '@lumbre-ui/components/roadmap';

const roadmap = document.querySelector('lm-roadmap');

const horizons: RoadmapHorizon[] = [
  { id: 'now', label: 'Now', start: '2026-10-01', end: '2026-12-31' },
  { id: 'next', label: 'Next', start: '2027-01-01', end: '2027-03-31' },
  { id: 'later', label: 'Later' },
];

const lanes: RoadmapLane[] = [
  { id: 'product', label: 'Product' },
  { id: 'platform', label: 'Platform' },
];

const items: RoadmapItem[] = [
  {
    id: 'accessible-roadmap',
    title: 'Accessible roadmap view',
    horizonId: 'now',
    laneId: 'product',
    progress: 65,
    status: 'in-progress',
    tags: ['accessibility', 'roadmap'],
    href: 'https://github.com/lumbre-ui/lumbre-ui/issues/375',
    owner: { id: 'ada', name: 'Ada Lovelace' },
  },
  {
    id: 'token-pipeline',
    title: 'Token pipeline hardening',
    horizonId: 'next',
    laneId: 'platform',
    progress: 0,
    status: 'planned',
    tags: ['tokens'],
    owner: { id: 'grace', name: 'Grace Hopper' },
    metadata: { epic: 'platform-4' },
  },
];

roadmap.horizons = horizons;
roadmap.lanes = lanes;
roadmap.items = items;
```

Filters and sorting are controlled display properties. Update them from the
host toolbar instead of mutating `items`:

```html
<lm-roadmap label="Product roadmap" today="2026-12-21">
  <div slot="toolbar">
    <lm-input label="Search" type="search"></lm-input>
    <lm-select label="Status"></lm-select>
  </div>
</lm-roadmap>
```

```ts
import type { RoadmapFilter, RoadmapSort } from '@lumbre-ui/components/roadmap';

const filter: RoadmapFilter = {
  query: 'accessibility',
  tags: ['roadmap'],
  statuses: ['in-progress', 'at-risk'],
  ownerIds: ['ada'],
  laneIds: ['product'],
  horizonIds: ['now', 'next'],
};

roadmap.filter = filter;
roadmap.sort = { by: 'title', direction: 'asc' } satisfies RoadmapSort;
```

Handle cancelable move, reorder and activate proposals in the host:

```ts
roadmap.addEventListener('lm-roadmap-move', (event) => {
  const { item, from, to } = event.detail;

  if (!canMove(item, from, to)) {
    event.preventDefault();
    return;
  }

  items = moveRoadmapItem(items, item.id, to);
  roadmap.items = items;
});

roadmap.addEventListener('lm-roadmap-reorder', (event) => {
  const { item, cell, fromIndex, toIndex } = event.detail;

  if (cell.horizonId === 'now' && !canReorderInNow()) {
    event.preventDefault();
    return;
  }

  items = reorderRoadmapItem(items, item.id, fromIndex, toIndex);
  roadmap.items = items;
});

roadmap.addEventListener('lm-roadmap-activate', (event) => {
  event.preventDefault();
  openItemDetail(event.detail.item);
});
```

`preventDefault()` on `lm-roadmap-move` or `lm-roadmap-reorder` rejects the
interaction: the roadmap reverts its preview, keeps focus on the source and
announces the cancellation. `preventDefault()` on `lm-roadmap-activate`
suppresses default link navigation so the host can open its detail overlay.

## API

### `lm-roadmap`

Attributes and properties:

| Attribute     | Property      | Type                            | Default                | Description                                                                  |
| ------------- | ------------- | ------------------------------- | ---------------------- | ---------------------------------------------------------------------------- |
| `label`       | `label`       | `string`                        | localized fallback     | Accessible name for the roadmap region                                       |
| `today`       | `today`       | `string \| null`                | `null`                 | Explicit `YYYY-MM-DD` date for the marker; `null` hides it                   |
| `interactive` | `interactive` | `boolean`                       | `false`                | Enables pointer, touch, keyboard and menu move/reorder interactions          |
| —             | `horizons`    | `readonly RoadmapHorizon[]`     | `[]`                   | Controlled horizon columns or bands in display order                        |
| —             | `lanes`       | `readonly RoadmapLane[]`        | `[]`                   | Controlled optional swimlanes in display order                               |
| —             | `items`       | `readonly RoadmapItem[]`        | `[]`                   | Controlled initiative cards                                                  |
| —             | `filter`      | `RoadmapFilter \| null`         | `null`                 | Controlled display filter applied without mutating `items`                   |
| —             | `sort`        | `RoadmapSort`                   | `manual` ascending     | Controlled ordering inside each cell                                         |

Read-only state:

| Member        | Type       | Description                                                          |
| ------------- | ---------- | -------------------------------------------------------------------- |
| `visibleItems` | `readonly RoadmapItem[]` | Items visible after validation, filtering and sorting     |
| `resolvedToday` | `string \| null` | Valid `YYYY-MM-DD` date used for the marker, or `null`        |

Methods:

| Method           | Description                                                           |
| ---------------- | --------------------------------------------------------------------- |
| `focusItem(id)`  | Focuses and reveals an item by id; returns `false` when unavailable   |

Events:

| Event                 | Cancelable | Detail                  | When                                                                 |
| --------------------- | ---------- | ----------------------- | -------------------------------------------------------------------- |
| `lm-roadmap-move`     | Yes        | `RoadmapMoveDetail`     | Pointer, touch, keyboard, menu or API move changes horizon or lane   |
| `lm-roadmap-reorder`  | Yes        | `RoadmapReorderDetail`  | Pointer, touch, keyboard, menu or API reorders an item inside a cell |
| `lm-roadmap-activate` | Yes        | `RoadmapActivateDetail` | A card or its title link is activated to open detail or navigate     |

Slots:

| Slot      | Description                                                                    |
| --------- | ------------------------------------------------------------------------------ |
| `toolbar` | Host-owned filter, search and sort controls above the grid                     |
| `empty`   | Replaces the default empty state when there are no visible items               |

Parts:

`base`, `toolbar`, `scroller`, `grid`, `horizon`, `horizon-header`, `today-marker`,
`lane`, `lane-header`, `cell`, `empty`, `status`.

CSS custom properties:

| Property                      | Description                                       |
| ----------------------------- | ------------------------------------------------- |
| `--lm-roadmap-gap`            | Space between horizons, lanes and cards           |
| `--lm-roadmap-bg`             | Roadmap background                                |
| `--lm-roadmap-border`         | Grid, horizon and cell borders                    |
| `--lm-roadmap-muted`          | Secondary labels and empty states                 |
| `--lm-roadmap-horizon-size`   | Minimum horizon column width in horizontal layout |
| `--lm-roadmap-lane-size`      | Lane heading width or minimum inline size         |
| `--lm-roadmap-today`          | Today marker accent                              |

### `lm-roadmap-item`

Presentational initiative card used by `lm-roadmap` and available for custom
compositions. See [Roadmap item](./roadmap-item.md) for its full API.

## Model contract

The TypeScript contract lives in
`packages/components/src/roadmap/roadmap-types.ts` and is exported from
`@lumbre-ui/components/roadmap`. All objects are read-only to the components.

### Horizons

`RoadmapHorizon` is `{ id, label, start?, end?, metadata? }`. Horizons render in
model order with stable ids. `start` and `end` are inclusive `YYYY-MM-DD` dates
used only for today marker placement. A horizon is date-ranged when both dates
are valid and `start <= end`; partial, invalid or reversed ranges keep the
horizon as a normal column without a marker. Duplicate horizon ids keep the
first declaration and later duplicates are ignored deterministically.

### Lanes

`RoadmapLane` is `{ id, label, metadata? }`. Lanes are optional and render in
model order. With no lanes, items are grouped only by horizon. With lanes
declared, items are grouped by `laneId`; an item whose `laneId` is absent or
does not match a declared lane renders in a trailing unassigned lane instead of
being discarded. Duplicate lane ids keep the first declaration.

### Items

`RoadmapItem` carries `id`, `title`, `horizonId`, optional `laneId`, optional
`progress` from `0` to `100`, optional `status`, optional `tags`, optional
`href`, optional `owner` and optional `metadata`.

| Field      | Rules                                                                                   |
| ---------- | --------------------------------------------------------------------------------------- |
| `id`       | Required stable identifier; duplicate ids keep the first item                            |
| `title`    | Required visible title and accessible name fallback                                     |
| `horizonId`| Required; items with a missing or unknown horizon are omitted from cells                |
| `laneId`   | Optional; missing or unknown values use the unassigned lane when lanes are declared     |
| `progress` | Optional finite number, clamped to `0`–`100`; omitted/non-finite hides the indicator    |
| `status`   | `planned` (default), `in-progress`, `at-risk`, `blocked` or `done`                      |
| `tags`     | Optional list of readable labels; rendered as text, never color alone                   |
| `href`     | Optional link destination; the title is a link and activation stays cancelable          |
| `owner`    | Optional `{ id?, name, href?, avatar?, metadata? }`; `name` is always visible            |
| `metadata` | Opaque `Readonly<Record<string, unknown>>` preserved untouched                          |

Invalid items (not objects, missing ids or missing horizons) are ignored
deterministically by the layout helpers. The host should validate its own
business data before assigning `items`.

### Today marker

`today` accepts a strict `YYYY-MM-DD` date. When it is `null`, empty or invalid,
no marker renders. When valid, the marker appears inside each date-ranged
horizon containing or spanning that date, positioned proportionally between
`start` and `end`. Horizons without a date range do not show a marker. Because
`today` is host-supplied, rendering is deterministic in SSR and tests; the
component never calls `new Date()` for the marker.

### Filtering and sorting

`filter` is applied without mutating `items`. Criteria combine with AND while
lists match with OR:

- `query` matches case- and diacritic-insensitively against `title`, tags and
  `owner.name`.
- `tags` keeps items containing at least one listed tag.
- `statuses` keeps items with one of the listed statuses.
- `ownerIds` keeps items whose `owner.id` matches.
- `laneIds` and `horizonIds` keep items in the listed cells.

`sort` is `{ by, direction? }` with `by` in `manual`, `title`, `status`,
`progress` or `owner`. `direction` defaults to `asc`; `manual` uses model order
and reverses it for `desc`. `title` and `owner` compare with `Intl.Collator` in
the active locale; `status` follows `planned`, `in-progress`, `at-risk`,
`blocked`, `done`; `progress` compares numerically. Missing owners or progress
sort last, and ties always preserve manual order. Filtering and sorting affect
only presentation and never emit interaction events.

### Mobile stacked view

The layout follows the inherited `data-viewport` contract and container
queries, not a `mobile` property or `@media` component layout. On desktop and
tablet the roadmap renders a horizontally scrollable grid with sticky horizon
headers and optional sticky lane headings. On `data-viewport="mobile"` or a
narrow container it stacks horizon sections vertically, keeps lane headings as
group labels, and renders the same `lm-roadmap-item` cards, toolbar, actions,
filters and interactions. Horizontal scrolling never traps keyboard focus and
the stacked view is a full semantic alternative, not a reduced feature set.

### Interactions and host ownership

Interactions are disabled unless `interactive` is set. With `interactive`:

1. An interaction computes a move or reorder proposal from the controlled
   model and sorted cell order.
2. The roadmap emits the cancelable event with `item`, cell/index details and
   `source` (`pointer`, `touch`, `keyboard` or `api`).
3. The host validates synchronously. Calling `preventDefault()` rejects it; the
   roadmap reverts the preview, keeps focus on the source item and announces
   the rejection through its polite live region.
4. Otherwise the host applies the change to its own model and reassigns
   `items`. The roadmap never persists state; it keeps focus on the item keyed
   by id and announces the result.
5. `lm-roadmap-activate` requests detail or link navigation. The host may call
   `preventDefault()` and open `lm-dialog`, `lm-drawer` or `lm-popover`; see the
   [roadmap detail recipe](../recipes/roadmap-detail.md).

Keyboard moves and reorders are available from a focused card through the card
menu or documented modifier keys, with RTL-aware arrow direction and a polite
`role="status"` live region. Escape cancels an in-progress gesture.

## Accessibility

- The roadmap renders a labeled `region` (`label` or localized fallback) and
  semantic `section` elements with headings per horizon. Optional lanes are
  labeled groups with headings. The DOM avoids a `role="grid"` without full
  keyboard support and remains readable as a list of horizon sections.
- The stacked mobile layout uses the same semantics, cards and actions; it is
  the accessible list alternative to the horizontal desktop grid and is not a
  visual-only fallback.
- Cards expose an accessible title, status text/icon, progress semantics from
  `lm-progress`, readable tags, owner name and real link/button controls. Never
  nest interactive controls inside another clickable element; the title owns
  the link and the `actions` slot owns buttons or menus.
- Status, today marker and progress never rely on color alone. Non-color cues,
  text and visible focus survive light/dark themes, `forced-colors`, text zoom
  and reduced motion.
- Focus is retained on the moved item after controlled updates, restored after
  cancellation, and returned predictably after filters or detail overlays.
  Moves, rejections, filter results and reorders are announced through a
  localized polite live region.
- Logical properties mirror lanes, sticky headers, arrows and the today marker
  in RTL. Horizontal scroll preserves start/end direction in RTL. Transitions
  respect `prefers-reduced-motion`, and the layout reflows without page
  overflow at narrow widths.
- All user-facing copy uses `msg()` with stable ids and Spanish translations in
  `xliff/es.xlf`. Formatted dates use the active locale through `Intl` only.

## Deferred

The v1 contract intentionally defers:

- **Milestones**: no `milestones` property or `lm-roadmap-milestone` piece yet;
  use tags, metadata or host content in card actions for now.
- **Lane collapse**: v1 lanes are always expanded; collapsing lanes is a later
  enhancement.
- **Voting and feedback API**: no vote count, vote event or backend. Put real
  buttons, counters or menus in the item `actions` slot and persist in the host.
- **Continuous calendar scale, exact date editing and dependencies**: those
  belong to the Gantt (#350); the roadmap only positions the `today` marker on
  declared horizon ranges.

## Related

- [Roadmap item](./roadmap-item.md)
- [Roadmap detail recipe](../recipes/roadmap-detail.md)
- [Card](./card.md)
- [Badge](./badge.md)
- [Progress](./progress.md)
- [ADR 0016 — Roadmap contract](../adr/0016-roadmap.md)
- [Accessibility](../accessibility.md)
