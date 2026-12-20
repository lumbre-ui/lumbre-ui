import { html, type PropertyValues } from 'lit';
import { createId, defineElement, LumbreElement } from '@lumbre-ui/core';
import { enableLocaleUpdates, msg } from '@lumbre-ui/core/i18n';
import { kanbanColumnStyles } from './kanban-column.styles.js';
import type { LmKanbanCard } from './kanban-card.js';

/** Detail of the column collapse events. */
export interface KanbanColumnCollapseDetail {
  /** Column value. */
  value: string;
  /** Whether the column is collapsed. */
  collapsed: boolean;
}

/**
 * A column inside `lm-kanban`.
 *
 * Columns group cards under an accessible title, expose a card count and an
 * optional WIP limit, act as drop targets and can collapse. Header actions and
 * empty states are supplied through slots. The collapsible state is local to
 * the column and can be vetoed with the cancelable collapse request.
 *
 * @summary Kanban column with header, WIP limit, collapse and empty state.
 *
 * @customElement lm-kanban-column
 *
 * @slot - `lm-kanban-card` children.
 * @slot header - Visible and accessible column title; wins over `label`.
 * @slot actions - Header actions.
 * @slot empty - Replaces the default empty-column message.
 *
 * @part base - The column surface.
 * @part header - The header row.
 * @part collapse - The collapse toggle.
 * @part heading - The title wrapper.
 * @part count - The card count indicator.
 * @part actions - The header actions wrapper.
 * @part list - The cards list.
 * @part empty - The empty-column message.
 *
 * @cssprop --lm-kanban-column-size - Column width; defaults to a container-responsive size.
 * @cssprop --lm-kanban-column-bg - Column background.
 * @cssprop --lm-kanban-column-fg - Column text color.
 * @cssprop --lm-kanban-column-border - Column border color.
 * @cssprop --lm-kanban-column-padding - Column inner padding.
 * @cssprop --lm-kanban-column-radius - Column corner radius.
 * @cssprop --lm-kanban-gap - Space between cards.
 *
 * @fires lm-column-collapse-request - Cancelable collapse request. `detail` has `value` and `collapsed`.
 * @fires lm-column-collapse - Emitted after the collapsed state changes. `detail` has `value` and `collapsed`.
 */
export class LmKanbanColumn extends LumbreElement {
  static styles = kanbanColumnStyles;

  static properties = {
    value: { type: String, reflect: true },
    label: { type: String },
    wipLimit: { attribute: 'wip-limit', type: Number },
    collapsible: { type: Boolean, reflect: true },
    collapsed: { type: Boolean, reflect: true },
  };

  /** Stable column identifier used by events. */
  declare value: string;
  /** Visible and accessible column title fallback. */
  declare label: string;
  /** Maximum number of cards allowed through drops; zero or absent means no limit. */
  declare wipLimit?: number;
  /** Shows the collapse toggle. */
  declare collapsible: boolean;
  /** Whether the card list is hidden. */
  declare collapsed: boolean;

  private readonly listId = createId('lm-kanban-column-list');
  private observer?: MutationObserver;
  private collapsedObserved?: boolean;

  constructor() {
    super();
    this.value = '';
    this.label = '';
    this.wipLimit = undefined;
    this.collapsible = false;
    this.collapsed = false;
    enableLocaleUpdates(this);
  }

  /** Direct card children in DOM order. */
  get cards(): LmKanbanCard[] {
    return Array.from(this.children ?? []).filter(
      (child): child is LmKanbanCard => child.localName === 'lm-kanban-card',
    );
  }

  /** Accessible column title derived from the header slot, label or localized fallback. */
  get text(): string {
    const header = Array.from(this.children ?? [])
      .filter((child) => child.getAttribute('slot') === 'header')
      .map((child) => child.textContent ?? '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    return header || this.label || msg('Column', { id: 'kanban.column.label' });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof MutationObserver !== 'undefined') {
      this.observer = new MutationObserver(() => {
        this.requestUpdate();
      });
      this.observer.observe(this, { childList: true });
    }
  }

  override disconnectedCallback(): void {
    this.observer?.disconnect();
    this.observer = undefined;
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    this.syncCards();
    this.toggleAttribute(
      'data-over-limit',
      Number.isFinite(Number(this.wipLimit)) &&
        Number(this.wipLimit) > 0 &&
        this.cards.length > Number(this.wipLimit),
    );
    if (this.collapsedObserved === undefined) {
      this.collapsedObserved = this.collapsed;
    } else if (this.collapsed !== this.collapsedObserved) {
      this.collapsedObserved = this.collapsed;
      this.emit('lm-column-collapse', { value: this.value, collapsed: this.collapsed });
    }
  }

  private syncCards(): void {
    for (const card of this.cards) {
      if (card.getAttribute('role') !== 'listitem') card.setAttribute('role', 'listitem');
    }
  }

  private readonly handleSlotChange = (): void => {
    this.syncCards();
    this.requestUpdate();
  };

  private readonly requestCollapse = (): void => {
    const collapsed = !this.collapsed;
    const event = this.emit(
      'lm-column-collapse-request',
      { value: this.value, collapsed },
      { cancelable: true },
    );
    if (!event.defaultPrevented) this.collapsed = collapsed;
  };

  private countText(): string {
    const limit = Number(this.wipLimit);
    return Number.isFinite(limit) && limit > 0
      ? `${this.cards.length}/${limit}`
      : String(this.cards.length);
  }

  private countLabel(): string {
    const count = this.cards.length;
    const limit = Number(this.wipLimit);
    const cards = msg('Cards', { id: 'kanban.column.count' });
    if (Number.isFinite(limit) && limit > 0) {
      const over =
        count > limit ? ` (${msg('over limit', { id: 'kanban.column.overLimit' })})` : '';
      return `${cards}: ${count}/${limit}${over}`;
    }
    return `${cards}: ${count}`;
  }

  protected override render() {
    const count = this.cards.length;
    const name = this.text;
    return html`
      <div part="base" class="base" role="group" aria-label=${name}>
        <div part="header" class="header">
          <button
            part="collapse"
            class="collapse"
            type="button"
            aria-expanded=${this.collapsed ? 'false' : 'true'}
            aria-controls=${this.listId}
            aria-label=${`${
              this.collapsed
                ? msg('Expand column', { id: 'kanban.column.expand' })
                : msg('Collapse column', { id: 'kanban.column.collapse' })
            }: ${name}`}
            ?hidden=${!this.collapsible}
            @click=${this.requestCollapse}
          >
            <span class="chevron" aria-hidden="true"></span>
          </button>
          <span part="heading" class="heading"
            ><slot name="header" @slotchange=${this.handleSlotChange}>${this.label}</slot></span
          >
          <span part="count" class="count">
            <span aria-hidden="true">${this.countText()}</span>
            <span class="sr-only">${this.countLabel()}</span>
          </span>
          <span part="actions" class="actions"><slot name="actions"></slot></span>
        </div>
        <div
          part="list"
          class="list"
          id=${this.listId}
          role="list"
          ?hidden=${this.collapsed}
          ?inert=${this.collapsed}
        >
          <slot @slotchange=${this.handleSlotChange}></slot>
          <div part="empty" class="empty" ?hidden=${count > 0}>
            <slot name="empty">${msg('No cards', { id: 'kanban.column.empty' })}</slot>
          </div>
        </div>
      </div>
    `;
  }
}

defineElement('lm-kanban-column', LmKanbanColumn);

declare global {
  interface HTMLElementTagNameMap {
    'lm-kanban-column': LmKanbanColumn;
  }
}
