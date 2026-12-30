# Option

Status: **experimental**.

`<lm-option>` is a rich option for `lm-select` and other listbox components. It accepts arbitrary content and adds optional semantic slots for the common media + label + description layout, plus an opt-in `actions` slot for per-row controls.

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/option';
import '@lumbre-ui/components/select';
```

## Examples

Contact selector:

```html
<lm-select label="Contact" name="contact">
  <lm-option value="ada" label="Ada Lovelace">
    <img slot="media" src="/ada.jpg" alt="" />
    <span slot="label">Ada Lovelace</span>
    <span slot="description">ada@example.com</span>
  </lm-option>
  <lm-option value="alan" label="Alan Turing">
    <img slot="media" src="/alan.jpg" alt="" />
    <span slot="label">Alan Turing</span>
    <span slot="description">alan@example.com</span>
  </lm-option>
</lm-select>
```

Arbitrary content is also valid:

```html
<lm-option value="report" label="Quarterly report">
  <strong>Quarterly report</strong>
  <span>Updated today</span>
</lm-option>
```

Row actions can be placed in the opt-in `actions` slot (in `lm-list` grid mode
they are exposed inside the row's gridcell):

```html
<lm-option value="report" label="Quarterly report">
  <button slot="actions" type="button" aria-label="Rename Quarterly report">Rename</button>
  <button slot="actions" type="button" aria-label="Delete Quarterly report">Delete</button>
</lm-option>
```

When an option is selected in `lm-select`, the trigger renders only the
option `label` unless a child with `slot="selected"` provides a different
representation. The selected content is hidden in listbox rows:

```html
<lm-option value="ada" label="Ada Lovelace">
  <span slot="label">Ada Lovelace</span>
  <span slot="description">ada@example.com</span>
  <span slot="selected"><strong>AL</strong> · ada@example.com</span>
</lm-option>
```

## API

### Attributes and properties

| Attribute  | Property   | Type      | Default | Description                                 |
| ---------- | ---------- | --------- | ------- | ------------------------------------------- |
| `value`    | `value`    | `string`  | `""`    | Value submitted or identified by the option |
| `label`    | `label`    | `string`  | `""`    | Accessible name and typeahead text          |
| `disabled` | `disabled` | `boolean` | `false` | Disables the option                         |
| `selected` | `selected` | `boolean` | `false` | Selected state, managed by the parent       |

If `label` is empty, the option uses its text content (excluding `actions`) and falls back to `value`.

Methods and properties: `editing`, `startEdit(initial?)`, `commitEdit(label?)`,
`cancelEdit()`. Inline editing emits `lm-edit-start`, `lm-edit-commit` and
`lm-edit-cancel` with `{ item, value, label }`; Enter commits, Escape cancels,
focus returns to the option and IME composition is respected.

### Slots

| Slot          | Description                                                             |
| ------------- | ----------------------------------------------------------------------- |
| default       | Arbitrary content                                                       |
| `media`       | Avatar, icon or other visual content                                    |
| `label`       | Primary text                                                            |
| `description` | Secondary text                                                          |
| `actions`     | Row action buttons outside the option subtree                           |
| `selected`    | Optional `lm-select` trigger representation; falls back to `label` text |

### Parts

| Part      | Description                   |
| --------- | ----------------------------- |
| `base`    | The item row                  |
| `item`    | The semantic option surface   |
| `media`   | The media wrapper             |
| `content` | The label and description box |
| `actions` | The row actions wrapper       |
| `editor`  | The inline edit input         |

### CSS custom properties

| Property                        | Description                              |
| ------------------------------- | ---------------------------------------- |
| `--lm-option-min-block`         | Minimum row height, `2.25rem` by default |
| `--lm-option-gap`               | Space between media and content          |
| `--lm-option-label-color`       | Primary text color                       |
| `--lm-option-description-color` | Secondary text color                     |

## Accessibility

- Set `label` whenever the visible content does not provide a clear accessible name.
- Decorative images inside `media` should use `alt=""`.
- Put interactive controls in `actions`, not the default content; the slot is a sibling of the semantic option so real buttons stay outside the `role="option"` subtree.
- Give repeated action buttons contextual accessible names, such as “Rename Report.pdf”.
- The parent listbox or menu owns the ARIA role and selected/checked state.
- When rendered inside `lm-list` with `drop-targets`, the row receives
  `data-drop-target` and `data-drop-position` (`before`, `after` or `inside`)
  while dragging; built-in before/after lines and an inside dashed outline use
  semantic tokens and map to `Highlight` in forced-colors mode.
- Media and content use logical flex order, mirroring in RTL, and labels truncate
  with ellipsis instead of overflowing narrow containers.
- Forced-colors mode keeps description text readable with `CanvasText` and the
  editor/focus states visible with `Highlight`, `Canvas` and `CanvasText`, while
  selected, active and disabled states remain distinguishable through system
  colors and opacity.
- The row has no animations or transitions, so reduced motion needs no override,
  and it contains no built-in copy beyond the editor's localized accessible name
  (`Editar etiqueta` in Spanish).

## Related

- [Select](./select.md)
- [Form controls](../form-controls.md)
