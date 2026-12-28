# Tree

Status: **experimental**.

`<lm-tree>` is a hierarchical list of `<lm-tree-item>` nodes with roving focus,
single or multiple selection, lazy expansion, row actions, inline editing,
per-row drop targets, keyed child reconciliation and an opt-in virtual window
for large trees.

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/tree';
```

## Examples

```html
<lm-tree label="Files">
  <lm-tree-item value="src" label="src" expanded>
    <lm-tree-item value="index" label="index.ts"></lm-tree-item>
    <lm-tree-item value="styles" label="styles.css"></lm-tree-item>
  </lm-tree-item>
  <lm-tree-item value="readme" label="README.md"></lm-tree-item>
</lm-tree>
```

Multiple selection:

```html
<lm-tree selection-mode="multiple" label="Permissions">
  <lm-tree-item value="read" label="Read"></lm-tree-item>
  <lm-tree-item value="write" label="Write"></lm-tree-item>
</lm-tree>
```

Lazy loading:

```html
<lm-tree id="lazy-tree">
  <lm-tree-item value="remote" label="Remote" has-children></lm-tree-item>
</lm-tree>
```

```ts
const tree = document.querySelector('#lazy-tree');
tree.addEventListener('lm-expand', (event) => {
  const { item } = event.detail;
  for (const child of fetchChildren()) {
    const node = document.createElement('lm-tree-item');
    node.value = child.id;
    node.label = child.name;
    item.append(node);
  }
});
```

Row actions and inline editing:

```html
<lm-tree id="project" editable label="Project files">
  <lm-tree-item value="src" label="src" expanded>
    <button slot="actions" type="button" aria-label="Rename src">Rename</button>
    <lm-tree-item value="index" label="index.ts"></lm-tree-item>
  </lm-tree-item>
  <lm-tree-item value="readme" label="README.md">
    <button slot="actions" type="button" aria-label="Rename README.md">Rename</button>
  </lm-tree-item>
</lm-tree>
```

```ts
const project = document.querySelector('#project');
project.addEventListener('lm-edit-commit', (event) => {
  const { item, value, label } = event.detail;
  item.label = label;
  saveName(value, label);
});
```

Row drop targets and keyed updates:

```html
<lm-tree id="drop-project" drop-targets label="Project files">
  <lm-tree-item value="src" label="src" expanded>
    <lm-tree-item value="index" label="index.ts"></lm-tree-item>
  </lm-tree-item>
  <lm-tree-item value="readme" label="README.md"></lm-tree-item>
</lm-tree>
```

```ts
const dropProject = document.querySelector('#drop-project');
dropProject.addEventListener('lm-drop', (event) => {
  const { item, value, position, source, dataTransfer } = event.detail;
  if (!canDropOn(value, position)) return;
  event.preventDefault();
  applyDrop({ target: value, position, source, dataTransfer });
});
```

With `drop-targets`, each row is a drop target and displays `data-drop-target`
plus `data-drop-position`: the top 25% of the node row resolves to `before`,
the bottom 25% to `after` and the middle to `inside` (drop as a child).
Disabled nodes are ignored. `lm-drop` is cancelable and the component never
mutates the tree by itself; the host validates and updates its data. Keyboard
users request `before` with `Alt+ArrowUp`, `after` with `Alt+ArrowDown` and
`inside` with `Alt+Enter` on the focused node; actions menus can call
`requestDrop(value, position, { source: 'menu' })`. Keyboard and menu requests
announce their target and position in a polite live region.

Virtualized project tree:

```html
<lm-tree
  id="large-project"
  virtual
  row-height="32"
  overscan="4"
  selection-mode="single"
  editable
  drop-targets
  label="Project files"
  style="max-block-size: 24rem; overflow: auto"
>
  <!-- reconcile the root and each expanded folder; only visible rows mount -->
</lm-tree>
```

```ts
const project = document.querySelector('#large-project');
project.reconcile(
  projectFiles.map((file) => ({
    key: file.path,
    update: (node) => {
      node.label = file.name;
      node.hasChildren = file.isDirectory && !file.loaded;
      node.expanded = file.expanded ?? false;
    },
  })),
);

