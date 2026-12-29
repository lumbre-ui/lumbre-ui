# File explorer and project tree recipe

Status: **guide**.

`lm-list` and `lm-tree` expose opt-in virtualization for large collections.
This recipe composes a flat file explorer with `lm-list` and a project tree
with `lm-tree`, keeping row actions, inline editing, per-row drop targets and
keyed updates while only mounting the visible window plus overscan.

## 1. When to use it

Use this recipe when one collection can contain hundreds or thousands of rows
and the host owns the data model, sorting, filtering, renaming and moves:

- Use `lm-list virtual` for a flat folder view, search results, recent files or
  a directory with a large number of siblings.
- Use `lm-tree virtual` for a project tree where folders expand lazily and
  rows have hierarchy.
- Do not virtualize small collections (a few dozen rows); plain `lm-list` and
  `lm-tree` keep the cost of a custom element per row predictable and preserve
  direct light-DOM access to every child.
- Keep the host controls, toolbar and breadcrumb outside the virtualized
  collection. `lm-list`/`lm-tree` never own file operations, persistence or
  network state.

The virtualization code is bundled with each component entry and stays inactive
until `virtual` is set. The `.size-limit.json` budgets for `lm-list` and
`lm-tree` include the opt-in window and reconciliation paths.

## 2. One source of truth

Keep a stable key per file or folder. Paths are good keys when they are unique
and stable across renames/moves; otherwise use an immutable id.

```ts
type Entry = {
  key: string;
  name: string;
  kind: 'file' | 'folder';
  parent: string | null;
  expanded?: boolean;
  children?: Entry[];
};
```

- `lm-list`/`lm-tree` do not mutate `entries`; subscribe to their events and
  apply changes to the host model.
- Give every row a stable `value`/key. `reconcile` matches existing elements by
  value, reuses their identity and state and updates only the descriptors.
- Bound the viewport with `max-block-size` (flat list) or a fixed block size
  plus `overflow: auto` (tree). A virtualized list needs a constrained scroll
  viewport so the window size is meaningful.
- Choose `row-height` to match row content: `36` (list default) or `32` (tree
  default) works for single-line names and actions. Use `overscan` (default
  `4`) to trade a few extra rows for smoother scrolling on slower devices.

```css
.file-explorer,
.project-tree {
  max-block-size: min(24rem, 60vh);
}

.project-tree {
  overflow: auto;
}
```

## 3. Flat file explorer with `lm-list`

```html
<lm-list
  id="file-explorer"
  virtual
  row-height="36"
  overscan="4"
  selection-mode="single"
  editable
  drop-targets
  label="Project files"
  class="file-explorer"
></lm-list>
```

Create rows declaratively with actions and update them through `reconcile`:

```ts
import type { LmList } from '@lumbre-ui/components/list';
import type { LmOption } from '@lumbre-ui/components/option';
import '@lumbre-ui/components/list';

const explorer = document.querySelector<LmList>('#file-explorer')!;

function renderExplorer(entries: Entry[]) {
  explorer.reconcile(
    entries.map((entry) => ({
      key: entry.key,
      create: () => {
        const option = document.createElement('lm-option') as LmOption;
        option.value = entry.key;
        option.innerHTML = `
          <span slot="label">${entry.name}</span>
          <button slot="actions" type="button" aria-label="Rename ${entry.name}">Rename</button>
          <button slot="actions" type="button" aria-label="Delete ${entry.name}">Delete</button>
        `;
        return option;
      },
      update: (option) => {
        option.label = entry.name;
        const label = option.querySelector<HTMLElement>('[slot="label"]');
        if (label) label.textContent = entry.name;
        const rename = option.querySelector<HTMLButtonElement>(
          'button[aria-label^="Rename"]',
        );
        if (rename) rename.setAttribute('aria-label', `Rename ${entry.name}`);
        const remove = option.querySelector<HTMLButtonElement>(
          'button[aria-label^="Delete"]',
        );
        if (remove) remove.setAttribute('aria-label', `Delete ${entry.name}`);
      },
    })),
  );
}

renderExplorer(files);
```

The list mounts only the visible rows and `overscan` neighbors. A 5,000-file
folder still has a small light DOM; `aria-setsize="5000"` and
`aria-posinset` on each mounted option keep screen-reader position context.

### Rename, actions and drops

```ts
explorer.addEventListener('lm-edit-commit', (event) => {
  const { value, label } = event.detail;
  renameInModel(value, label);
  renderExplorer(files);
});

explorer.addEventListener('lm-drop', (event) => {
  const { value, position, source, dataTransfer, item } = event.detail;
  if (!canMoveInto(value, position, dataTransfer)) return;
  event.preventDefault();
  moveInModel(currentDragId, value, position, source, item);
  renderExplorer(files);
});
```

- Inline editing uses F2 or `explorer.startEdit(value)`. The list switches to
  grid semantics while editable or while rows have actions, and keeps the
  editor and action buttons accessible in the mounted row.
- Row actions ignore pointer and keyboard events from the action buttons, so
  clicking Rename does not select or navigate the row.
- `drop-targets` adds `data-drop-target`/`data-drop-position` to mounted rows
  (`before | after | inside`, 25%/50%/25% vertical bands). Keyboard users use
  `Alt+ArrowUp`, `Alt+ArrowDown` and `Alt+Enter`; menus can call
  `requestDrop(value, position, { source: 'menu' })`. Drops are cancelable and
  announced in the polite live region.
