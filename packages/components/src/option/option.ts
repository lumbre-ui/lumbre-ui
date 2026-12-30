import { defineElement, LumbreItemElement } from '@lumbre-ui/core';
import { msg } from '@lumbre-ui/core/i18n';
import { optionStyles } from './option.styles.js';

/**
 * A rich option for `lm-select`, `lm-list` and other listbox components.
 *
 * The default slot accepts arbitrary content. The named slots are optional
 * semantic hints for the common media + label + description layout. The
 * `actions` slot hosts per-row controls; in `lm-list` grid mode they render
 * inside the row's gridcell surface. Selection state is managed by the parent
 * component.
 *
 * @summary Rich selectable option with arbitrary content.
 *
 * @customElement lm-option
 *
 * @slot - Arbitrary option content.
 * @slot media - Optional visual content such as an avatar or icon.
 * @slot label - Primary text.
 * @slot description - Secondary text.
 * @slot actions - Optional row actions such as rename or delete buttons.
 * @slot selected - Optional representation used by `lm-select` in the trigger when selected. Falls back to `label` text.
 *
 * @part base - The item row.
 * @part item - The semantic option surface.
 * @part media - The media wrapper.
 * @part content - The label and description wrapper.
 * @part actions - The row actions wrapper.
 * @part editor - The inline edit input.
 *
 * @cssprop --lm-option-min-block - Minimum row height (2.25rem by default).
 * @cssprop --lm-option-gap - Space between media and content.
 * @cssprop --lm-option-label-color - Primary text color.
 * @cssprop --lm-option-description-color - Secondary text color.
 *
 * @fires lm-edit-start - Inline editing started. `detail` has `item`, `value` and `label`.
 * @fires lm-edit-commit - Inline editing committed. `detail` has `item`, `value` and `label`.
 * @fires lm-edit-cancel - Inline editing cancelled. `detail` has `item`, `value` and `label`.
 */
export class LmOption extends LumbreItemElement {
  static styles = optionStyles;

  static properties = {
    ...LumbreItemElement.properties,
    selected: { type: Boolean, reflect: true },
  };

  /** Whether the option is selected. Managed by the parent listbox. */
  declare selected: boolean;

  constructor() {
    super();
    this.selected = false;
  }

  protected override get editAriaLabel(): string {
    return msg('Edit label', { id: 'item.edit' });
  }
}

defineElement('lm-option', LmOption);

declare global {
  interface HTMLElementTagNameMap {
    'lm-option': LmOption;
  }
}
