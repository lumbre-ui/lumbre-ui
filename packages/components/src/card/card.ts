import { html, type PropertyValues } from 'lit';
import { defineElement, LumbreElement } from '@lumbre-ui/core';
import { gripIcon } from '../shared/grip-icon.js';
import { cardStyles } from './card.styles.js';

export type CardVariant = 'default' | 'elevated' | 'filled';

/**
 * A surface that groups related content.
 *
 * Use the default slot for the body and the optional `media`, `header`,
 * `actions` and `footer` slots for the other regions. Inside `lm-kanban`, the
 * card also exposes its `value`, `label`, `disabled`, `selected` and `dragging`
 * states and the built-in drag handle. Cards do not add heading semantics:
 * choose the right heading level inside the slotted content.
 *
 * @summary Content surface with optional media, header, actions and footer regions and kanban states.
 *
 * @customElement lm-card
 *
 * @slot - The card body.
 * @slot media - Edge-to-edge media above the body.
 * @slot header - Title or summary above the body.
 * @slot actions - Optional action controls aligned in the header.
 * @slot footer - Actions or metadata below the body.
 *
 * @part base - The card surface.
 * @part media - The media region.
 * @part header - The header region.
 * @part heading - The header content wrapper.
 * @part actions - The header actions wrapper.
 * @part drag-handle - The built-in drag handle.
 * @part body - The body region.
 * @part footer - The footer region.
 *
 * @cssprop --lm-card-bg - Surface background.
 * @cssprop --lm-card-border - Surface border color.
 * @cssprop --lm-card-padding - Inner padding.
 * @cssprop --lm-card-radius - Corner radius.
 * @cssprop --lm-card-shadow - Surface shadow.
 * @cssprop --lm-card-cursor - Pointer cursor; `lm-kanban` sets `pointer`.
 */
export class LmCard extends LumbreElement {
  static styles = cardStyles;

  static properties = {
    variant: { type: String, reflect: true },
    value: { type: String, reflect: true },
    label: { type: String },
    disabled: { type: Boolean, reflect: true },
    selected: { type: Boolean, reflect: true },
    dragging: { type: Boolean, reflect: true },
    dragHandle: { attribute: 'drag-handle', type: Boolean, reflect: true },
    hasMedia: { type: Boolean, state: true },
    hasHeader: { type: Boolean, state: true },
    hasActions: { type: Boolean, state: true },
    hasFooter: { type: Boolean, state: true },
  };

  /** Visual treatment. */
  declare variant: CardVariant;
  /** Stable card identifier used by `lm-kanban` events. */
  declare value: string;
  /** Accessible card name fallback. */
  declare label: string;
  /** Disables the card in `lm-kanban`. */
  declare disabled: boolean;
  /** Whether the card is visually marked as the current card. */
  declare selected: boolean;
  /** Whether the card is being dragged. Managed by `lm-kanban`. */
  declare dragging: boolean;
  /** Shows the built-in drag handle. `lm-kanban` enables it on its cards. */
  declare dragHandle: boolean;
  declare private hasMedia: boolean;
  declare private hasHeader: boolean;
  declare private hasActions: boolean;
  declare private hasFooter: boolean;

  constructor() {
    super();
    this.variant = 'default';
    this.value = '';
    this.label = '';
    this.disabled = false;
    this.selected = false;
    this.dragging = false;
    this.dragHandle = false;
    this.hasMedia = false;
    this.hasHeader = false;
    this.hasActions = false;
    this.hasFooter = false;
  }

  /** Text used as fallback card name. */
  get text(): string {
    const content = (this.textContent ?? '').replace(/\s+/g, ' ').trim();
    return this.label || content || this.value;
  }

  private readonly handleSlotChange = (event: Event): void => {
    const slot = event.target as HTMLSlotElement;
    const present = slot.assignedNodes({ flatten: true }).length > 0;
    if (slot.name === 'media') this.hasMedia = present;
    else if (slot.name === 'header') this.hasHeader = present;
    else if (slot.name === 'actions') this.hasActions = present;
    else if (slot.name === 'footer') this.hasFooter = present;
  };

  protected override updated(_changed: PropertyValues<this>): void {
    super.updated(_changed);
    this.syncAccessibility();
  }

  private syncAccessibility(): void {
    if (this.label) this.setAttribute('aria-label', this.label);
    else this.removeAttribute('aria-label');

    if (this.disabled) this.setAttribute('aria-disabled', 'true');
    else this.removeAttribute('aria-disabled');

    if (this.selected) this.setAttribute('aria-current', 'true');
    else this.removeAttribute('aria-current');
  }

  protected render() {
    const showHeader = this.hasHeader || this.hasActions || this.dragHandle;
    return html`
      <div
        part="base"
        class=${[
          'base',
          this.hasMedia ? 'has-media' : '',
          showHeader ? 'has-header' : '',
          this.hasFooter ? 'has-footer' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <slot name="media" part="media" class="media" @slotchange=${this.handleSlotChange}></slot>
        <div part="header" class="header">
          <div class="header-row">
            <span
              part="drag-handle"
              class="drag-handle"
              ?hidden=${!this.dragHandle}
              aria-hidden="true"
              >${gripIcon}</span
            >
            <div part="heading" class="heading">
              <slot name="header" @slotchange=${this.handleSlotChange}></slot>
            </div>
            <span part="actions" class="actions"
              ><slot name="actions" @slotchange=${this.handleSlotChange}></slot
            ></span>
          </div>
        </div>
        <div part="body" class="body"><slot></slot></div>
        <div part="footer" class="footer">
          <slot name="footer" @slotchange=${this.handleSlotChange}></slot>
        </div>
      </div>
    `;
  }
}

defineElement('lm-card', LmCard);

declare global {
  interface HTMLElementTagNameMap {
    'lm-card': LmCard;
  }
}
