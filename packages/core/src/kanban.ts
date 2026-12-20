import { layoutRect } from './reorder.js';
import { RelocationGesture, type RelocationCancelReason } from './relocation.js';

/** Viewport coordinates of a pointer event. */
export interface KanbanDndPoint {
  /** Client X coordinate. */
  x: number;
  /** Client Y coordinate. */
  y: number;
}

/** Stable column and index of a card. */
export interface KanbanDndPosition {
  /** Column value. */
  column: string;
  /** Zero-based position inside the column. */
  index: number;
}

/** Card movement produced by the drag controller. */
export interface KanbanDndMove {
  /** Card value. */
  card: string;
  /** Original column and index. */
  from: KanbanDndPosition;
  /** Target column and index after the drop. */
  to: KanbanDndPosition;
}

/** Resolved drop target with the DOM nodes needed to commit the move. */
export interface KanbanDndTarget extends KanbanDndMove {
  /** Column element that receives the card. */
  columnElement: HTMLElement;
  /** Card before which the card is inserted, or `null` to append. */
  before: HTMLElement | null;
}

/** Callbacks and DOM accessors used by `KanbanDndController`. */
export interface KanbanDndControllerOptions {
  /** Board container that receives pointerdown events. */
  board: HTMLElement;
  /** Columns in visual/DOM order. */
  columns: () => readonly HTMLElement[];
  /** Cards of a column in DOM order. */
  cards: (column: HTMLElement) => readonly HTMLElement[];
  /** Stable value of a column. */
  columnValue: (column: HTMLElement) => string;
  /** Stable value of a card. */
  cardValue: (card: HTMLElement) => string;
  /**
   * Drag handle of a card. Defaults to `[part~="drag-handle"]` in the card
   * shadow root and `[data-drag-handle]` in its light DOM.
   */
  handle?: (card: HTMLElement) => Element | null;
  /** Prevents starting a drag on a card. */
  canDrag?: (card: HTMLElement, column: HTMLElement) => boolean;
  /** Prevents a column from being used as a drop target. */
  canTargetColumn?: (column: HTMLElement) => boolean;
  /** Called when the pointer passes the drag threshold. */
  onDragStart?: (card: HTMLElement, from: KanbanDndPosition, start: KanbanDndPoint) => void;
  /** Called on every pointer move while dragging. */
  onDragMove?: (card: HTMLElement, event: PointerEvent, start: KanbanDndPoint) => void;
  /** Called when the candidate target changes. */
  onTargetChange?: (target: KanbanDndTarget | null) => void;
  /** Called on pointerup with the resolved target, or `null` outside one. */
  onDrop?: (target: KanbanDndTarget | null, event: PointerEvent) => void;
  /** Called when Escape or pointercancel aborts the drag. */
  onCancel?: (reason: RelocationCancelReason, event: Event, card: HTMLElement | null) => void;
  /** Called after a drop or cancel completes. */
  onDragEnd?: () => void;
  /** Pixels before a drag starts. Defaults to `4`. */
  threshold?: number;
  /**
   * Scroll container used for auto-scrolling. Defaults to the nearest
   * scrollable light-DOM ancestor of the board.
   */
  scrollContainer?: () => HTMLElement | null;
  /** Distance from an edge that starts auto-scrolling. Defaults to `48`. */
  scrollEdge?: number;
  /** Maximum auto-scroll speed in pixels per frame. Defaults to `16`. */
  scrollSpeed?: number;
  /** Extra hit tolerance around a column in pixels. Defaults to `32`. */
  columnMargin?: number;
}

function defaultHandle(card: HTMLElement): Element | null {
  return (
    card.shadowRoot?.querySelector('[part~="drag-handle"]') ??
    card.querySelector('[data-drag-handle]')
  );
}

function edgeDelta(
  position: number,
  start: number,
  end: number,
  edge: number,
  speed: number,
): number {
  if (position < start + edge) {
    const ratio = Math.min(1, Math.max(0, (start + edge - position) / edge));
    return -Math.max(1, Math.round(ratio * speed));
  }
  if (position > end - edge) {
    const ratio = Math.min(1, Math.max(0, (position - (end - edge)) / edge));
    return Math.max(1, Math.round(ratio * speed));
  }
  return 0;
}

/**
 * Pointer drag-and-drop controller for a board of columns and cards.
 *
 * It owns the pointer lifecycle, drop-target geometry, auto-scroll and Escape
 * cancellation, while the consumer owns DOM structure, data and the actual
 * move. It is opt-in so custom boards can reuse the behavior without adopting
 * the Kanban elements. Import it from `@lumbre-ui/core/kanban`.
 */
