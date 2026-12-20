import { html, type PropertyValues } from 'lit';
import { animateFlip, defineElement, layoutRect, LumbreElement } from '@lumbre-ui/core';
import {
  KanbanDndController,
  type KanbanDndPoint,
  type KanbanDndTarget,
} from '@lumbre-ui/core/kanban';
import { enableLocaleUpdates, msg } from '@lumbre-ui/core/i18n';
import '../scrollbar/scrollbar.js';
import type { LmScrollbar } from '../scrollbar/scrollbar.js';
import { kanbanStyles } from './kanban.styles.js';
import './kanban-column.js';
import './kanban-card.js';
import type { LmKanbanCard } from './kanban-card.js';
import type { KanbanColumnCollapseDetail, LmKanbanColumn } from './kanban-column.js';

/** Interaction that produced a card move. */
export type KanbanMoveSource = 'pointer' | 'keyboard' | 'api';

/** Column and index of a card. */
export interface KanbanCardPosition {
  /** Column value. */
  column: string;
  /** Zero-based position inside the column. */
  index: number;
}

/** Detail of the card move events. */
export interface KanbanCardMoveDetail {
  /** Moved card value. */
  value: string;
  /** Original column and index. */
  from: KanbanCardPosition;
  /** Target column and index after the move. */
  to: KanbanCardPosition;
  /** Interaction that produced the move. */
  source: KanbanMoveSource;
}

/** Detail of the card activation event. */
export interface KanbanCardActivateDetail {
  /** Activated card value. */
  value: string;
  /** Column value that contains the card. */
  column: string;
}

const INTERACTIVE_SELECTOR = [
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  'option',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
  '[role="button"]',
  '[role="menuitem"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[part~="drag-handle"]',
  '[part~="actions"]',
  '[slot="actions"]',
  'lm-button',
  'lm-menu',
  'lm-menu-item',
  'lm-input',
  'lm-select',
  'lm-textarea',
  'lm-checkbox',
  'lm-switch',
  'lm-slider',
  'lm-radio',
  'lm-radio-group',
  'lm-color-picker',
  'lm-date-picker',
  'lm-time-picker',
  'lm-date-range-picker',
  'lm-timezone-picker',
  'lm-phone-input',
  'lm-file-picker',
  'lm-dropzone',
].join(',');

/**
 * A horizontal Kanban board composed of `lm-kanban-column` and
 * `lm-kanban-card` children.
 *
 * The board coordinates pointer drag-and-drop, keyboard moves, roving focus,
 * accessible announcements and column collapse. Slots are declarative: the
 * host renders the columns and cards, and the board emits cancelable and pure
 * events so the host can update and persist its model.
 *
 * @summary Accessible Kanban board with draggable columns and cards.
 *
 * @customElement lm-kanban
 *
 * @slot - `lm-kanban-column` children.
 *
 * @part base - The board wrapper.
 * @part scroll - The horizontal scroll container.
 * @part board - The flex row of columns.
 * @part drop-indicator - The pointer drop insertion marker.
 * @part status - The polite live region.
 *
 * @cssprop --lm-kanban-gap - Space between columns.
 * @cssprop --lm-kanban-column-size - Shared column width fallback.
 *
 * @fires lm-before-card-move - Cancelable before a card moves. `detail` has `value`, `from`, `to` and `source`.
 * @fires lm-card-move - Emitted after a card moves. `detail` has `value`, `from`, `to` and `source`.
 * @fires lm-card-activate - Emitted when a card is activated. `detail` has `value` and `column`.
 */
export class LmKanban extends LumbreElement {
  static styles = kanbanStyles;

  static properties = {
    label: { type: String },
    announcement: { state: true },
  };

  /** Accessible name of the board. */
  declare label: string;
  declare private announcement: string;

  private readonly activeCards = new WeakMap<LmKanbanColumn, LmKanbanCard>();
  private dnd?: KanbanDndController;
  private observer?: MutationObserver;
  private dragCard: LmKanbanCard | null = null;
  private suppressClick = false;
  private suppressTimer?: number;

