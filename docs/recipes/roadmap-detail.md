# Roadmap detail recipe

Status: **guide**.

> **Implementation status:** this phase publishes the roadmap v1 contract and
> its TypeScript types from `@lumbre-ui/components/roadmap`. The
> `<lm-roadmap>` and `<lm-roadmap-item>` elements are deferred to later phases
> (see [Roadmap](../components/roadmap.md)). The composition below is the
> supported host pattern the elements will implement: the roadmap is
> presentational and emits cancelable proposals; filters, actions, detail
> overlays and persistence belong to the host.

[`lm-roadmap`](../components/roadmap.md) renders horizons, optional lanes,
cards, filters and the today marker from controlled properties. It never owns
filters state, a detail editor, votes or persistence. This recipe composes the
roadmap with `lm-input`, `lm-select`, `lm-button`, `lm-badge`, `lm-progress`,
`lm-dialog`, `lm-drawer` and `lm-popover`.

## 1. Choose the detail surface

- Use **`lm-popover`** for a compact read-only summary or a small action menu
  anchored to a card; its `presentation="auto"` becomes a sheet on mobile.
- Use **`lm-drawer`** (`placement="end"` or `placement="bottom"`) for a side or
  bottom detail panel that keeps the roadmap visible and allows quick browsing
  between initiatives.
- Use **`lm-dialog layout="task"`** for a full detail/edit form with many
  fields; it is a large surface on desktop and fullscreen on mobile with focus
  trap and Escape handling.
- Use **`lm-dialog layout="dialog"`** only for confirmation decisions such as
  discarding unsaved edits or confirming a move.

All three surfaces keep the same host model and focus rules; the roadmap
contract does not change.

## 2. One source of truth

Keep horizons, lanes, items, active filters and the open detail in the host.
The roadmap never mutates arrays or objects passed as `horizons`, `lanes` or
`items`.

```ts
import type {
  RoadmapFilter,
  RoadmapHorizon,
  RoadmapItem,
  RoadmapLane,
  RoadmapSort,
} from '@lumbre-ui/components/roadmap';

let horizons: RoadmapHorizon[] = [
  { id: 'now', label: 'Now', start: '2026-10-01', end: '2026-12-31' },
  { id: 'next', label: 'Next', start: '2027-01-01', end: '2027-03-31' },
  { id: 'later', label: 'Later' },
];

let lanes: RoadmapLane[] = [
  { id: 'product', label: 'Product' },
  { id: 'platform', label: 'Platform' },
];

let items: RoadmapItem[] = [];

let filter: RoadmapFilter = {};
let sort: RoadmapSort = { by: 'manual', direction: 'asc' };
let activeItemId: string | null = null;

const roadmap = document.querySelector('lm-roadmap')!;
roadmap.horizons = horizons;
roadmap.lanes = lanes;
roadmap.items = items;
roadmap.filter = filter;
roadmap.sort = { ...sort };
roadmap.today = '2026-12-21'; // explicit: the roadmap never reads the system clock
```

Pass the date from the host or an injected clock to keep SSR deterministic.

## 3. Toolbar filters and sorting

The toolbar lives in the `toolbar` slot. Its inputs are host controls that
update `filter` and `sort`; the roadmap only applies them to presentation and
never emits filter events.

```html
<lm-roadmap label="Product roadmap" today="2026-12-21">
  <div slot="toolbar" class="roadmap-toolbar">
    <lm-input id="roadmap-search" label="Search" type="search"></lm-input>
    <lm-select id="roadmap-status" label="Status"></lm-select>
    <lm-button id="roadmap-clear" variant="ghost">Clear</lm-button>
  </div>
</lm-roadmap>
```

```ts
const search = document.querySelector('#roadmap-search')!;
const status = document.querySelector('#roadmap-status')!;
const clear = document.querySelector('#roadmap-clear')!;

function applyFilter(next: RoadmapFilter): void {
  filter = next;
  roadmap.filter = { ...filter };
}

search.addEventListener('lm-input', (event) => {
  const query = event.detail.value.trim();
  applyFilter({ ...filter, query: query || undefined });
});

status.addEventListener('lm-change', () => {
  applyFilter({
    ...filter,
    statuses: status.value ? [status.value] : undefined,
  });
});

clear.addEventListener('click', () => {
  filter = {};
  roadmap.filter = filter;
  search.value = '';
  status.value = '';
  // Return focus to the search control after clearing filters.
  search.focus();
});
```

`lm-tabs` also works for horizontal status filters: use a host tab per status
group and map the selected tab to `filter.statuses`. When no items match, the
roadmap renders its localized empty state or the host `empty` slot, for example
an `lm-empty-state` with an action to clear filters.

## 4. Card actions and voting

