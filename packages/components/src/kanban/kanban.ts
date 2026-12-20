import { html, type PropertyValues } from 'lit';
import { animateFlip, defineElement, layoutRect, LumbreElement } from '@lumbre-ui/core';
import { DndController, type DndPoint, type DndTarget } from '@lumbre-ui/core/dnd';
import { enableLocaleUpdates, msg } from '@lumbre-ui/core/i18n';
import '../scrollbar/scrollbar.js';
import type { LmScrollbar } from '../scrollbar/scrollbar.js';
import { kanbanStyles } from './kanban.styles.js';
import '../column/column.js';
import '../card/card.js';
import type { ColumnCollapseDetail, LmColumn } from '../column/column.js';
import type { LmCard } from '../card/card.js';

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

/** Detail of the column move events. */
export interface KanbanColumnMoveDetail {
  /** Moved column value. */
  value: string;
  /** Original zero-based column index. */
  from: number;
  /** Target zero-based column index after the move. */
  to: number;
  /** Interaction that produced the move. */
  source: KanbanMoveSource;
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
 * A horizontal Kanban board composed of `lm-column` and `lm-card` children.
 *
 * The board coordinates pointer drag-and-drop, keyboard moves, roving focus,
 * accessible announcements and column collapse. With `reorderable`, columns
 * gain a second drag-and-drop layer: pointer relocation from their header
 * handle, `Alt+Shift+ArrowLeft`/`Alt+Shift+ArrowRight` from focused content and
 * horizontal auto-scroll. Slots are declarative: the host renders the columns
 * and cards, and the board emits cancelable and pure events so the host can
 * update and persist its model.
 *
 * @summary Accessible Kanban board with draggable cards and optional column reordering.
 *
 * @customElement lm-kanban
 *
 * @slot - `lm-column` children containing `lm-card` items.
 *
 * @part base - The board wrapper.
 * @part scroll - The horizontal scroll container.
 * @part board - The flex row of columns.
 * @part drop-indicator - The card pointer drop insertion marker.
 * @part column-drop-indicator - The column pointer drop insertion marker.
 * @part status - The polite live region.
 *
 * @cssprop --lm-kanban-gap - Space between columns.
 * @cssprop --lm-kanban-column-size - Shared column width fallback.
 *
 * @fires lm-before-card-move - Cancelable before a card moves. `detail` has `value`, `from`, `to` and `source`.
 * @fires lm-card-move - Emitted after a card moves. `detail` has `value`, `from`, `to` and `source`.
 * @fires lm-card-activate - Emitted when a card is activated. `detail` has `value` and `column`.
 * @fires lm-before-column-move - Cancelable before a column moves. `detail` has `value`, `from`, `to` and `source`.
 * @fires lm-column-move - Emitted after a column moves. `detail` has `value`, `from`, `to` and `source`.
 */
export class LmKanban extends LumbreElement {
  static styles = kanbanStyles;

  static properties = {
    label: { type: String },
    reorderable: { type: Boolean, reflect: true },
    announcement: { state: true },
  };

  /** Accessible name of the board. */
  declare label: string;
  /** Enables pointer and keyboard relocation/reordering of columns. */
  declare reorderable: boolean;
  declare private announcement: string;

  private readonly activeCards = new WeakMap<LmColumn, LmCard>();
  private dnd?: DndController<LmCard, LmColumn>;
  private columnDnd?: DndController<LmColumn, HTMLElement>;
  private observer?: MutationObserver;
  private dragCard: LmCard | null = null;
  private dragCardStart: DndPoint = { x: 0, y: 0 };
  private dragCardPointer: DndPoint = { x: 0, y: 0 };
  private dragCardScroll: DndPoint = { x: 0, y: 0 };
  private dragColumn: LmColumn | null = null;
  private dragColumnStart: DndPoint = { x: 0, y: 0 };
  private dragColumnPointer: DndPoint = { x: 0, y: 0 };
  private dragColumnScroll: DndPoint = { x: 0, y: 0 };
  private suppressClick = false;
  private suppressTimer?: number;

