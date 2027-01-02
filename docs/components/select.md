# Select

Status: **experimental**.

`<lm-select>` is a form-associated select with a custom listbox, keyboard navigation and adaptive presentation. Options can be native `<option>` elements or rich `lm-option` elements; both render in a listbox that appears as an anchored popover or a bottom sheet.

## Installation

```bash
bun add @lumbre-ui/components @lumbre-ui/core lit
```

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/select';
```

## Examples

```html
<lm-select label="Plan" name="plan">
  <option value="free">Free</option>
  <option value="pro">Pro</option>
  <option value="team">Team</option>
</lm-select>
```

With placeholder and help text:

```html
<lm-select
  label="Plan"
  name="plan"
  placeholder="Choose a plan"
  help-text="You can change this later."
>
  <option value="free">Free</option>
  <option value="pro">Pro</option>
</lm-select>
```

Required and invalid:

```html
<lm-select label="Plan" name="plan" required>...</lm-select>

<lm-select label="Plan" name="plan" invalid error-message="Select a plan to continue.">
  ...
</lm-select>
```

Force a presentation:

```html
<lm-select label="Plan" presentation="sheet">...</lm-select>
```

Rich options with media and two lines:

```html
<lm-select label="Contact" name="contact">
  <lm-option value="ada" label="Ada Lovelace">
    <img slot="media" src="/ada.jpg" alt="" />
    <span slot="label">Ada Lovelace</span>
    <span slot="description">ada@example.com</span>
  </lm-option>
</lm-select>
```

By default the trigger renders the selected option's `label` text while the
listbox renders the full option content. Use `slot="selected"` to render a
different element in the trigger, such as a compact summary or key datum:

```html
<lm-select label="Contact" name="contact">
  <lm-option value="ada" label="Ada Lovelace">
    <img slot="media" src="/ada.jpg" alt="" />
    <span slot="label">Ada Lovelace</span>
    <span slot="description">ada@example.com</span>
    <span slot="selected"><strong>AL</strong> · ada@example.com</span>
  </lm-option>
