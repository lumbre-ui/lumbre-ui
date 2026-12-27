import { html, type PropertyValues } from 'lit';
import { createId, defineElement, LumbreElement } from '@lumbre-ui/core';
import { enableLocaleUpdates, msg } from '@lumbre-ui/core/i18n';
import type { LayoutAlign, LayoutContainer, LayoutGap, LayoutJustify } from '../layout/shared.js';
import type { LmCard } from '../card/card.js';
import { gripIcon } from '../shared/grip-icon.js';
import { columnStyles } from './column.styles.js';

/** Detail of the column collapse events. */
export interface ColumnCollapseDetail {
  /** Column value. */
  value: string;
  /** Whether the column is collapsed. */
  collapsed: boolean;
}

/**
 * Lays out its children in a vertical column with a consistent gap.
 *
 * Plain columns are presentational. Inside `lm-kanban`, or when a collection
 * label/value, WIP limit, collapse option or header/actions/empty slot is used,
 * the column renders an accessible header, card count, optional collapse
 * control and empty state around its `lm-card` children.
 *
 * @summary Vertical layout and optional collection column with header, WIP limit, collapse and empty state.
 *
 * @customElement lm-column
 *
 * @slot - Column content, normally `lm-card` elements inside `lm-kanban`.
 * @slot header - Visible and accessible column title; wins over `label`.
 * @slot actions - Header actions.
 * @slot empty - Replaces the default empty-column message.
 *
 * @part base - The column surface in collection mode.
 * @part header - The collection header row.
 * @part collapse - The collapse toggle.
 * @part drag-handle - The column drag handle when provided by `lm-kanban[reorderable]`.
 * @part heading - The title wrapper.
 * @part count - The card count indicator.
 * @part actions - The header actions wrapper.
 * @part list - The cards list.
 * @part empty - The empty-column message.
 *
 * @cssprop --lm-column-gap - Space between children. Defaults to the `gap` attribute.
 * @cssprop --lm-column-bg - Column surface background in collection mode.
 * @cssprop --lm-column-fg - Column text color in collection mode.
 * @cssprop --lm-column-border - Column border color in collection mode.
 * @cssprop --lm-column-padding - Column inner padding in collection mode.
 * @cssprop --lm-column-radius - Column corner radius in collection mode.
 *
 * @fires lm-column-collapse-request - Cancelable collapse request. `detail` has `value` and `collapsed`.
 * @fires lm-column-collapse - Emitted after the collapsed state changes. `detail` has `value` and `collapsed`.
 */
export class LmColumn extends LumbreElement {
  static styles = columnStyles;

  static properties = {
    gap: { type: String, reflect: true },
    align: { type: String, reflect: true },
    justify: { type: String, reflect: true },
    container: { type: String, reflect: true },
    value: { type: String, reflect: true },
    label: { type: String },
    wipLimit: { attribute: 'wip-limit', type: Number },
    collapsible: { type: Boolean, reflect: true },
    collapsed: { type: Boolean, reflect: true },
    dragHandle: { attribute: 'drag-handle', type: Boolean, reflect: true },
    dragging: { type: Boolean, reflect: true },
  };

  /** Space between children. */
  declare gap: LayoutGap;
  /** Cross-axis alignment of the children. */
  declare align: LayoutAlign;
  /** Main-axis distribution of the children. */
  declare justify: LayoutJustify;
  /** Size-container behavior for descendants. */
  declare container: LayoutContainer;
  /** Stable column identifier used by `lm-kanban` events. */
  declare value: string;
  /** Visible and accessible column title fallback. */
  declare label: string;
  /** Maximum number of cards allowed through kanban drops; zero or absent means no limit. */
  declare wipLimit?: number;
  /** Shows the collapse toggle in collection mode. */
  declare collapsible: boolean;
  /** Whether the collection card list is hidden. */
  declare collapsed: boolean;
  /** Shows the built-in column drag handle. `lm-kanban[reorderable]` enables it. */
  declare dragHandle: boolean;
  /** Whether the column is being dragged. Managed by `lm-kanban`. */
  declare dragging: boolean;

  private readonly listId = createId('lm-column-list');
  private observer?: MutationObserver;
  private collapsedObserved?: boolean;

  constructor() {
    super();
    this.gap = 'md';
    this.align = 'stretch';
    this.justify = 'start';
    this.container = 'inline-size';
    this.value = '';
    this.label = '';
    this.wipLimit = undefined;
    this.collapsible = false;
    this.collapsed = false;
    this.dragHandle = false;
    this.dragging = false;
    enableLocaleUpdates(this);
  }

  /** Direct `lm-card` children in DOM order. */
  get cards(): LmCard[] {
    return Array.from(this.children ?? []).filter(
      (child): child is LmCard => child.localName === 'lm-card',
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

  private get hasNamedContent(): boolean {
    return Array.from(this.children ?? []).some((child) =>
      ['header', 'actions', 'empty'].includes(child.getAttribute('slot') ?? ''),
    );
  }

  private get collection(): boolean {
    return (
      this.parentElement?.localName === 'lm-kanban' ||
      Boolean(this.label) ||
      Boolean(this.value) ||
      this.wipLimit !== undefined ||
      this.collapsible ||
      this.collapsed ||
      this.dragHandle ||
      this.dragging ||
      this.hasNamedContent
    );
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof MutationObserver !== 'undefined') {
      this.observer = new MutationObserver(() => {
        this.requestUpdate();
      });
      this.observer.observe(this, { childList: true });
    }
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.observer?.disconnect();
    this.observer = undefined;
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    this.syncCards();
    const limit = Number(this.wipLimit);
    this.toggleAttribute(
      'data-over-limit',
      Number.isFinite(limit) && limit > 0 && this.cards.length > limit,
    );
    if (this.collapsedObserved === undefined) {
      this.collapsedObserved = this.collapsed;
    } else if (this.collapsed !== this.collapsedObserved) {
      this.collapsedObserved = this.collapsed;
      this.emit('lm-column-collapse', { value: this.value, collapsed: this.collapsed });
    }
  }

  private syncCards(): void {
    if (!this.collection) return;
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
    if (!this.collection) return html`<slot @slotchange=${this.handleSlotChange}></slot>`;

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
          <span
            part="drag-handle"
            class="drag-handle"
            ?hidden=${!this.dragHandle}
            aria-hidden="true"
            >${gripIcon}</span
          >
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

defineElement('lm-column', LmColumn);

declare global {
  interface HTMLElementTagNameMap {
    'lm-column': LmColumn;
  }
}
