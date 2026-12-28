# Tree item

Status: **experimental**.

`<lm-tree-item>` is a node inside [`lm-tree`](./tree.md). Nested `lm-tree-item` elements go in the default slot; use `has-children` for lazy nodes.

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

Lazy node:

```html
<lm-tree label="Workspace">
  <lm-tree-item value="remote" label="Remote" has-children></lm-tree-item>
</lm-tree>
```

## API

### Attributes and properties

| Attribute      | Property      | Type      | Default | Description                                       |
| -------------- | ------------- | --------- | ------- | ------------------------------------------------- |
| `value`        | `value`       | `string`  | `""`    | Value identifying the node                        |
| `label`        | `label`       | `string`  | `""`    | Node label                                        |
| `disabled`     | `disabled`    | `boolean` | `false` | Disables the node                                 |
| `expanded`     | `expanded`    | `boolean` | `false` | Whether the node is expanded                      |
| `has-children` | `hasChildren` | `boolean` | `false` | Whether the node may have children not loaded yet |
| `selected`     | `selected`    | `boolean` | `false` | Selected state, managed by `lm-tree`              |

### Events

| Event       | Description                                  |
| ----------- | -------------------------------------------- |
| `lm-toggle` | Fired when the node is expanded or collapsed |

### Slots

| Slot        | Description                    |
| ----------- | ------------------------------ |
| _(default)_ | Nested `lm-tree-item` elements |
| `label`     | Node label                     |
| `media`     | Leading media                  |

### Parts

`row`, `toggle`, `label`, `media`, `group`.

## Accessibility

- `lm-tree` assigns `role="treeitem"`, `aria-expanded` and `aria-level` and manages the roving tabindex.
- Arrow keys navigate and expand or collapse nodes; Enter and Space select.
- Lazy nodes request children with `lm-expand`.
- The toggle button exposes a localized `Expand`/`Collapse` name
  (`Expandir`/`Contraer` in Spanish); node labels are supplied by the application.
- Row padding and indentation use logical properties for RTL, and the label
  truncates with ellipsis in narrow containers.
- Inside an `lm-tree` with `drop-targets`, a row receives `data-drop-target`
  and `data-drop-position` (`before`, `after` or `inside`) while dragging, with
  before/after lines and an inside dashed outline that map to `Highlight` in
  forced-colors mode.
- Inside a virtualized `lm-tree`, mounted nodes use the configured fixed row
  height and logical depth indentation; the toggle, actions, editor and drop
  indicators stay aligned in the row while off-window nodes remain unrendered.
- `prefers-reduced-motion` removes the toggle rotation transition; forced-colors
  mode maps selected, focused and disabled states to `Highlight`,
  `HighlightText` and `GrayText`.

## Related

- [Tree](./tree.md)
- [API guidelines](../api-guidelines.md)
