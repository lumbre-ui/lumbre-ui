import {
  DndController,
  type DndPoint,
  type DndPosition,
  type DndTarget,
  type DndControllerOptions,
} from './dnd.js';
import type { RelocationCancelReason } from './relocation.js';

/** @deprecated Use `DndPoint` from `@lumbre-ui/core/dnd`. */
export type KanbanDndPoint = DndPoint;

/** @deprecated Use `DndPosition` from `@lumbre-ui/core/dnd`. */
export interface KanbanDndPosition {
  /** Column value. */
  column: string;
  /** Zero-based position inside the column. */
  index: number;
}

/** @deprecated Use `DndMove` from `@lumbre-ui/core/dnd`. */
export interface KanbanDndMove {
  /** Card value. */
  card: string;
  /** Original column and index. */
  from: KanbanDndPosition;
  /** Target column and index after the drop. */
  to: KanbanDndPosition;
}

/** @deprecated Use `DndTarget` from `@lumbre-ui/core/dnd`. */
export interface KanbanDndTarget extends KanbanDndMove {
  /** Column element that receives the card. */
  columnElement: HTMLElement;
  /** Card before which the card is inserted, or `null` to append. */
  before: HTMLElement | null;
}

/** @deprecated Use `DndControllerOptions` from `@lumbre-ui/core/dnd`. */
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
  /** Drag handle of a card. */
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
  /** Scroll container used for auto-scrolling. */
  scrollContainer?: () => HTMLElement | null;
  /** Distance from an edge that starts auto-scrolling. Defaults to `48`. */
  scrollEdge?: number;
  /** Maximum auto-scroll speed in pixels per frame. Defaults to `16`. */
  scrollSpeed?: number;
  /** Extra hit tolerance around a column in pixels. Defaults to `32`. */
  columnMargin?: number;
}

function toLegacyPosition(position: DndPosition): KanbanDndPosition {
  return { column: position.container, index: position.index };
}

function toLegacy(target: DndTarget | null): KanbanDndTarget | null {
  if (!target) return null;
  return {
    card: target.value,
    from: toLegacyPosition(target.from),
    to: toLegacyPosition(target.to),
    columnElement: target.containerElement,
    before: target.before,
  };
}

/**
 * @deprecated Use `DndController` from `@lumbre-ui/core/dnd`.
 *
 * Compatibility wrapper that keeps the original board/column/card option names
 * while delegating to the generic controller.
 */
export class KanbanDndController {
  private readonly controller: DndController;

  constructor(options: KanbanDndControllerOptions) {
    const controllerOptions: DndControllerOptions = {
      root: options.board,
      containers: options.columns,
      items: options.cards,
      containerValue: options.columnValue,
      itemValue: options.cardValue,
      handle: options.handle,
      canDrag: options.canDrag,
      canTargetContainer: options.canTargetColumn,
      onDragStart: options.onDragStart
        ? (item, from, start) => options.onDragStart?.(item, toLegacyPosition(from), start)
        : undefined,
      onDragMove: options.onDragMove,
      onTargetChange: options.onTargetChange
        ? (target) => options.onTargetChange?.(toLegacy(target))
        : undefined,
      onDrop: options.onDrop
        ? (target, event) => options.onDrop?.(toLegacy(target), event)
        : undefined,
      onCancel: options.onCancel,
      onDragEnd: options.onDragEnd,
      threshold: options.threshold,
      scrollContainer: options.scrollContainer,
      scrollEdge: options.scrollEdge,
      scrollSpeed: options.scrollSpeed,
      containerMargin: options.columnMargin,
    };
    this.controller = new DndController(controllerOptions);
  }

  /** Whether a pointer drag is currently moving a card. */
  get active(): boolean {
    return this.controller.active;
  }

  /** Card being dragged, if any. */
  get card(): HTMLElement | null {
    return this.controller.item;
  }

  /** Current candidate target, if any. */
  get target(): KanbanDndTarget | null {
    return toLegacy(this.controller.target);
  }

  destroy(): void {
    this.controller.destroy();
  }
}