- After adding or removing rows, call `explorer.reconcile(nextRows)` so the
  list preserves the active row, selection, focus and scroll position. Do not
  replace `innerHTML` during live updates; that discards element identity and
  focus.

## 4. Project tree with `lm-tree`

```html
<lm-tree
  id="project-tree"
  virtual
  row-height="32"
  overscan="4"
  selection-mode="single"
  editable
  drop-targets
  label="Project files"
  class="project-tree"
></lm-tree>
```

Virtual trees keep the full hierarchy logically and mount a flat window of
visible rows, applying indentation through logical padding while preserving
`aria-level`, `aria-expanded`, `aria-setsize` and `aria-posinset`:

```ts
import type { LmTree } from '@lumbre-ui/components/tree';
import type { LmTreeItem } from '@lumbre-ui/components/tree-item';
import '@lumbre-ui/components/tree';

const project = document.querySelector<LmTree>('#project-tree')!;

function renderTree(entries: Entry[]) {
  project.reconcile(
    entries.map((entry) => ({
      key: entry.key,
      create: () => {
        const node = document.createElement('lm-tree-item') as LmTreeItem;
        node.value = entry.key;
        node.innerHTML = `
          <span slot="label">${entry.name}</span>
          <button slot="actions" type="button" aria-label="Rename ${entry.name}">Rename</button>
        `;
        return node;
      },
      update: (node) => {
        node.label = entry.name;
        node.hasChildren = entry.kind === 'folder' && (entry.children?.length ?? 0) > 0;
        node.expanded = entry.expanded ?? false;
      },
    })),
  );
}

function renderChildren(parent: LmTreeItem, children: Entry[]) {
  project.reconcile(
    children.map((child) => ({
      key: child.key,
      update: (node) => {
        node.label = child.name;
        node.hasChildren =
          child.kind === 'folder' && (child.children?.length ?? 0) > 0;
        node.expanded = child.expanded ?? false;
      },
    })),
    parent,
  );
}
```

Load lazy folders through `reconcile(items, parent)` instead of appending
direct children while virtualized:

```ts
project.addEventListener('lm-expand', async (event) => {
  const { item, value } = event.detail;
  if (loadedFolders.has(value)) return;
  const children = await fetchChildren(value);
  loadedFolders.add(value);
  renderChildren(item, children);
});
```

Keyboard navigation, Home/End, ArrowRight expansion/entry, ArrowLeft
collapse/parent movement, roving tabindex and focus all operate on the full
logical tree and scroll the window to the active row. Actions, inline editing
and drop targets behave the same as on a plain tree; renaming a folder uses
`startEdit(value)`, which mounts and reveals the row before focusing the
editor.

## 5. Large collection updates

`reconcile` matches by value, reuses mounted and cached elements, moves only
the minimum DOM nodes and returns `{ elements, created, reused, removed }`.
When the active row disappears, it falls back deterministically to the
selected enabled row or the first enabled visible row. Selection, expanded
state, focus and scroll position survive updates:

```ts
const result = project.reconcile(
  entries.map((entry) => ({ key: entry.key })),
);
console.log(result.created, result.reused, result.removed);
```

For a virtualized collection, pass every logical row to `reconcile`; do not
mutate the list/tree children directly. Keep the active item or selected row
inside the scrolled region when possible so focus and scroll are both
preserved after a reorder.

## 6. Accessibility

- Only the mounted window is in the DOM; each row exposes `aria-setsize` and
  `aria-posinset` (plus `aria-level` and `aria-expanded` on tree rows) so the
  full collection remains readable to assistive technology.
- The roving tab stop stays on the active row when it is mounted and falls
  back to a mounted enabled row when the active row is outside the window.
  Keyboard navigation, Home/End, typeahead (lists) and expansion (trees)
  search the whole logical set and scroll the active row into view.
- Row actions are real buttons with contextual names; inline editing uses
  F2/Enter/Escape with IME composition respected; drop targets have keyboard
  and menu alternatives with live-region announcements.
- Layout uses logical properties: RTL mirrors row content, indentation and
  scrollbar side without changing `before`/`after` drop positions.
- `forced-colors` keeps focus, selected, active, disabled, drop indicators and
  the editor visible through system colors; reduced motion disables the tree
  toggle transition.
- Test desktop, tablet and mobile viewports, RTL and forced-colors with
  `expectAxeClean()`.

## 7. Server rendering and hydration

On the server, `lm-list` and `lm-tree` render their stable base and status
markup and project the declarative light-DOM rows; virtualization starts on the
client after hydration. The server output is deterministic (no viewport or
scroll reads), and the initial children stay in the document for no-JS and
first paint. Give the virtualized host a bounded block size in CSS so the
client measures a real viewport, and keep the base/scroll markup stable.

## 8. Testing checklist

- [ ] Large list/tree mounts only a bounded window plus overscan.
- [ ] Keyboard, Home/End, typeahead (list), expansion (tree) and focus reach
      off-window rows and scroll the window.
- [ ] Row actions, inline editing and drop targets work on mounted rows in
      desktop, tablet and mobile viewports.
- [ ] RTL and forced-colors keep rows, indentation, focus and drop indicators
      visible.
- [ ] `reconcile` preserves selection, expanded state, focus, active row and
      scroll, and removal falls back deterministically.
- [ ] Axe stays clean before and after scrolling, editing and dropping.
- [ ] SSR output is deterministic and hydrates without replacing shadow nodes.

## Related

- [List](../components/list.md)
- [Option](../components/option.md)
- [Tree](../components/tree.md)
- [Tree item](../components/tree-item.md)
- [Core](../core.md)
- [SSR](../ssr.md)
