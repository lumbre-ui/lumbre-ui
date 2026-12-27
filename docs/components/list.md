# List

Status: **experimental**.

`<lm-list>` is a vertical list of `<lm-option>` elements with optional single
or multiple selection, row actions, inline editing and roving keyboard focus.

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

## API

### `lm-list`

| Attribute        | Property        | Type                         | Default | Description                         |
| ---------------- | --------------- | ---------------------------- | ------- | ----------------------------------- |
| `selection-mode` | `selectionMode` | `none \| single \| multiple` | `none`  | Selection behavior                  |
| `value`          | `value`         | `string`                     | `""`    | Selected value in single mode       |
| `label`          | `label`         | `string`                     | `""`    | Accessible list name                |
| `editable`       | `editable`      | `boolean`                    | `false` | Enables inline editing with F2      |

Methods and properties:

| Method / property           | Description                                                   |
| --------------------------- | ------------------------------------------------------------- |
| `select(value, selected?)`  | Selects or toggles an item by value                           |
| `selectedValues`            | Selected values in DOM order                                  |
| `startEdit(value)`          | Starts inline editing for an item by value                    |
| `commitEdit(label?)`        | Commits the active edit, optionally with an explicit label    |
| `cancelEdit()`              | Cancels the active edit                                       |
| `editingValue`              | Value of the item being edited, or `null`                     |

Events:

| Event            | Detail                      | Description                         |
| ---------------- | --------------------------- | ----------------------------------- |
| `lm-change`      | `{ value, values }`         | Selection changed                   |
| `lm-edit-start`  | `{ item, value, label }`    | Inline editing started              |
| `lm-edit-commit` | `{ item, value, label }`    | Enter committed the edited label    |
| `lm-edit-cancel` | `{ item, value, label }`    | Escape cancelled the edited label   |

Edit events bubble from the item and are controlled: update `item.label` or the
item's label slot in your commit handler.

Parts: `scroll` (themed scroll container) and `base` (listbox/list wrapper).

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

The `actions` slot is opt-in and renders sibling to the semantic option surface,
so real buttons or menus inside it are outside the `role="option"` subtree.
Give every repeated action button a contextual accessible name.

Parts: `base`, `item`, `media`, `content`, `actions`, `editor`.

### CSS custom properties

| Property                | Description         |
| ----------------------- | ------------------- |
| `--lm-option-min-block` | Minimum item height |
| `--lm-option-gap`       | Media/text gap      |
| `--lm-item-bg-selected` | Selected background |
| `--lm-item-bg-hover`    | Hover background    |

## Accessibility

- Selectable lists use `role="listbox"` and items expose `role="option"` on the
  semantic surface; plain lists use `role="list"` and `role="listitem"`.
- The selected or first enabled item owns the tab stop.
- Arrow keys, Home and End move focus; Enter and Space select.
- Typing a printable character jumps to the next item whose label starts with
  that text. Repeating the same character cycles through matching items and
  the buffer clears after 500 ms. Typeahead moves focus without changing the
  selection.
- Row actions live outside the option subtree and remain reachable by keyboard;
  activating them or pressing keys inside them does not select or navigate the
  list.
- When `editable` is set, F2 starts editing the focused item. Enter commits,
  Escape cancels, IME composition is respected and focus returns to the row
  without changing selection or the active item.
- The inline edit input has a localized accessible name (`Editar etiqueta` in
  Spanish) and editing events bubble from the option.
- Disabled items are skipped by keyboard navigation.
- The default accessible name is localized (`Lista` in Spanish); item labels
  come from the application.
- Option rows and scroll layout use logical properties and mirror in RTL; the
  list fills its container and stays within narrow viewports.
- Forced-colors mode keeps the list border, editor and focus states visible
  with system colors. The list has no animations or transitions, so reduced
  motion needs no override; selected, active and disabled row states come from
  `lm-option`.

## Related

- [Option](./option.md)
- [Menu](./menu.md)
