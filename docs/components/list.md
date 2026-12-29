# List

Status: **experimental**.

`<lm-list>` is a vertical list of `<lm-option>` elements with optional single
or multiple selection, row actions, inline editing, per-row drop targets,
keyed child reconciliation, roving keyboard focus and an opt-in virtual window
for large collections.

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/list';
```

## Examples

Plain list:

```html
<lm-list label="Recent files">
  <lm-option value="a">Report.pdf</lm-option>
  <lm-option value="b">Budget.xlsx</lm-option>
</lm-list>
```

Single selection:

```html
<lm-list selection-mode="single" value="inbox" label="Folders">
  <lm-option value="inbox">Inbox</lm-option>
  <lm-option value="sent">Sent</lm-option>
  <lm-option value="archive" disabled>Archive</lm-option>
</lm-list>
```

Multiple selection with media and description:

```html
<lm-list selection-mode="multiple">
  <lm-option value="ada">
    <lm-icon slot="media" name="user"></lm-icon>
    <span slot="label">Ada Lovelace</span>
    <span slot="description">Engineering</span>
  </lm-option>
</lm-list>
```

Row actions and inline editing:

```html
<lm-list id="files" selection-mode="single" editable label="Files">
  <lm-option value="report" label="Report.pdf">
    <button slot="actions" type="button" aria-label="Rename Report.pdf">Rename</button>
    <button slot="actions" type="button" aria-label="Delete Report.pdf">Delete</button>
  </lm-option>
  <lm-option value="budget" label="Budget.xlsx">
    <button slot="actions" type="button" aria-label="Rename Budget.xlsx">Rename</button>
  </lm-option>
</lm-list>
```

```ts
const files = document.querySelector('#files');
files.addEventListener('lm-edit-commit', (event) => {
  const { item, value, label } = event.detail;
  item.label = label;
  saveFilename(value, label);
});
```

Row drop targets and keyed updates:

```html
<lm-list id="drop-files" drop-targets label="Files">
  <lm-option value="report" label="Report.pdf"></lm-option>
  <lm-option value="budget" label="Budget.xlsx"></lm-option>
</lm-list>
```

```ts
const dropFiles = document.querySelector('#drop-files');
dropFiles.addEventListener('lm-drop', (event) => {
  const { item, value, position, source, dataTransfer } = event.detail;
  if (!canDropOn(value, position)) return;
  event.preventDefault();
  applyDrop({ target: value, position, source, dataTransfer });
});
```

`drop-targets` is opt-in. While a drag is over a row, the row receives
`data-drop-target` and `data-drop-position` (`before`, `after` or `inside`):
the top 25% of the row resolves to `before`, the bottom 25% to `after` and the
middle to `inside`. Disabled rows are ignored. The component never mutates its
children; `lm-drop` is cancelable so the host can accept the drop and perform
the data change. Keyboard and menu users get the same event: `Alt+ArrowUp`
requests `before`, `Alt+ArrowDown` requests `after`, `Alt+Enter` requests
`inside` on the focused row, and actions menus can call
`requestDrop(value, position, { source: 'menu' })`. Keyboard and menu requests
are announced in a polite live region.

Virtualized large list:

```html
<lm-list
  id="large-files"
  virtual
  row-height="36"
  overscan="4"
  selection-mode="single"
  editable
  drop-targets
  label="Project files"
  style="max-block-size: 22rem"
>
  <!-- keep the collection in memory and reconcile it; only the visible window
       plus overscan is mounted -->