export class KanbanDndController {
  private readonly options: KanbanDndControllerOptions;
  private readonly gesture: RelocationGesture<HTMLElement>;
  private pendingCard: HTMLElement | null = null;
  private draggingCard: HTMLElement | null = null;
  private startPoint: KanbanDndPoint = { x: 0, y: 0 };
  private lastPoint: KanbanDndPoint = { x: 0, y: 0 };
  private currentTarget: KanbanDndTarget | null = null;
  private started = false;
  private scrollFrame = 0;

  constructor(options: KanbanDndControllerOptions) {
    this.options = options;
    this.gesture = new RelocationGesture<HTMLElement>({
      targetAtPoint: () => null,
      threshold: options.threshold,
      onStart: (event) => this.handleStart(event),
      onMove: (_target, event) => this.handleMove(event),
      onDrop: (_target, event) => this.handleDrop(event),
      onCancel: (reason, event) => this.handleCancel(reason, event),
    });
    options.board.addEventListener('pointerdown', this.handlePointerDown);
  }

  /** Whether a pointer drag is currently moving a card. */
  get active(): boolean {
    return this.started;
  }

  /** Card being dragged, if any. */
  get card(): HTMLElement | null {
    return this.draggingCard;
  }

  /** Current candidate target, if any. */
  get target(): KanbanDndTarget | null {
    return this.currentTarget;
  }

  destroy(): void {
    this.options.board.removeEventListener('pointerdown', this.handlePointerDown);
    this.stopAutoScroll();
    this.gesture.destroy();
    this.reset();
  }

  private reset(): void {
    this.pendingCard = null;
    this.draggingCard = null;
    this.currentTarget = null;
    this.started = false;
  }

  private columnOf(card: HTMLElement): HTMLElement | null {
    for (const column of this.options.columns()) {
      if (this.options.cards(column).includes(card)) return column;
    }
    return null;
  }

