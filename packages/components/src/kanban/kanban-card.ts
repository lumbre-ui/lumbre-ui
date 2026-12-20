import { html } from 'lit';
import { defineElement, LumbreItemElement } from '@lumbre-ui/core';
import { gripIcon } from '../shared/grip-icon.js';
import { kanbanCardStyles } from './kanban-card.styles.js';

/**
 * A card inside `lm-kanban-column`.
 *
 * The card is the interactive and draggable unit. The board assigns its
 * `listitem` role, roving tabindex, keyboard movement and activation; the card
 * reflects its own selected, disabled and dragging states. The card renders a
 * decorative drag handle in its shadow root and an `actions` slot for controls
 * supplied by the application.
 *
 * @summary Kanban card surface with drag handle, actions and states.
 *
 * @customElement lm-kanban-card
 *
 * @slot - Card content.
 * @slot actions - Optional action controls shown in the card header.
 *
 * @part base - The card surface.
 * @part drag-handle - The drag handle.
 * @part actions - The action controls wrapper.
 * @part content - The card content wrapper.
 *
 * @cssprop --lm-kanban-card-bg - Surface background.
 * @cssprop --lm-kanban-card-fg - Text color.
 * @cssprop --lm-kanban-card-border - Border color.
 * @cssprop --lm-kanban-card-padding - Inner padding.
 * @cssprop --lm-kanban-card-radius - Corner radius.
 * @cssprop --lm-kanban-card-gap - Space between header and content.
 * @cssprop --lm-kanban-card-shadow - Surface shadow.
 */
export class LmKanbanCard extends LumbreItemElement {
  static styles = kanbanCardStyles;

  static properties = {
    ...LumbreItemElement.properties,
    selected: { type: Boolean, reflect: true },
    dragging: { type: Boolean, reflect: true },
  };

  /** Whether the card is visually marked as the current card. */
  declare selected: boolean;
  /** Whether the card is being dragged. Managed by `lm-kanban`. */
  declare dragging: boolean;

  constructor() {
    super();
    this.selected = false;
    this.dragging = false;
  }

  protected override updated(): void {
    super.updated();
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

  protected override render() {
    return html`
      <div part="base" class="base">
        <div class="top">
          <span part="drag-handle" class="drag-handle" aria-hidden="true">${gripIcon}</span>
          <div part="actions" class="actions"><slot name="actions"></slot></div>
        </div>
        <div part="content" class="content"><slot></slot></div>
      </div>
    `;
  }
}

defineElement('lm-kanban-card', LmKanbanCard);

declare global {
  interface HTMLElementTagNameMap {
    'lm-kanban-card': LmKanbanCard;
  }
}