  constructor() {
    super();
    this.label = '';
    this.announcement = '';
    enableLocaleUpdates(this);
  }

  /** Direct column children in DOM order. */
  get columns(): LmKanbanColumn[] {
    return Array.from(this.children ?? []).filter(
      (child): child is LmKanbanColumn => child.localName === 'lm-kanban-column',
    );
  }

  /** Cards of every column in DOM order. */
  get cards(): LmKanbanCard[] {
    return this.columns.flatMap((column) => column.cards);
  }

  /**
   * Moves a card to a column by value. When `index` is omitted the card moves
   * to the end of the target column. Emits the same events as user moves and
   * returns whether the move was applied.
   */
  moveCard(value: string, column: string, index?: number): boolean {
    const card = this.cards.find((candidate) => candidate.value === value);
    if (!card) return false;
    const target = this.columns.find((candidate) => candidate.value === column);
    if (!target) return false;
    const sourceColumn = this.columnOf(card);
    const fallback = sourceColumn === target ? target.cards.length - 1 : target.cards.length;
    const focus =
      typeof document !== 'undefined' &&
      document.activeElement !== null &&
      this.contains(document.activeElement);
    return this.moveCardTo(card, target, index ?? fallback, 'api', focus);
  }

  /** Focuses and reveals a card by value. Returns false when it is unavailable. */
  focusCard(value: string): boolean {
    const card = this.cards.find((candidate) => candidate.value === value);
    if (!card || card.disabled) return false;
    const column = this.columnOf(card);
    if (!column || column.collapsed) return false;
    this.focusCardElement(card);
    return true;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener('click', this.handleClick);
    this.addEventListener('focusin', this.handleFocusIn);
    this.addEventListener('keydown', this.handleKeydown);
    this.addEventListener('lm-column-collapse', this.handleColumnCollapse);

    this.dnd = new KanbanDndController({
      board: this,
      columns: () => this.columns,
      cards: (column) => (column as LmKanbanColumn).cards,
      columnValue: (column) => (column as LmKanbanColumn).value,
      cardValue: (card) => (card as LmKanbanCard).value,
      handle: (card) => card.shadowRoot?.querySelector('[part~="drag-handle"]') ?? null,
      canDrag: (card, column) => {
        const item = card as LmKanbanCard;
        const target = column as LmKanbanColumn;
        return !item.disabled && !target.collapsed;
      },
      canTargetColumn: (column) => !(column as LmKanbanColumn).collapsed,
      scrollContainer: () => this.scrollViewport(),
      onDragStart: (card) => this.handleDragStart(card as LmKanbanCard),
      onDragMove: (card, event, start) => this.handleDragMove(card as LmKanbanCard, event, start),
      onTargetChange: (target) => this.handleTargetChange(target),
      onDrop: (target) => this.handleDrop(target),
      onCancel: () => this.handleCancel(),
      onDragEnd: () => this.handleDragEnd(),
    });

    if (typeof MutationObserver !== 'undefined') {
      this.observer = new MutationObserver(() => this.sync());
      this.observer.observe(this, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['disabled', 'collapsed'],
      });
    }
    this.sync();
  }

  override disconnectedCallback(): void {
    this.removeEventListener('click', this.handleClick);
    this.removeEventListener('focusin', this.handleFocusIn);
    this.removeEventListener('keydown', this.handleKeydown);
    this.removeEventListener('lm-column-collapse', this.handleColumnCollapse);
    this.observer?.disconnect();
    this.observer = undefined;
    this.dnd?.destroy();
    this.dnd = undefined;
    if (this.suppressTimer !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(this.suppressTimer);
      this.suppressTimer = undefined;
    }
    this.suppressClick = false;
    if (this.dragCard) {
      this.dragCard.dragging = false;
      this.dragCard.style.transform = '';
      this.dragCard = null;
    }
    for (const column of this.columns) {
      column.removeAttribute('data-drop-target');
      column.removeAttribute('data-drop-blocked');
    }
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    this.sync();
  }

  protected override render() {
    return html`
      <div
        part="base"
        class="base"
        role="region"
        aria-label=${this.label || msg('Kanban board', { id: 'kanban.label' })}
      >
        <lm-scrollbar part="scroll" class="scroll" .focusable=${false}>
          <div part="board" class="board">
            <slot @slotchange=${this.handleSlotChange}></slot>
          </div>
        </lm-scrollbar>
        <div part="drop-indicator" class="drop-indicator" aria-hidden="true" hidden></div>
        <div part="status" class="status" role="status" aria-live="polite" aria-atomic="true">
          ${this.announcement}
        </div>
      </div>
    `;
  }

  private scrollViewport(): HTMLElement | null {
    const scrollbar = this.renderRoot?.querySelector<LmScrollbar>('lm-scrollbar');
    return scrollbar?.shadowRoot?.querySelector<HTMLElement>('[part~="viewport"]') ?? null;
  }

  private sync(): void {
    for (const column of this.columns) {
      const cards = column.cards;
      let active = this.activeCards.get(column);
      if (!active || !cards.includes(active) || active.disabled) {
        active = cards.find((card) => !card.disabled);
        if (active) this.activeCards.set(column, active);
        else this.activeCards.delete(column);
      }
      for (const card of cards) {
        if (card.getAttribute('role') !== 'listitem') card.setAttribute('role', 'listitem');
        card.tabIndex = !column.collapsed && card === active && !card.disabled ? 0 : -1;
      }
    }
  }

  private columnOf(card: LmKanbanCard): LmKanbanColumn | null {
    const parent = card.parentElement;
    if (parent && parent.localName === 'lm-kanban-column' && parent.parentElement === this) {
      return parent as LmKanbanColumn;
    }
    return this.columns.find((column) => column.cards.includes(card)) ?? null;
  }

  private cardFromPath(path: readonly EventTarget[]): LmKanbanCard | null {
    for (const node of path) {
      if (node instanceof HTMLElement && node.localName === 'lm-kanban-card') {
        const card = node as LmKanbanCard;
        if (this.cards.includes(card)) return card;
      }
    }
    return null;
  }

  private isInteractivePath(path: readonly EventTarget[], card: LmKanbanCard): boolean {
    for (const node of path) {
      if (node === card) return false;
      if (node instanceof Element && node.matches(INTERACTIVE_SELECTOR)) return true;
    }
    return false;
  }

  private focusCardElement(card: LmKanbanCard): void {
    const column = this.columnOf(card);
    if (column) this.activeCards.set(column, card);
    this.sync();
    card.focus({ preventScroll: true });
    card.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  private emitActivate(card: LmKanbanCard, column: LmKanbanColumn): void {
    const detail: KanbanCardActivateDetail = { value: card.value, column: column.value };
    this.emit('lm-card-activate', detail);
  }

  private announce(message: string): void {
    if (!message) return;
    if (this.announcement === message) {
      this.announcement = '';
      void this.updateComplete.then(() => {
        this.announcement = message;
      });
      return;
    }
    this.announcement = message;
  }

  private readonly handleSlotChange = (): void => {
    this.sync();
  };

  private readonly handleFocusIn = (event: FocusEvent): void => {
    const card = this.cardFromPath(event.composedPath());
    if (!card) return;
    const column = this.columnOf(card);
    if (!column) return;
    if (this.activeCards.get(column) !== card) {
      this.activeCards.set(column, card);
      this.sync();
    }
  };

  private readonly handleClick = (event: MouseEvent): void => {
    if (this.suppressClick) {
      if (this.suppressTimer !== undefined && typeof window !== 'undefined') {
        window.clearTimeout(this.suppressTimer);
        this.suppressTimer = undefined;
      }
      this.suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    const path = event.composedPath();
    const card = this.cardFromPath(path);
    if (!card || card.disabled) return;
    if (this.isInteractivePath(path, card)) return;
    const column = this.columnOf(card);
    if (!column || column.collapsed) return;

    this.focusCardElement(card);
    this.emitActivate(card, column);
  };

  private readonly handleKeydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey) return;
    const target = event.composedPath()[0];
    if (!(target instanceof HTMLElement) || target.localName !== 'lm-kanban-card') return;
    const card = target as LmKanbanCard;
    if (!this.cards.includes(card) || card.disabled) return;
    const column = this.columnOf(card);
    if (!column || column.collapsed) return;

    if (event.altKey) {
      this.handleMoveKey(event, card, column);
      return;
    }

    if (!event.shiftKey && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      this.focusCardElement(card);
      this.emitActivate(card, column);
      return;
    }

    switch (event.key) {
      case 'ArrowUp':
        this.focusVertical(card, column, -1, event);
        break;
      case 'ArrowDown':
        this.focusVertical(card, column, 1, event);
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
        this.focusHorizontal(card, column, event);
        break;
      case 'Home':
        this.focusEdge(column, true, event);
        break;
      case 'End':
        this.focusEdge(column, false, event);
        break;
      default:
        break;
    }
  };

  private focusVertical(
    card: LmKanbanCard,
    column: LmKanbanColumn,
    step: 1 | -1,
    event: KeyboardEvent,
  ): void {
    const cards = column.cards;
    const index = cards.indexOf(card);
    if (index < 0) return;
    for (let cursor = index + step; cursor >= 0 && cursor < cards.length; cursor += step) {
      const candidate = cards[cursor];
      if (!candidate || candidate.disabled) continue;
      event.preventDefault();
      this.focusCardElement(candidate);
      return;
    }
  }

  private focusHorizontal(card: LmKanbanCard, column: LmKanbanColumn, event: KeyboardEvent): void {
    const columns = this.columns;
    const columnIndex = columns.indexOf(column);
    if (columnIndex < 0) return;
    const rtl = getComputedStyle(this).direction === 'rtl';
    const delta = event.key === 'ArrowRight' ? (rtl ? -1 : 1) : rtl ? 1 : -1;
    const currentEnabled = column.cards.filter((candidate) => !candidate.disabled);
    const position = Math.max(0, currentEnabled.indexOf(card));

    for (
      let cursor = columnIndex + delta;
      cursor >= 0 && cursor < columns.length;
      cursor += delta
    ) {
      const candidateColumn = columns[cursor];
      if (!candidateColumn || candidateColumn.collapsed) continue;
      const enabled = candidateColumn.cards.filter((candidate) => !candidate.disabled);
      if (enabled.length === 0) continue;
      const target = enabled[Math.min(position, enabled.length - 1)];
      if (!target) continue;
      event.preventDefault();
      this.focusCardElement(target);
      return;
    }
  }

  private focusEdge(column: LmKanbanColumn, first: boolean, event: KeyboardEvent): void {
    const enabled = column.cards.filter((candidate) => !candidate.disabled);
    const target = first ? enabled[0] : enabled[enabled.length - 1];
    if (!target) return;
    event.preventDefault();
    this.focusCardElement(target);
  }

  private handleMoveKey(event: KeyboardEvent, card: LmKanbanCard, column: LmKanbanColumn): void {
    if (
      event.key !== 'ArrowUp' &&
      event.key !== 'ArrowDown' &&
      event.key !== 'ArrowLeft' &&
      event.key !== 'ArrowRight'
    ) {
      return;
    }
    event.preventDefault();

    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const index = column.cards.indexOf(card);
      if (index < 0) return;
      const targetIndex = index + (event.key === 'ArrowDown' ? 1 : -1);
      if (targetIndex < 0 || targetIndex >= column.cards.length) return;
      this.moveCardTo(card, column, targetIndex, 'keyboard', true);
      return;
    }

    const columns = this.columns;
    const columnIndex = columns.indexOf(column);
    if (columnIndex < 0) return;
    const rtl = getComputedStyle(this).direction === 'rtl';
    const delta = event.key === 'ArrowRight' ? (rtl ? -1 : 1) : rtl ? 1 : -1;
    let targetColumn: LmKanbanColumn | null = null;
    for (
      let cursor = columnIndex + delta;
      cursor >= 0 && cursor < columns.length;
      cursor += delta
    ) {
      const candidate = columns[cursor];
      if (!candidate || candidate.collapsed) continue;
      targetColumn = candidate;
      break;
    }
    if (!targetColumn) return;
    const sourceIndex = column.cards.indexOf(card);
    const targetIndex = Math.min(Math.max(0, sourceIndex), targetColumn.cards.length);
    this.moveCardTo(card, targetColumn, targetIndex, 'keyboard', true);
  }

  private moveCardTo(
    card: LmKanbanCard,
    targetColumn: LmKanbanColumn,
    targetIndex: number,
    source: KanbanMoveSource,
    focus: boolean,
  ): boolean {
    const sourceColumn = this.columnOf(card);
    if (!sourceColumn || targetColumn.parentElement !== this) return false;
    const sourceCards = sourceColumn.cards;
    const fromIndex = sourceCards.indexOf(card);
    if (fromIndex < 0 || card.disabled || targetColumn.collapsed) return false;

    if (sourceColumn === targetColumn) {
      targetIndex = Math.min(Math.max(0, targetIndex), Math.max(0, sourceCards.length - 1));
    } else {
      targetIndex = Math.min(Math.max(0, targetIndex), targetColumn.cards.length);
    }
    if (sourceColumn === targetColumn && fromIndex === targetIndex) return false;

    if (sourceColumn !== targetColumn) {
      const limit = Number(targetColumn.wipLimit);
      if (Number.isFinite(limit) && limit > 0 && targetColumn.cards.length >= limit) {
        this.announce(
          `${msg('WIP limit reached in', { id: 'kanban.wipLimit' })} ${targetColumn.text} (${limit})`,
        );
        return false;
      }
    }

    const detail: KanbanCardMoveDetail = {
      value: card.value,
      from: { column: sourceColumn.value, index: fromIndex },
      to: { column: targetColumn.value, index: targetIndex },
      source,
    };
    const request = this.emit('lm-before-card-move', detail, { cancelable: true });
    if (request.defaultPrevented) return false;

    const targetCards =
      sourceColumn === targetColumn
        ? sourceCards.filter((candidate) => candidate !== card)
        : targetColumn.cards;
    const reference = targetCards[targetIndex] ?? null;
    const allCards = this.cards;
    animateFlip(
      allCards,
      () => {
        card.style.transform = '';
        targetColumn.insertBefore(card, reference);
      },
      { skip: card },
    );

    this.activeCards.set(targetColumn, card);
    this.sync();
    if (focus) this.focusCardElement(card);

    const total = targetColumn.cards.length;
    const position = targetColumn.cards.indexOf(card) + 1;
    const cardName = card.text || msg('Card', { id: 'kanban.card.label' });
    const columnName = targetColumn.text;
    this.emit('lm-card-move', detail);
    this.announce(
      `${msg('Moved', { id: 'kanban.cardMoved' })}: ${cardName} → ${columnName} (${position}/${total})`,
    );
    return true;
  }

  private handleDragStart(card: LmKanbanCard): void {
    this.dragCard = card;
    card.dragging = true;
    this.suppressClick = true;
    if (this.suppressTimer !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(this.suppressTimer);
      this.suppressTimer = undefined;
    }
    this.focusCardElement(card);
  }

  private handleDragMove(card: LmKanbanCard, event: PointerEvent, start: KanbanDndPoint): void {
    if (card !== this.dragCard) return;
    const dx = Math.round(event.clientX - start.x);
    const dy = Math.round(event.clientY - start.y);
    card.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  }

  private handleTargetChange(target: KanbanDndTarget | null): void {
    for (const column of this.columns) {
      column.removeAttribute('data-drop-target');
      column.removeAttribute('data-drop-blocked');
    }
    this.hideIndicator();
    if (!target) return;

    const column = target.columnElement as LmKanbanColumn;
    const limit = Number(column.wipLimit);
    const blocked =
      target.from.column !== target.to.column &&
      Number.isFinite(limit) &&
      limit > 0 &&
      column.cards.length >= limit;
    if (blocked) {
      column.setAttribute('data-drop-blocked', '');
      return;
    }

    column.setAttribute('data-drop-target', '');
    this.positionIndicator(target, column);
  }

  private hideIndicator(): void {
    const indicator = this.renderRoot?.querySelector<HTMLElement>('[part~="drop-indicator"]');
    if (!indicator) return;
    indicator.hidden = true;
    indicator.style.transform = '';
  }

  private positionIndicator(target: KanbanDndTarget, column: LmKanbanColumn): void {
    const indicator = this.renderRoot?.querySelector<HTMLElement>('[part~="drop-indicator"]');
    if (!indicator) return;
    const base = this.renderRoot?.querySelector<HTMLElement>('[part~="base"]');
    const baseRect = base?.getBoundingClientRect() ?? { left: 0, top: 0 };
    const list = column.shadowRoot?.querySelector<HTMLElement>('[part~="list"]');
    const fallback = column.getBoundingClientRect();
    const listRect = list ? list.getBoundingClientRect() : fallback;
    const width = listRect.width || fallback.width;
    const left = listRect.left || fallback.left;

    let top: number;
    if (target.before) {
      top = layoutRect(target.before).top - 6;
    } else {
      const remaining = column.cards.filter((candidate) => candidate !== this.dragCard);
      const last = remaining[remaining.length - 1];
      top = last ? layoutRect(last).bottom + 2 : listRect.top + 4;
    }

    indicator.hidden = false;
    indicator.style.inlineSize = `${Math.max(0, width)}px`;
    indicator.style.transform = `translate3d(${Math.round(left - baseRect.left)}px, ${Math.round(
      top - baseRect.top,
    )}px, 0)`;
  }

  private handleDrop(target: KanbanDndTarget | null): void {
    const card = this.dragCard;
    if (!card || !target) return;
    this.moveCardTo(card, target.columnElement as LmKanbanColumn, target.to.index, 'pointer', true);
  }

  private handleCancel(): void {
    this.announce(msg('Move canceled', { id: 'kanban.moveCanceled' }));
  }

  private handleDragEnd(): void {
    if (this.dragCard) {
      this.dragCard.dragging = false;
      this.dragCard.style.transform = '';
      this.dragCard = null;
    }
    for (const column of this.columns) {
      column.removeAttribute('data-drop-target');
      column.removeAttribute('data-drop-blocked');
    }
    this.hideIndicator();
    if (this.suppressClick && typeof window !== 'undefined') {
      if (this.suppressTimer !== undefined) window.clearTimeout(this.suppressTimer);
      this.suppressTimer = window.setTimeout(() => {
        this.suppressClick = false;
        this.suppressTimer = undefined;
      }, 0);
    }
  }

  private readonly handleColumnCollapse = (event: Event): void => {
    const detail = (event as CustomEvent<KanbanColumnCollapseDetail>).detail;
    if (!detail) return;
    const column =
      this.columns.find((candidate) => candidate === event.target) ??
      this.columns.find((candidate) => candidate.value === detail.value);
    if (!column) return;
    this.sync();
    this.announce(
      detail.collapsed
        ? `${msg('Column collapsed', { id: 'kanban.columnCollapsed' })}: ${column.text}`
        : `${msg('Column expanded', { id: 'kanban.columnExpanded' })}: ${column.text}`,
    );
  };
}

defineElement('lm-kanban', LmKanban);

declare global {
  interface HTMLElementTagNameMap {
    'lm-kanban': LmKanban;
  }
}