</lm-list>
```

```ts
const files = document.querySelector('#large-files');
files.reconcile(
  filePaths.map((path) => ({
    key: path,
    update: (option) => {
      option.label = path;
      option.textContent = path.split('/').pop() ?? path;
    },
  })),
);
```

With `virtual`, the list keeps the full logical collection in memory and mounts
only the visible rows plus `overscan` rows above and below. Set a block size or
`max-block-size` on the list so the viewport is bounded; `VirtualWindowWatcher`
is used to calculate the window. Update the collection through `reconcile`
while virtualized so element identity, expansion, selection, focus and scroll
survive data changes. Actions, inline editing and drop targets work on the
mounted rows just as in the non-virtual list. See the
[file explorer and project tree recipe](../recipes/file-explorer.md).

Reconcile children by value instead of replacing the whole DOM:

```ts
const result = dropFiles.reconcile([
  { key: 'budget', update: (option) => (option.label = nextBudgetLabel) },
  { key: 'report' },
  { key: 'notes', update: (option) => (option.label = 'Notes.txt') },
]);
// result: { elements, created, reused, removed }
```

`reconcile` reuses existing `lm-option` elements when their value still exists,
so selection, active focus and scroll survive; removed options disappear and a
missing active item falls back deterministically to the selected enabled item
or the first enabled item. The low-level `reconcileKeyedChildren` and
`resolveActiveKey` helpers are exported from `@lumbre-ui/core` for custom
collections.

## API

### `lm-list`

| Attribute        | Property        | Type                         | Default | Description                         |
| ---------------- | --------------- | ---------------------------- | ------- | ----------------------------------- |
| `selection-mode` | `selectionMode` | `none \| single \| multiple` | `none`  | Selection behavior                  |
| `value`          | `value`         | `string`                     | `""`    | Selected value in single mode       |
| `label`          | `label`         | `string`                     | `""`    | Accessible list name                |
| `editable`       | `editable`      | `boolean`                    | `false` | Enables inline editing with F2      |
| `drop-targets`   | `dropTargets`   | `boolean`                    | `false` | Enables per-row drop targets        |
| `virtual`        | `virtual`       | `boolean`                    | `false` | Mounts only the visible row window  |
| `row-height`     | `rowHeight`     | `number` (px)                | `36`    | Fixed row height when virtual       |
| `overscan`       | `overscan`      | `number`                     | `4`     | Rows mounted above and below window |

Methods and properties:

| Method / property                          | Description                                                              |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| `select(value, selected?)`                 | Selects or toggles an item by value                                      |
| `selectedValues`                           | Selected values in DOM order                                             |
| `startEdit(value)`                         | Starts inline editing for an item by value                               |
| `commitEdit(label?)`                       | Commits the active edit, optionally with an explicit label               |
| `cancelEdit()`                             | Cancels the active edit                                                  |
| `editingValue`                             | Value of the item being edited, or `null`                                |
| `requestDrop(value, position, options?)`   | Emits a cancelable `lm-drop`; returns `true` when not canceled          |
| `reconcile(items)`                         | Reconciles children by key, preserving state and returning the result    |

Events:

| Event            | Detail                                                     | Description                         |
| ---------------- | ---------------------------------------------------------- | ----------------------------------- |
| `lm-change`      | `{ value, values }`                                        | Selection changed                   |
| `lm-edit-start`  | `{ item, value, label }`                                   | Inline editing started              |
| `lm-edit-commit` | `{ item, value, label }`                                   | Enter committed the edited label    |
| `lm-edit-cancel` | `{ item, value, label }`                                   | Escape cancelled the edited label   |
| `lm-drop`        | `{ item, value, position, source, dataTransfer }`          | Cancelable drop request             |

Edit events bubble from the item and are controlled: update `item.label` or the
item's label slot in your commit handler. `lm-drop` is cancelable and never
mutates the list by itself; `position` is `before | after | inside` and
`source` is `pointer | keyboard | menu | api`.

Parts: `scroll` (themed scroll container), `base` (listbox/list/grid wrapper)
and `status` (visually hidden live region for drop announcements).

### `lm-option`

`lm-option` is the shared row item used by `lm-list` and `lm-select`. The
selection state is managed by the parent.

| Attribute  | Property   | Type      | Default | Description          |
| ---------- | ---------- | --------- | ------- | -------------------- |
| `value`    | `value`    | `string`  | `""`    | Item value           |
| `label`    | `label`    | `string`  | `""`    | Accessible label     |
| `disabled` | `disabled` | `boolean` | `false` | Disables interaction |
| `selected` | `selected` | `boolean` | `false` | Selected state       |

Slots: default, `media`, `label`, `description`, `actions`.

The `actions` slot is opt-in. In a standalone option or a plain `lm-select`
list it renders sibling to the semantic option surface, outside the
`role="option"` subtree; in `lm-list` grid mode (enabled by `editable` or row
actions) the semantic surface becomes a `gridcell` that contains the label,
inline editor and actions so all controls remain accessible. Give every repeated
action button a contextual accessible name.

Parts: `base`, `item`, `media`, `content`, `actions`, `editor`.

### CSS custom properties

| Property                | Description         |
| ----------------------- | ------------------- |
| `--lm-option-min-block` | Minimum item height |
| `--lm-option-gap`       | Media/text gap      |
| `--lm-item-bg-selected` | Selected background |
| `--lm-item-bg-hover`    | Hover background    |

## Accessibility

- Selectable lists without row actions or inline editing use `role="listbox"`
  with `role="option"` on each item's semantic surface; plain lists use
  `role="list"` and `role="listitem"`.
- When `editable` is enabled, inline editing starts programmatically, or any
  item exposes row actions, the list switches to `role="grid"`: each option host
  becomes a `role="row"`, its base surface becomes a `role="gridcell"`
  containing the label, inline editor and actions, and selection state stays on
  that cell. This keeps interactive controls outside the restricted
  `listbox`/`option` ownership rules while remaining keyboard and screen-reader
  accessible.
- The selected or first enabled item owns the tab stop.
- Arrow keys, Home and End move focus; Enter and Space select.
- Typing a printable character jumps to the next item whose label starts with
  that text. Repeating the same character cycles through matching items and
  the buffer clears after 500 ms. Typeahead moves focus without changing the
  selection.
- Row actions and the inline editor are exposed inside the row's `gridcell` and
  remain reachable by keyboard; activating actions or pressing keys inside them
  does not select or navigate the list.
- When `editable` is set, F2 starts editing the focused item. Enter commits,
  Escape cancels, IME composition is respected and focus returns to the row
  without changing selection or the active item.
- The inline edit input has a localized accessible name (`Editar etiqueta` in
  Spanish) and editing events bubble from the option.
- With `drop-targets`, rows expose `data-drop-target` and `data-drop-position`
  while dragging, with before/after/inside visual indicators. Keyboard users
  request drops with `Alt+ArrowUp` (`before`), `Alt+ArrowDown` (`after`) and
  `Alt+Enter` (`inside`); menus can call `requestDrop(..., { source: 'menu' })`.
  Keyboard and menu drops announce their position and target in a polite live
  region (`Soltar antes de`, `Soltar después de`, `Soltar dentro de` in
  Spanish) so position is not conveyed by color alone.
- `reconcile` keeps existing elements, selection, active focus and scroll, and
  the active item falls back to the selected enabled item or the first enabled
  item when removed.
- With `virtual`, only the mounted window is in the light DOM; rows expose
  `aria-setsize` and `aria-posinset` so screen readers still announce the full
  collection size and position, while the roving tab stop stays on a mounted
  enabled row. Keyboard navigation, Home/End, typeahead, selection, editing,
  actions and drop targets search the full logical collection and scroll the
  window to the active row. The active item, focus and scroll position survive
  `reconcile` updates; use `reconcile` for data changes in virtual mode.
- Disabled items are skipped by keyboard navigation.
- The default accessible name is localized (`Lista` in Spanish); item labels
  come from the application.
- Option rows and scroll layout use logical properties and mirror in RTL; the
  list fills its container and stays within narrow viewports.
- Forced-colors mode keeps the list border, editor, drop indicators and focus
  states visible with system colors (`Highlight`, `Canvas`, `CanvasText`).
  Drop indicators use logical vertical positions, so RTL mirrors row content
  without changing before/after/inside. The list has no animations or
  transitions, so reduced motion needs no override; selected, active and
  disabled row states come from `lm-option`.

## Related

- [Option](./option.md)
- [Menu](./menu.md)
- [File explorer and project tree recipe](../recipes/file-explorer.md)