`lm-roadmap-item` exposes an `actions` slot for real controls. There is no
dedicated voting API in v1; add a button with an actionable label and keep the
count in the host model or `metadata`.

```ts
roadmap.addEventListener('lm-roadmap-activate', (event) => {
  const { item } = event.detail;

  // Suppress default anchor navigation when opening an in-page detail surface.
  event.preventDefault();
  openDetail(item);
});
```

For an `actions` slot menu, open an `lm-menu` at the button position from the
host or let `lm-menu` manage its own anchor. Rendered `lm-badge` counters and
`lm-progress` bars inside custom content stay synchronized because the host
reassigns `items` after each accepted change.

## 5. Cancelable moves and reorders

Moves across horizons or lanes emit `lm-roadmap-move`; reorders inside the same
cell emit `lm-roadmap-reorder`. Both are cancelable proposals. Validate first,
then update the host model and reassign `items`:

```ts
import type { RoadmapItem, RoadmapMoveDetail } from '@lumbre-ui/components/roadmap';

function moveItem(current: RoadmapItem[], detail: RoadmapMoveDetail): RoadmapItem[] {
  return current.map((item) =>
    item.id === detail.item.id
      ? { ...item, horizonId: detail.to.horizonId, laneId: detail.to.laneId }
      : item,
  );
}

roadmap.addEventListener('lm-roadmap-move', (event) => {
  const detail = event.detail;

  if (!canMove(detail.item, detail.to)) {
    event.preventDefault(); // reverts preview, retains focus and announces rejection
    return;
  }

  items = moveItem(items, detail);
  roadmap.items = items;
});

roadmap.addEventListener('lm-roadmap-reorder', (event) => {
  const { item, cell, fromIndex, toIndex } = event.detail;

  if (!canReorder(item, cell)) {
    event.preventDefault();
    return;
  }

  items = reorderInCell(items, item.id, cell.horizonId, cell.laneId, fromIndex, toIndex);
  roadmap.items = items;
});
```

`lm-roadmap` never persists moves or reorders. After the host commits the new
`items` array, persist it in the application backend and keep the item id so the
roadmap can restore focus to the moved card.

## 6. Detail surface with overlays

Open the detail surface from `lm-roadmap-activate`. Call `preventDefault()` when
the item has an `href` and the host handles navigation or opens an in-page
surface instead.

```html
<lm-dialog id="roadmap-detail" layout="task" label="Initiative detail">
  <form id="roadmap-detail-form">
    <lm-input label="Title" name="title" required></lm-input>
    <lm-select label="Horizon" name="horizon"></lm-select>
    <lm-select label="Lane" name="lane"></lm-select>
    <lm-field label="Progress">
      <lm-progress label="Progress" value="65" show-value></lm-progress>
    </lm-field>
    <div slot="footer">
      <lm-button type="button" variant="ghost" data-action="cancel">Cancel</lm-button>
      <lm-button type="submit">Save</lm-button>
    </div>
  </form>
</lm-dialog>
```

```ts
const detail = document.querySelector('lm-dialog')!;
let trigger: HTMLElement | null = null;

function openDetail(item: RoadmapItem): void {
  activeItemId = item.id;
  trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  // Populate host-owned draft fields, then open the chosen overlay:
  detail.show();
}

detail.addEventListener('lm-close', () => {
  activeItemId = null;
  // Return focus to the card or control that opened the surface when it still exists.
  trigger?.focus();
  trigger = null;
});
```

For a read-only summary use `lm-popover`; for a persistent side panel use
`lm-drawer`. All overlays own their focus trap, Escape behavior and mobile
presentation. The roadmap does not import or depend on any overlay.

## 7. Deferred features and composition boundaries

- **Milestones** are not part of v1. Represent targets with tags or host content
  in the card default slot; a dedicated `lm-roadmap-milestone` piece is deferred.
- **Lane collapse** is deferred; v1 renders every declared lane expanded.
- **Voting/feedback** is not an API; use the item `actions` slot and persist in
  the host.
- For an entirely custom board, compose `lm-column`/`lm-card`/`lm-badge`/
  `lm-progress` directly; `lm-roadmap` and `lm-roadmap-item` remain the default
  accessible implementation with grouping, today marker, keyboard alternatives
  and mobile stacking.
- Filters and sorting stay controlled properties of `lm-roadmap`; never mutate
  the arrays passed to the component.

## Related

- [Roadmap](../components/roadmap.md)
- [Roadmap item](../components/roadmap-item.md)
- [Card](../components/card.md)
- [Dialog](../components/dialog.md)
- [Drawer](../components/drawer.md)
- [Popover](../components/popover.md)
- [Kanban recipe](./kanban.md)