</lm-select>
```

Without `slot="selected"`, the trigger falls back to the option `label`. The
selected content is not rendered in the listbox rows.

See [Option](./option.md) for the rich option API.

## API

### Attributes and properties

| Attribute       | Property       | Type                       | Default | Description                                   |
| --------------- | -------------- | -------------------------- | ------- | --------------------------------------------- |
| `size`          | `size`         | `sm \| md \| lg`           | `md`    | Control size                                  |
| `presentation`  | `presentation` | `auto \| popover \| sheet` | `auto`  | Presentation request                          |
| `name`          | `name`         | `string`                   | `""`    | Form field name                               |
| `value`         | `value`        | `string`                   | `""`    | Selected value                                |
| `label`         | `label`        | `string`                   | `""`    | Visible label                                 |
| `help-text`     | `helpText`     | `string`                   | `""`    | Help text below the trigger                   |
| `error-message` | `errorMessage` | `string`                   | `""`    | Message used when invalid                     |
| `placeholder`   | `placeholder`  | `string`                   | `""`    | Text when nothing is selected                 |
| `required`      | `required`     | `boolean`                  | `false` | Requires a selection                          |
| `disabled`      | `disabled`     | `boolean`                  | `false` | Disables interaction                          |
| `invalid`       | `invalid`      | `boolean`                  | `false` | Forces the invalid state                      |
| `open`          | `open`         | `boolean`                  | `false` | Whether the listbox is open                   |
| `aria-label`    | `ariaLabel`    | `string`                   | `""`    | Accessible name when no visible label is used |

If no `value` is set and there is no placeholder, the first enabled option is selected.

### Events

| Event       | Detail                                   | Description                        |
| ----------- | ---------------------------------------- | ---------------------------------- |
| `lm-change` | `{ value: string }`                      | Emitted when the selection changes |
| `lm-open`   | `{ presentation: 'popover' \| 'sheet' }` | Emitted when the listbox opens     |
| `lm-close`  | `{ presentation: 'popover' \| 'sheet' }` | Emitted when the listbox closes    |

### Methods

| Method                       | Description                                                  |
| ---------------------------- | ------------------------------------------------------------ |
| `focus(options?)`            | Focuses the trigger                                          |
| `blur()`                     | Blurs the trigger                                            |
| `click()`                    | Activates the trigger                                        |
| `checkValidity()`            | Validates without revealing the error                        |
| `reportValidity()`           | Validates and reveals the message                            |
| `setCustomValidity(message)` | Sets a custom error; empty clears it                         |
| `markTouched()`              | Reveals validation errors after interaction                  |
| `isDisabled`                 | Effective disabled state, including a disabled fieldset/form |
| `form`                       | Associated form, or `null`                                   |
| `validationMessage`          | Current validation message                                   |
| `resolvedPresentation`       | Effective `popover` or `sheet`                               |

### Slots

| Slot        | Description                                    |
| ----------- | ---------------------------------------------- |
| default     | Native `<option>` or rich `lm-option` elements |
| `label`     | Label content; wins over `label`               |
| `help-text` | Help content; wins over `help-text`            |

### Parts

| Part             | Description                                     |
| ---------------- | ----------------------------------------------- |
| `field`          | Label, trigger and help wrapper                 |
| `label`          | Visible label                                   |
| `required`       | Required indicator                              |
| `trigger`        | Trigger button                                  |
| `value`          | Selected label or placeholder                   |
| `listbox`        | Option list                                     |
| `option`         | An option                                       |
| `option-content` | Cloned rich option content for the listbox row  |
| `value-content`  | Cloned `slot="selected"` content in the trigger |
| `help-text`      | Help or error message                           |
| `surface`        | Floating surface                                |
| `popover`        | Anchored popover panel                          |
| `backdrop`       | Sheet backdrop                                  |
| `sheet`          | Sheet panel                                     |

### CSS custom properties

| Property                    | Description               |
| --------------------------- | ------------------------- |
| `--lm-select-height`        | Trigger height            |
| `--lm-select-option-height` | Minimum option row height |
| `--lm-select-bg`            | Trigger background        |
| `--lm-select-fg`            | Text color                |
| `--lm-select-border`        | Border color              |

## Forms

`<lm-select>` is form-associated. It submits `name=value` only when a value is selected, and implements `formResetCallback`, `formStateRestoreCallback` and `formDisabledCallback`.

Values that do not match any option are cleared rather than submitted silently. Validation covers `required` and custom errors. Invalid controls set `aria-invalid="true"` and expose the message with `aria-describedby`. Errors are announced through a persistent polite status region.

## Keyboard and accessibility

- Enter, Space or Arrow Down opens the listbox; Escape closes it and returns focus to the trigger.
- Arrow keys move the active option; Home and End jump to the edges; disabled options are skipped.
- Printable characters run typeahead over the option labels.
- The trigger uses `role="combobox"` with `aria-expanded`, `aria-controls` and `aria-activedescendant`.
- `presentation="auto"` uses a sheet on mobile and a popover otherwise.
- The sheet is a modal dialog: it traps focus, locks document scroll, closes with Escape or the backdrop and restores focus to the trigger.
- Trigger content and chevron use logical order, mirroring in RTL, and the
  popover stays inside the viewport; mobile presentation uses the sheet.
- `prefers-reduced-motion` disables trigger and chevron transitions;
  forced-colors maps borders, active/selected options and errors to
  `ButtonText`, `Highlight`, `HighlightText` and `Mark`.
- Placeholder, empty-state, required and invalid messages are localized through
  `msg()`, and disabled, invalid, rich-option and size states are covered.

## Contract

- Public: attributes, properties, methods, events, slots, parts and documented CSS properties.
- Private: shadow DOM structure, class names, ids and controllers.
- The Custom Elements Manifest is generated at `packages/components/custom-elements.json`.

## Related

- [API guidelines](../api-guidelines.md)
- [Accessibility](../accessibility.md)
- [Form controls](../form-controls.md)
- [Radio group](./radio-group.md)