  constructor() {
    super();
    this.label = '';
    this.reorderable = false;
    this.announcement = '';
    enableLocaleUpdates(this);
  }

  /** Direct `lm-column` children in DOM order. */
  get columns(): LmColumn[] {
    return Array.from(this.children ?? []).filter(
      (child): child is LmColumn => child.localName === 'lm-column',
    );
  }

  /** Cards of every column in DOM order. */
  get cards(): LmCard[] {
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

  /**
   * Moves a column to a zero-based index when `reorderable` is enabled. Emits
   * the same events as user moves and returns whether the move was applied.
   */
  moveColumn(value: string, index: number): boolean {
    if (!this.reorderable) return false;
    const column = this.columns.find((candidate) => candidate.value === value);
    if (!column) return false;
    const focused = this.deepActiveElement();
    const focus =
      focused instanceof HTMLElement &&
      (column.contains(focused) || focused.getRootNode() === column.shadowRoot)
        ? focused
        : null;
    return this.moveColumnTo(column, index, 'api', focus);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener('click', this.handleClick);
    this.addEventListener('focusin', this.handleFocusIn);
    this.addEventListener('keydown', this.handleKeydown);
    this.addEventListener('lm-column-collapse', this.handleColumnCollapse);

    this.dnd = new DndController<LmCard, LmColumn>({
      root: this,
      containers: () => this.columns,
      items: (column) => column.cards,
      containerValue: (column) => column.value,
      itemValue: (card) => card.value,
      handle: (card) =>
        card.querySelector('[data-drag-handle]') ??
        card.shadowRoot?.querySelector('[part~="drag-handle"]') ??
        null,
      canDrag: (card, column) => !card.disabled && !column.collapsed,
      canTargetContainer: (column) => !column.collapsed,
      scrollContainer: () => this.scrollViewport(),
      onDragStart: (card, _from, start) => this.handleDragStart(card, start),
      onDragMove: (card, event, start) => this.handleDragMove(card, event, start),
      onDragScroll: (card, scroll) => this.handleDragScroll(card, scroll),
      onTargetChange: (target) => this.handleTargetChange(target),
      onDrop: (target) => this.handleDrop(target),
      onCancel: () => this.handleCancel(),
      onDragEnd: () => this.handleDragEnd(),
    });

    this.columnDnd = new DndController<LmColumn, HTMLElement>({
      root: this,
      containers: () => {
        const track = this.boardTrack();
        return [track ?? this];
      },
      items: () => this.columns,
      containerValue: () => 'columns',
      itemValue: (column) => column.value,
      handle: (column) => column.shadowRoot?.querySelector('[part~="drag-handle"]') ?? null,
      canDrag: () => this.reorderable,
      canTargetContainer: () => this.reorderable,
      orientation: 'horizontal',
      scrollContainer: () => this.scrollViewport(),
      onDragStart: (column, _from, start) => this.handleColumnDragStart(column, start),
      onDragMove: (column, event, start) => this.handleColumnDragMove(column, event, start),
      onDragScroll: (column, scroll) => this.handleColumnDragScroll(column, scroll),
      onTargetChange: (target) => this.handleColumnTargetChange(target),
      onDrop: (target) => this.handleColumnDrop(target),
      onCancel: () => this.handleColumnCancel(),
      onDragEnd: () => this.handleColumnDragEnd(),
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
    this.columnDnd?.destroy();
    this.columnDnd = undefined;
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
    if (this.dragColumn) {
      this.dragColumn.dragging = false;
      this.dragColumn.style.transform = '';
      this.dragColumn = null;
    }
    this.hideColumnIndicator();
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
        <div
          part="column-drop-indicator"
          class="column-drop-indicator"
          aria-hidden="true"
          hidden
        ></div>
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

  private boardTrack(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>('[part~="board"]') ?? null;
  }

  private sync(): void {
    for (const column of this.columns) {
      if (column.dragHandle !== this.reorderable) column.dragHandle = this.reorderable;
      const cards = column.cards;
      let active = this.activeCards.get(column);
      if (!active || !cards.includes(active) || active.disabled) {
        active = cards.find((card) => !card.disabled);
        if (active) this.activeCards.set(column, active);
        else this.activeCards.delete(column);
      }
      for (const card of cards) {
        if (card.getAttribute('role') !== 'listitem') card.setAttribute('role', 'listitem');
        if (!card.dragHandle) card.dragHandle = true;
        card.tabIndex = !column.collapsed && card === active && !card.disabled ? 0 : -1;
      }
    }
  }

  private columnOf(card: LmCard): LmColumn | null {
    const parent = card.parentElement;
    if (parent && parent.localName === 'lm-column' && parent.parentElement === this) {
      return parent as LmColumn;
    }
    return this.columns.find((column) => column.cards.includes(card)) ?? null;
  }

  private cardFromPath(path: readonly EventTarget[]): LmCard | null {
    for (const node of path) {
      if (node instanceof HTMLElement && node.localName === 'lm-card') {
        const card = node as LmCard;
        if (this.cards.includes(card)) return card;
      }
    }
    return null;
  }

  private isInteractivePath(path: readonly EventTarget[], card: LmCard): boolean {
    for (const node of path) {
      if (node === card) return false;
      if (node instanceof Element && node.matches(INTERACTIVE_SELECTOR)) return true;
    }
    return false;
  }

  private focusCardElement(card: LmCard): void {
    const column = this.columnOf(card);
    if (column) this.activeCards.set(column, card);
    this.sync();
    card.focus({ preventScroll: true });
    card.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  private emitActivate(card: LmCard, column: LmColumn): void {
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
    const path = event.composedPath();
    if (
      this.reorderable &&
      event.altKey &&
      event.shiftKey &&
      (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
    ) {
      const column = this.columnFromPath(path);
      if (column && this.canUseColumnShortcut(path, column)) {
        const columns = this.columns;
        const index = columns.indexOf(column);
        if (index < 0) return;
        const rtl = getComputedStyle(this).direction === 'rtl';
        const delta = event.key === 'ArrowRight' ? (rtl ? -1 : 1) : rtl ? 1 : -1;
        const targetIndex = index + delta;
        if (targetIndex < 0 || targetIndex >= columns.length) return;
        event.preventDefault();
        const focused = this.deepActiveElement();
        const focus =
          focused instanceof HTMLElement && this.elementInside(column, focused) ? focused : null;
        this.moveColumnTo(column, targetIndex, 'keyboard', focus);
        return;
      }
    }
    const target = path[0];
    if (!(target instanceof HTMLElement) || target.localName !== 'lm-card') return;
    const card = target as LmCard;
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

  private columnFromPath(path: readonly EventTarget[]): LmColumn | null {
    for (const node of path) {
      if (node instanceof HTMLElement && node.localName === 'lm-column') {
        const column = node as LmColumn;
        if (this.columns.includes(column)) return column;
      }
    }
    return null;
  }

  private elementInside(host: HTMLElement, element: HTMLElement): boolean {
    if (host.contains(element)) return true;
    let node: Node | null = element.getRootNode();
    while (node instanceof ShadowRoot) {
      if (node.host === host) return true;
      node = node.host.getRootNode();
    }
    return false;
  }

  private canUseColumnShortcut(path: readonly EventTarget[], column: LmColumn): boolean {
    const target = path[0];
    if (!(target instanceof HTMLElement)) return false;
    if (target.localName === 'lm-card') {
      if (target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]')) {
        return false;
      }
      return !this.isInteractivePath(path, target as LmCard);
    }
    if (target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]')) {
      return false;
    }
    const handle = column.shadowRoot?.querySelector('[part~="drag-handle"]');
    if (handle && path.includes(handle)) return true;
    const collapse = column.shadowRoot?.querySelector('[part~="collapse"]');
    if (collapse && path.includes(collapse)) return true;
    return column.contains(target);
  }

  private deepActiveElement(): Element | null {
    if (typeof document === 'undefined') return null;
    let active: Element | null = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return active;
  }

  private focusVertical(card: LmCard, column: LmColumn, step: 1 | -1, event: KeyboardEvent): void {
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

  private focusHorizontal(card: LmCard, column: LmColumn, event: KeyboardEvent): void {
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

  private focusEdge(column: LmColumn, first: boolean, event: KeyboardEvent): void {
    const enabled = column.cards.filter((candidate) => !candidate.disabled);
    const target = first ? enabled[0] : enabled[enabled.length - 1];
    if (!target) return;
    event.preventDefault();
    this.focusCardElement(target);
  }

  private handleMoveKey(event: KeyboardEvent, card: LmCard, column: LmColumn): void {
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
    let targetColumn: LmColumn | null = null;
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
    card: LmCard,
    targetColumn: LmColumn,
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

  private moveColumnTo(
    column: LmColumn,
    index: number,
    source: KanbanMoveSource,
    focusTarget: HTMLElement | null,
  ): boolean {
    if (!this.reorderable || !Number.isFinite(index)) return false;
    const columns = this.columns;
    const fromIndex = columns.indexOf(column);
    if (fromIndex < 0) return false;
    const targetIndex = Math.min(Math.max(0, Math.trunc(index)), Math.max(0, columns.length - 1));
    if (targetIndex === fromIndex) return false;

    const detail: KanbanColumnMoveDetail = {
      value: column.value,
      from: fromIndex,
      to: targetIndex,
      source,
    };
    const request = this.emit('lm-before-column-move', detail, { cancelable: true });
    if (request.defaultPrevented) return false;

    const remaining = columns.filter((candidate) => candidate !== column);
    const reference = remaining[targetIndex] ?? null;
    animateFlip(
      columns,
      () => {
        column.style.transform = '';
        this.insertBefore(column, reference);
      },
      { skip: column },
    );
    this.sync();
    if (focusTarget?.isConnected) {
      if (focusTarget.localName === 'lm-card') this.focusCardElement(focusTarget as LmCard);
      else focusTarget.focus({ preventScroll: true });
    }

    const total = this.columns.length;
    const position = this.columns.indexOf(column) + 1;
    this.emit('lm-column-move', detail);
    this.announce(
      `${msg('Column moved', { id: 'kanban.columnMoved' })}: ${column.text} (${position}/${total})`,
    );
    return true;
  }

  private handleDragStart(card: LmCard, start: DndPoint): void {
    this.dragCard = card;
    this.dragCardStart = { ...start };
    this.dragCardPointer = { ...start };
    this.dragCardScroll = { x: 0, y: 0 };
    card.dragging = true;
    this.suppressClick = true;
    if (this.suppressTimer !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(this.suppressTimer);
      this.suppressTimer = undefined;
    }
    this.focusCardElement(card);
  }

  private handleDragMove(card: LmCard, event: PointerEvent, start: DndPoint): void {
    if (card !== this.dragCard) return;
    this.dragCardStart = { ...start };
    this.dragCardPointer = { x: event.clientX, y: event.clientY };
    this.applyCardPreview();
  }

  private handleDragScroll(card: LmCard, scroll: DndPoint): void {
    if (card !== this.dragCard) return;
    this.dragCardScroll = { ...scroll };
    this.applyCardPreview();
  }

  private applyCardPreview(): void {
    const card = this.dragCard;
    if (!card) return;
    const dx = Math.round(this.dragCardPointer.x - this.dragCardStart.x + this.dragCardScroll.x);
    const dy = Math.round(this.dragCardPointer.y - this.dragCardStart.y + this.dragCardScroll.y);
    card.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  }

  private handleTargetChange(target: DndTarget<LmCard, LmColumn> | null): void {
    for (const column of this.columns) {
      column.removeAttribute('data-drop-target');
      column.removeAttribute('data-drop-blocked');
    }
    this.hideIndicator();
    if (!target) return;

    const column = target.containerElement as LmColumn;
    const limit = Number(column.wipLimit);
    const blocked =
      target.from.container !== target.to.container &&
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

  private positionIndicator(target: DndTarget<LmCard, LmColumn>, column: LmColumn): void {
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

  private handleDrop(target: DndTarget<LmCard, LmColumn> | null): void {
    const card = this.dragCard;
    if (!card || !target) return;
    this.moveCardTo(card, target.containerElement as LmColumn, target.to.index, 'pointer', true);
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

  private handleColumnDragStart(column: LmColumn, start: DndPoint): void {
    this.dragColumn = column;
    this.dragColumnStart = { ...start };
    this.dragColumnPointer = { ...start };
    this.dragColumnScroll = { x: 0, y: 0 };
    column.dragging = true;
    column.style.transform = '';
  }

  private handleColumnDragMove(column: LmColumn, event: PointerEvent, start: DndPoint): void {
    if (column !== this.dragColumn) return;
    this.dragColumnStart = { ...start };
    this.dragColumnPointer = { x: event.clientX, y: event.clientY };
    this.applyColumnPreview();
  }

  private handleColumnDragScroll(column: LmColumn, scroll: DndPoint): void {
    if (column !== this.dragColumn) return;
    this.dragColumnScroll = { ...scroll };
    this.applyColumnPreview();
  }

  private applyColumnPreview(): void {
    const column = this.dragColumn;
    if (!column) return;
    const dx = Math.round(
      this.dragColumnPointer.x - this.dragColumnStart.x + this.dragColumnScroll.x,
    );
    const dy = Math.round(
      this.dragColumnPointer.y - this.dragColumnStart.y + this.dragColumnScroll.y,
    );
    column.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  }

  private handleColumnTargetChange(target: DndTarget<LmColumn, HTMLElement> | null): void {
    this.hideColumnIndicator();
    if (!target || !this.dragColumn) return;
    this.positionColumnIndicator(target);
  }

  private hideColumnIndicator(): void {
    const indicator = this.renderRoot?.querySelector<HTMLElement>(
      '[part~="column-drop-indicator"]',
    );
    if (!indicator) return;
    indicator.hidden = true;
    indicator.style.transform = '';
    indicator.style.blockSize = '';
  }

  private positionColumnIndicator(target: DndTarget<LmColumn, HTMLElement>): void {
    const indicator = this.renderRoot?.querySelector<HTMLElement>(
      '[part~="column-drop-indicator"]',
    );
    if (!indicator) return;
    const base = this.renderRoot?.querySelector<HTMLElement>('[part~="base"]');
    const baseRect = base?.getBoundingClientRect() ?? { left: 0, top: 0 };
    const rtl = getComputedStyle(this).direction === 'rtl';
    const remaining = this.columns.filter((candidate) => candidate !== this.dragColumn);
    const reference = target.before ?? remaining[remaining.length - 1] ?? null;
    if (!reference) {
      indicator.hidden = true;
      return;
    }
    const rect = layoutRect(reference);
    const left = target.before
      ? rtl
        ? rect.right + 2
        : rect.left - 6
      : rtl
        ? rect.left - 6
        : rect.right + 2;
    indicator.hidden = false;
    indicator.style.blockSize = `${Math.max(24, rect.height)}px`;
    indicator.style.transform = `translate3d(${Math.round(left - baseRect.left)}px, ${Math.round(
      rect.top - baseRect.top,
    )}px, 0)`;
  }

  private handleColumnDrop(target: DndTarget<LmColumn, HTMLElement> | null): void {
    const column = this.dragColumn;
    if (!column || !target) return;
    const focused = this.deepActiveElement();
    const focus =
      focused instanceof HTMLElement && this.elementInside(column, focused) ? focused : null;
    this.moveColumnTo(column, target.to.index, 'pointer', focus);
  }

  private handleColumnCancel(): void {
    this.announce(msg('Move canceled', { id: 'kanban.moveCanceled' }));
  }

  private handleColumnDragEnd(): void {
    if (this.dragColumn) {
      this.dragColumn.dragging = false;
      this.dragColumn.style.transform = '';
      this.dragColumn = null;
    }
    this.hideColumnIndicator();
  }

  private readonly handleColumnCollapse = (event: Event): void => {
    const detail = (event as CustomEvent<ColumnCollapseDetail>).detail;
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