  private cardAtPath(path: readonly EventTarget[]): HTMLElement | null {
    for (const column of this.options.columns()) {
      for (const card of this.options.cards(column)) {
        if (path.includes(card)) return card;
      }
    }
    return null;
  }

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 || !event.isPrimary || this.started || this.gesture.active) return;

    const path = event.composedPath();
    const card = this.cardAtPath(path);
    if (!card) return;
    const column = this.columnOf(card);
    if (!column) return;

    const handle = (this.options.handle ?? defaultHandle)(card);
    if (!handle || !path.includes(handle)) return;
    if (this.options.canDrag && !this.options.canDrag(card, column)) return;

    this.pendingCard = card;
    this.startPoint = { x: event.clientX, y: event.clientY };
    this.lastPoint = { ...this.startPoint };
    this.gesture.start(event);
  };

  private handleStart(event: PointerEvent): void {
    const card = this.pendingCard;
    if (!card) return;
    const column = this.columnOf(card);
    if (!column) return;
    const index = this.options.cards(column).indexOf(card);
    if (index < 0) return;

    this.started = true;
    this.draggingCard = card;
    this.currentTarget = null;
    this.lastPoint = { x: event.clientX, y: event.clientY };
    this.options.onDragStart?.(
      card,
      { column: this.options.columnValue(column), index },
      { ...this.startPoint },
    );
    this.startAutoScroll();
  }

  private handleMove(event: PointerEvent): void {
    const card = this.draggingCard;
    if (!this.started || !card) return;
    this.lastPoint = { x: event.clientX, y: event.clientY };
    this.options.onDragMove?.(card, event, { ...this.startPoint });
    this.updateTarget();
  }

  private handleDrop(event: PointerEvent): void {
    const card = this.draggingCard;
    if (!this.started || !card) {
      this.reset();
      return;
    }

    this.lastPoint = { x: event.clientX, y: event.clientY };
    const target = this.resolveTarget(event.clientX, event.clientY, card);
    const previous = this.currentTarget;
    this.stopAutoScroll();
    this.reset();

    if (previous) this.options.onTargetChange?.(null);
    this.options.onDrop?.(target, event);
    this.options.onDragEnd?.();
  }

  private handleCancel(reason: RelocationCancelReason, event: Event): void {
    const card = this.draggingCard;
    if (!this.started) {
      this.reset();
      return;
    }

    const previous = this.currentTarget;
    this.stopAutoScroll();
    this.reset();

    if (previous) this.options.onTargetChange?.(null);
    this.options.onCancel?.(reason, event, card);
    this.options.onDragEnd?.();
  }

  private updateTarget(): void {
    const card = this.draggingCard;
    if (!this.started || !card) return;
    const target = this.resolveTarget(this.lastPoint.x, this.lastPoint.y, card);
    if (sameTarget(target, this.currentTarget)) return;
    this.currentTarget = target;
    this.options.onTargetChange?.(target);
  }

  private resolveTarget(x: number, y: number, card: HTMLElement): KanbanDndTarget | null {
    const fromColumn = this.columnOf(card);
    if (!fromColumn) return null;
    const fromCards = this.options.cards(fromColumn);
    const fromIndex = fromCards.indexOf(card);
    if (fromIndex < 0) return null;

    const column = this.columnAtPoint(x, y);
    if (!column) return null;

    const targetCards = this.options.cards(column).filter((candidate) => candidate !== card);
    let index = targetCards.length;
    let before: HTMLElement | null = null;
    for (let position = 0; position < targetCards.length; position += 1) {
      const candidate = targetCards[position]!;
      const rect = layoutRect(candidate);
      if (y < rect.top + rect.height / 2) {
        index = position;
        before = candidate;
        break;
      }
    }

    if (column === fromColumn && index === fromIndex) return null;

    return {
      card: this.options.cardValue(card),
      from: { column: this.options.columnValue(fromColumn), index: fromIndex },
      to: { column: this.options.columnValue(column), index },
      columnElement: column,
      before,
    };
  }

  private columnAtPoint(x: number, y: number): HTMLElement | null {
    const columns = this.options.columns();
    let nearest: HTMLElement | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const column of columns) {
      if (this.options.canTargetColumn && !this.options.canTargetColumn(column)) continue;
      const rect = layoutRect(column);
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return column;

      const dx = Math.max(rect.left - x, 0, x - rect.right);
      const dy = Math.max(rect.top - y, 0, y - rect.bottom);
      const distance = Math.hypot(dx, dy);
      if (distance < nearestDistance) {
        nearest = column;
        nearestDistance = distance;
      }
    }
    return nearestDistance <= (this.options.columnMargin ?? 32) ? nearest : null;
  }

  private startAutoScroll(): void {
    if (this.scrollFrame || typeof requestAnimationFrame !== 'function') return;
    this.scrollFrame = requestAnimationFrame(this.autoScrollTick);
  }

  private stopAutoScroll(): void {
    if (!this.scrollFrame) return;
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.scrollFrame);
    this.scrollFrame = 0;
  }

  private nearestScrollable(): HTMLElement | null {
    const board = this.options.board;
    let node: Node | null = board.parentNode;
    while (node) {
      if (node instanceof HTMLElement) {
        const style = getComputedStyle(node);
        const overflow = `${style.overflowX} ${style.overflowY}`;
        if (
          /(auto|scroll)/.test(overflow) &&
          (node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight)
        ) {
          return node;
        }
      }
      const root = node.getRootNode();
      node = node.parentNode ?? (root instanceof ShadowRoot ? root.host : null);
    }
    return null;
  }

  private readonly autoScrollTick = (): void => {
    const card = this.draggingCard;
    if (!this.started || !card) {
      this.scrollFrame = 0;
      return;
    }

    const container = this.options.scrollContainer?.() ?? this.nearestScrollable();
    if (container) {
      const rect = container.getBoundingClientRect();
      const edge = this.options.scrollEdge ?? 48;
      const speed = this.options.scrollSpeed ?? 16;
      let scrolled = false;

      if (container.scrollWidth > container.clientWidth) {
        const delta = edgeDelta(this.lastPoint.x, rect.left, rect.right, edge, speed);
        if (delta !== 0) {
          const before = container.scrollLeft;
          container.scrollLeft += delta;
          scrolled = scrolled || container.scrollLeft !== before;
        }
      }

      if (container.scrollHeight > container.clientHeight) {
        const delta = edgeDelta(this.lastPoint.y, rect.top, rect.bottom, edge, speed);
        if (delta !== 0) {
          const before = container.scrollTop;
          container.scrollTop += delta;
          scrolled = scrolled || container.scrollTop !== before;
        }
      }

      if (scrolled) this.updateTarget();
    }

    if (this.started) this.scrollFrame = requestAnimationFrame(this.autoScrollTick);
    else this.scrollFrame = 0;
  };
}

function sameTarget(a: KanbanDndTarget | null, b: KanbanDndTarget | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.card === b.card &&
    a.columnElement === b.columnElement &&
    a.to.index === b.to.index &&
    a.before === b.before
  );
}