project.addEventListener('lm-expand', async (event) => {
  const { item } = event.detail;
  const children = await loadChildren(item.value);
  project.reconcile(
    children.map((child) => ({ key: child.path, update: (node) => (node.label = child.name) })),
    item,
  );
});
```

With `virtual`, only the visible window plus `overscan` rows is mounted. The
tree keeps the full logical hierarchy in memory, flattens only the mounted
window into light DOM rows, applies depth indentation through logical padding
and updates `aria-level`, `aria-expanded`, `aria-setsize` and `aria-posinset`.
Expanding or collapsing a node rebuilds the window, keyboard navigation and
focus scroll the window to the active node, and `reconcile(items, parent?)`
works for detached folders as well as the root. Use `reconcile` rather than
appending children directly when virtualized, including in `lm-expand`
handlers. Actions, inline editing and drop targets work on mounted rows. See
the [file explorer and project tree recipe](../recipes/file-explorer.md).

Reconcile nodes by value, at the root or under a specific parent, without
rebuilding the DOM:

```ts
const rootResult = dropProject.reconcile([
  { key: 'readme' },
  { key: 'src', update: (node) => (node.label = 'source') },
]);

const childResult = dropProject.reconcile(
  [
    { key: 'index', update: (node) => (node.label = 'index.ts') },
    { key: 'styles', update: (node) => (node.label = 'styles.css') },
  ],
  dropProject.querySelector('lm-tree-item[value="src"]'),
);
```

`reconcile` reuses matching `lm-tree-item` elements, preserving selection,
`expanded` state, active focus and scroll. Removing the active node falls back
deterministically to the selected enabled node or the first enabled visible
node. The low-level `reconcileKeyedChildren` and `resolveActiveKey` helpers are
exported from `@lumbre-ui/core`.

## API

### `lm-tree`

| Attribute        | Property        | Type                         | Default  | Description                    |
| ---------------- | --------------- | ---------------------------- | -------- | ------------------------------ |
| `selection-mode` | `selectionMode` | `none \| single \| multiple` | `single` | Selection behavior             |
| `value`          | `value`         | `string`                     | `""`     | Selected value                 |
| `label`          | `label`         | `string`                     | `""`     | Accessible name                |
| `editable`       | `editable`      | `boolean`                    | `false`  | Enables inline editing with F2  |
| `drop-targets`   | `dropTargets`   | `boolean`                    | `false`  | Enables per-row drop targets    |
| `virtual`        | `virtual`       | `boolean`                    | `false`  | Mounts only the visible row window |
| `row-height`     | `rowHeight`     | `number` (px)                | `32`     | Fixed row height when virtual   |
| `overscan`       | `overscan`      | `number`                     | `4`      | Rows mounted above and below window |

Methods and properties: `select(value, selected?)`, `selectedValues`,
`startEdit(value)`, `commitEdit(label?)`, `cancelEdit()`, `editingValue`,
`requestDrop(value, position, options?)` and `reconcile(items, parent?)`.
`requestDrop` emits cancelable `lm-drop` (`before | after | inside`) without
mutating; `reconcile` updates root or nested children by value key and returns
`{ elements, created, reused, removed }`.

Events:

| Event            | Detail                                                      | Description                      |
| ---------------- | ----------------------------------------------------------- | -------------------------------- |
| `lm-change`      | `{ value, values }`                                         | Selection changed                |
| `lm-expand`      | `{ item, value }`                                           | A lazy node needs its children   |
| `lm-edit-start`  | `{ item, value, label }`                                    | Inline editing started           |
| `lm-edit-commit` | `{ item, value, label }`                                    | Enter committed the edited label |
| `lm-edit-cancel` | `{ item, value, label }`                                    | Escape cancelled the edited label |
| `lm-drop`        | `{ item, value, position, source, dataTransfer }`           | Cancelable drop request          |

Parts: `base`, `status` (visually hidden live region for drop announcements),
plus the item parts below.

### `lm-tree-item`

| Attribute      | Property      | Type      | Default | Description                         |
| -------------- | ------------- | --------- | ------- | ----------------------------------- |
| `value`        | `value`       | `string`  | `""`    | Node value                          |
| `label`        | `label`       | `string`  | `""`    | Node label                          |
| `disabled`     | `disabled`    | `boolean` | `false` | Disables the node                   |
| `expanded`     | `expanded`    | `boolean` | `false` | Expanded state                      |
| `has-children` | `hasChildren` | `boolean` | `false` | Shows a toggle before children load |
| `selected`     | `selected`    | `boolean` | `false` | Selected state                      |

Slots: default (nested items), `media`, `label`, `actions`.

Parts: `base`, `item`, `row`, `toggle`, `media`, `label`, `group`, `actions`,
`editor`.

While a row is an active drop target in `lm-tree` with `drop-targets`, it
exposes `data-drop-target` and `data-drop-position` (`before`, `after` or
`inside`) and renders the before/after line or inside dashed outline.

Events: `lm-toggle` with `{ value, expanded }`; `lm-edit-start`,
`lm-edit-commit` and `lm-edit-cancel` with `{ item, value, label }`.

The `actions` slot is opt-in and renders inside the `role="treeitem"` row
surface alongside the label so its controls remain accessible; use real buttons
with contextual names. Edit commit is controlled: update `item.label` or the
label slot in your handler.

## Keyboard

- `ArrowDown` / `ArrowUp`: previous/next visible node.
- `Home` / `End`: first/last visible node.
- `ArrowRight`: expand a collapsed node or focus its first child.
- `ArrowLeft`: collapse an expanded node or focus its parent.
- `Enter` / `Space`: select the focused node.
- `F2` (when `editable`): edit the focused node inline.
- `Alt+ArrowUp` / `Alt+ArrowDown` / `Alt+Enter` (when `drop-targets`):
  request a cancelable `lm-drop` before, after or inside the focused node.

## Behavior

- Only visible nodes participate in roving focus.
- Expanding a `has-children` node without loaded children emits `lm-expand`.
- The host appends children to the event's `item`.
- `aria-level`, `aria-expanded`, `aria-selected` and `aria-disabled` are managed
  by the tree on each item's semantic surface.
- Row actions and the inline editor do not trigger tree navigation, typeahead
  or selection. Enter commits and Escape cancels editing while respecting IME
  composition; focus returns to the row and selection/active node are kept.
- With `drop-targets`, rows resolve `before`/`after`/`inside` from the pointer's
  vertical position over the node row; dropping or keyboard/menu requests emit
  cancelable `lm-drop` without changing the tree. `reconcile` updates children
  by value without rebuilding DOM, preserving selection, expansion, active
  focus and scroll, with deterministic fallback when the active node is
  removed.
- With `virtual`, only the mounted window is present in light DOM as flat row
  elements; depth is rendered through logical padding and every mounted row
  carries `aria-level`, `aria-expanded`, `aria-setsize` and `aria-posinset`.
  Arrow keys, Home/End, expand/collapse, focus and scroll continue to operate
  on the full logical tree, and mounted actions, inline editing and drop
  targets behave as in the non-virtual tree. Use `reconcile` for structural
  changes, including lazy children from `lm-expand`, while virtualized.

## Accessibility

- The tree exposes `role="tree"` and each `lm-tree-item` exposes
  `role="treeitem"` with `aria-level`, `aria-expanded` and `aria-selected` state
  managed by the parent. Row actions and the inline editor render in the
  treeitem's row surface so they remain reachable by keyboard and screen
  readers without violating `role="tree"` child ownership.
- Arrow Up/Down move the active node, Arrow Right expands or enters children,
  Arrow Left collapses or moves to the parent, and Home/End jump to the first or
  last visible node; disabled items are skipped.
- Enter and Space select in selection modes; disabled items are skipped.
- F2 starts inline editing when `editable`. The editor has a localized
  accessible name (`Editar etiqueta` in Spanish); Enter commits, Escape cancels,
  IME composition is not interrupted and focus returns to the active row.
- Lazy nodes with `has-children` announce their expandable state and emit
  `lm-expand` before loading children.
- Focus stays on the active tree item with a roving tabindex.
- The default tree name and expand/collapse toggle labels are localized through
  `msg()` (`Árbol`, `Expandir`, `Contraer` in Spanish); node labels come from the
  application.
- Row padding and nested group indentation use logical properties, so the tree
  mirrors in RTL and truncates long labels on narrow viewports.
- `prefers-reduced-motion` disables the toggle rotation transition.
- Forced-colors mode maps selected rows, focus rings, the editor, drop
  indicators and disabled nodes to `Highlight`, `HighlightText`, `CanvasText`,
  `Canvas` and `GrayText`.
- Keyboard and menu drop requests announce the target and position
  (`Soltar antes de`, `Soltar después de`, `Soltar dentro de` in Spanish) in a
  polite live region, so the drop indicator is not conveyed by color alone.
- Lazy-loading nodes expose their expandable state before children arrive.

## Related

- [List](./list.md)
- [Menu](./menu.md)
- [File explorer and project tree recipe](../recipes/file-explorer.md)
