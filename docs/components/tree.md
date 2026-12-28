# Tree

Status: **experimental**.

`<lm-tree>` is a hierarchical list of `<lm-tree-item>` nodes with roving focus,
single or multiple selection, lazy expansion, row actions and inline editing.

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

## API

### `lm-tree`

| Attribute        | Property        | Type                         | Default  | Description                    |
| ---------------- | --------------- | ---------------------------- | -------- | ------------------------------ |
| `selection-mode` | `selectionMode` | `none \| single \| multiple` | `single` | Selection behavior             |
| `value`          | `value`         | `string`                     | `""`     | Selected value                 |
| `label`          | `label`         | `string`                     | `""`     | Accessible name                |
| `editable`       | `editable`      | `boolean`                    | `false`  | Enables inline editing with F2 |

Methods and properties: `select(value, selected?)`, `selectedValues`,
`startEdit(value)`, `commitEdit(label?)`, `cancelEdit()` and `editingValue`.

Events:

| Event            | Detail                      | Description                      |
| ---------------- | --------------------------- | -------------------------------- |
| `lm-change`      | `{ value, values }`         | Selection changed                |
| `lm-expand`      | `{ item, value }`           | A lazy node needs its children   |
| `lm-edit-start`  | `{ item, value, label }`    | Inline editing started           |
| `lm-edit-commit` | `{ item, value, label }`    | Enter committed the edited label |
| `lm-edit-cancel` | `{ item, value, label }`    | Escape cancelled the edited label |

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

## Behavior

- Only visible nodes participate in roving focus.
- Expanding a `has-children` node without loaded children emits `lm-expand`.
- The host appends children to the event's `item`.
- `aria-level`, `aria-expanded`, `aria-selected` and `aria-disabled` are managed
  by the tree on each item's semantic surface.
- Row actions and the inline editor do not trigger tree navigation, typeahead
  or selection. Enter commits and Escape cancels editing while respecting IME
  composition; focus returns to the row and selection/active node are kept.
- Drag and drop and checkboxes are not part of this version.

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
- Forced-colors mode maps selected rows, focus rings, the editor and disabled
  nodes to `Highlight`, `HighlightText`, `CanvasText`, `Canvas` and `GrayText`.
- Lazy-loading nodes expose their expandable state before children arrive.

## Related

- [List](./list.md)
- [Menu](./menu.md)
