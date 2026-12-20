import { layoutRect } from './reorder.js';
import { RelocationGesture } from './relocation.js';

/** Why a drag was cancelled. */
export type DndCancelReason = 'escape' | 'pointercancel';

/** Viewport coordinates of a pointer event. */
export interface DndPoint {
  /** Client X coordinate. */
  x: number;
  /** Client Y coordinate. */
  y: number;
}

/** Stable container and index of an item. */
export interface DndPosition {
  /** Container value. */
  container: string;
  /** Zero-based position inside the container. */
  index: number;
}

/** Item movement produced by the drag controller. */
export interface DndMove {
  /** Dragged item value. */
  value: string;
  /** Original container and index. */
  from: DndPosition;
  /** Target container and index after the drop. */
  to: DndPosition;
}

/** Resolved drop target with the DOM nodes needed to commit the move. */
export interface DndTarget<
  TItem extends HTMLElement = HTMLElement,
  TContainer extends HTMLElement = HTMLElement,
> extends DndMove {
  /** Item element being dragged. */
  item: TItem;
  /** Container element that receives the item. */
  containerElement: TContainer;
  /** Item before which the item is inserted, or `null` to append. */
  before: TItem | null;
}

/** Callbacks and DOM accessors used by `DndController`. */
export interface DndControllerOptions<
  TItem extends HTMLElement = HTMLElement,
  TContainer extends HTMLElement = HTMLElement,
> {
  /** Root container that receives pointerdown events. */
  root: HTMLElement;
  /** Containers in visual/DOM order. */
  containers: () => readonly TContainer[];
  /** Items of a container in DOM order. */
  items: (container: TContainer) => readonly TItem[];
  /** Stable value of a container. */
  containerValue: (container: TContainer) => string;
  /** Stable value of an item. */
  itemValue: (item: TItem) => string;
  /**
   * Drag handle of an item. Defaults to `[part~="drag-handle"]` in the item
   * shadow root and `[data-drag-handle]` in its light DOM.
   */
  handle?: (item: TItem) => Element | null;
  /** Prevents starting a drag on an item. */
  canDrag?: (item: TItem, container: TContainer) => boolean;
  /** Prevents a container from being used as a drop target. */
  canTargetContainer?: (container: TContainer) => boolean;
  /** Axis used to choose the insertion index inside a container. Defaults to `vertical`. */
  orientation?: 'vertical' | 'horizontal' | (() => 'vertical' | 'horizontal');
  /** Called when the pointer passes the drag threshold. */
  onDragStart?: (item: TItem, from: DndPosition, start: DndPoint) => void;
  /** Called on every pointer move while dragging. */
  onDragMove?: (item: TItem, event: PointerEvent, start: DndPoint) => void;
  /**
   * Called when the viewport scrolls during a drag. `scroll` is the cumulative
   * scroll offset since the drag started, in CSS pixels, so the host can keep
   * its drag preview anchored to the pointer.
   */
  onDragScroll?: (item: TItem, scroll: DndPoint, event: Event | null) => void;
  /** Called when the candidate target changes. */
  onTargetChange?: (target: DndTarget<TItem, TContainer> | null) => void;
  /** Called on pointerup with the resolved target, or `null` outside one. */
  onDrop?: (target: DndTarget<TItem, TContainer> | null, event: PointerEvent) => void;
  /** Called when Escape or pointercancel aborts the drag. */
  onCancel?: (reason: DndCancelReason, event: Event, item: TItem | null) => void;
  /** Called after a drop or cancel completes. */
  onDragEnd?: () => void;
  /** Pixels before a drag starts. Defaults to `4`. */
  threshold?: number;
  /**
   * Scroll container used for auto-scrolling. Defaults to the nearest
   * scrollable ancestor of the root.
   */
  scrollContainer?: () => HTMLElement | null;
  /** Distance from an edge that starts auto-scrolling. Defaults to `48`. */
  scrollEdge?: number;
  /** Maximum auto-scroll speed in pixels per frame. Defaults to `16`. */
  scrollSpeed?: number;
  /** Extra hit tolerance around a container in pixels. Defaults to `32`. */
  containerMargin?: number;
}

function defaultHandle(item: HTMLElement): Element | null {
  return (
    item.shadowRoot?.querySelector('[part~="drag-handle"]') ??
    item.querySelector('[data-drag-handle]')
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
 * DOM-agnostic pointer drag-and-drop controller for items grouped in
 * containers.
 *
 * It owns the pointer lifecycle, drop-target geometry, optional horizontal or
 * vertical insertion, auto-scroll and Escape cancellation, while the consumer
 * owns DOM structure, data and the actual move. It can drive a single sortable
 * list or a multi-column board and is exported from `@lumbre-ui/core/dnd`.
 */
export class DndController<
  TItem extends HTMLElement = HTMLElement,
  TContainer extends HTMLElement = HTMLElement,
> {
  private readonly options: DndControllerOptions<TItem, TContainer>;
  private readonly gesture: RelocationGesture<TItem>;
  private pendingItem: TItem | null = null;
  private draggingItem: TItem | null = null;
  private startPoint: DndPoint = { x: 0, y: 0 };
  private lastPoint: DndPoint = { x: 0, y: 0 };
  private currentTarget: DndTarget<TItem, TContainer> | null = null;
  private started = false;
  private scrollFrame = 0;
  private scrollStart: DndPoint = { x: 0, y: 0 };
  private scrollDelta: DndPoint = { x: 0, y: 0 };
  private dragScrollElements: HTMLElement[] = [];
  private scrollListenersBound = false;

  constructor(options: DndControllerOptions<TItem, TContainer>) {
    this.options = options;
    this.gesture = new RelocationGesture<TItem>({
      targetAtPoint: () => null,
      threshold: options.threshold,
      onStart: (event) => this.handleStart(event),
      onMove: (_target, event) => this.handleMove(event),
      onDrop: (_target, event) => this.handleDrop(event),
      onCancel: (reason, event) => this.handleCancel(reason, event),
    });
    options.root.addEventListener('pointerdown', this.handlePointerDown);
  }

  /** Whether a pointer drag is currently moving an item. */
  get active(): boolean {
    return this.started;
  }

  /** Item being dragged, if any. */
  get item(): TItem | null {
    return this.draggingItem;
  }

  /** Current candidate target, if any. */
  get target(): DndTarget<TItem, TContainer> | null {
    return this.currentTarget;
  }

  destroy(): void {
    this.options.root.removeEventListener('pointerdown', this.handlePointerDown);
    this.stopAutoScroll();
    this.gesture.destroy();
    this.reset();
  }

  private reset(): void {
    this.pendingItem = null;
    this.draggingItem = null;
    this.currentTarget = null;
    this.started = false;
    this.scrollDelta = { x: 0, y: 0 };
    this.clearScrollListeners();
  }

  private orientation(): 'vertical' | 'horizontal' {
    const orientation = this.options.orientation;
    return typeof orientation === 'function' ? orientation() : (orientation ?? 'vertical');
  }

  private containerOf(item: TItem): TContainer | null {
    for (const container of this.options.containers()) {
      if (this.options.items(container).includes(item)) return container;
    }
    return null;
  }

  private itemAtPath(path: readonly EventTarget[]): TItem | null {
    for (const container of this.options.containers()) {
      for (const item of this.options.items(container)) {
        if (path.includes(item)) return item;
      }
    }
    return null;
  }

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 || !event.isPrimary || this.started || this.gesture.active) return;

    const path = event.composedPath();
    const item = this.itemAtPath(path);
    if (!item) return;
    const container = this.containerOf(item);
    if (!container) return;

    const handle = (this.options.handle ?? defaultHandle)(item);
    if (!handle || !path.includes(handle)) return;
    if (this.options.canDrag && !this.options.canDrag(item, container)) return;

    this.pendingItem = item;
    this.startPoint = { x: event.clientX, y: event.clientY };
    this.lastPoint = { ...this.startPoint };
    this.gesture.start(event);
  };

  private handleStart(event: PointerEvent): void {
    const item = this.pendingItem;
    if (!item) return;
    const container = this.containerOf(item);
    if (!container) return;
    const index = this.options.items(container).indexOf(item);
    if (index < 0) return;

    this.started = true;
    this.draggingItem = item;
    this.currentTarget = null;
    this.lastPoint = { x: event.clientX, y: event.clientY };
    this.dragScrollElements = this.scrollElements();
    this.scrollStart = this.readScroll();
    this.scrollDelta = { x: 0, y: 0 };
    this.bindScrollListeners();
    this.options.onDragStart?.(
      item,
      { container: this.options.containerValue(container), index },
      { ...this.startPoint },
    );
    this.startAutoScroll();
  }

  private handleMove(event: PointerEvent): void {
    const item = this.draggingItem;
    if (!this.started || !item) return;
    this.lastPoint = { x: event.clientX, y: event.clientY };
    this.options.onDragMove?.(item, event, { ...this.startPoint });
    this.updateTarget();
  }

  private readScroll(): DndPoint {
    let x = typeof window !== 'undefined' ? window.scrollX : 0;
    let y = typeof window !== 'undefined' ? window.scrollY : 0;
    for (const element of this.dragScrollElements) {
      x += element.scrollLeft;
      y += element.scrollTop;
    }
    return { x, y };
  }

  private scrollElements(): HTMLElement[] {
    const elements: HTMLElement[] = [];
    const configured = this.options.scrollContainer?.() ?? null;
    const add = (element: HTMLElement | null): void => {
      if (element && !elements.includes(element)) elements.push(element);
    };
    add(configured);
    add(this.nearestScrollable());
    let node: Node | null = this.options.root.parentNode;
    while (node) {
      if (node instanceof HTMLElement) {
        const style = getComputedStyle(node);
        if (/(auto|scroll)/.test(`${style.overflowX} ${style.overflowY}`)) add(node);
      }
      const rootNode = node.getRootNode();
      node = node.parentNode ?? (rootNode instanceof ShadowRoot ? rootNode.host : null);
    }
    return elements;
  }

  private bindScrollListeners(): void {
    if (this.scrollListenersBound) return;
    this.scrollListenersBound = true;
    for (const element of this.dragScrollElements) {
      element.addEventListener('scroll', this.handleScroll, { passive: true });
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('scroll', this.handleScroll, true);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('scroll', this.handleScroll, { passive: true });
    }
  }

  private clearScrollListeners(): void {
    if (!this.scrollListenersBound) {
      this.dragScrollElements = [];
      return;
    }
    this.scrollListenersBound = false;
    for (const element of this.dragScrollElements) {
      element.removeEventListener('scroll', this.handleScroll);
    }
    this.dragScrollElements = [];
    if (typeof document !== 'undefined') {
      document.removeEventListener('scroll', this.handleScroll, true);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('scroll', this.handleScroll);
    }
  }

  private readonly handleScroll = (event: Event): void => {
    this.syncScroll(event);
  };

  private syncScroll(event: Event | null): void {
    const item = this.draggingItem;
    if (!this.started || !item) return;
    const current = this.readScroll();
    const next = {
      x: current.x - this.scrollStart.x,
      y: current.y - this.scrollStart.y,
    };
    if (next.x === this.scrollDelta.x && next.y === this.scrollDelta.y) return;
    this.scrollDelta = next;
    this.options.onDragScroll?.(item, next, event);
    this.updateTarget();
  }

  private handleDrop(event: PointerEvent): void {
    const item = this.draggingItem;
    if (!this.started || !item) {
      this.reset();
      return;
    }

    this.lastPoint = { x: event.clientX, y: event.clientY };
    const target = this.resolveTarget(event.clientX, event.clientY, item);
    const previous = this.currentTarget;
    this.stopAutoScroll();
    this.reset();

    if (previous) this.options.onTargetChange?.(null);
    this.options.onDrop?.(target, event);
    this.options.onDragEnd?.();
  }

  private handleCancel(reason: DndCancelReason, event: Event): void {
    const item = this.draggingItem;
    if (!this.started) {
      this.reset();
      return;
    }

    const previous = this.currentTarget;
    this.stopAutoScroll();
    this.reset();

    if (previous) this.options.onTargetChange?.(null);
    this.options.onCancel?.(reason, event, item);
    this.options.onDragEnd?.();
  }

  private updateTarget(): void {
    const item = this.draggingItem;
    if (!this.started || !item) return;
    const target = this.resolveTarget(this.lastPoint.x, this.lastPoint.y, item);
    if (sameTarget(target, this.currentTarget)) return;
    this.currentTarget = target;
    this.options.onTargetChange?.(target);
  }

  private resolveTarget(x: number, y: number, item: TItem): DndTarget<TItem, TContainer> | null {
    const fromContainer = this.containerOf(item);
    if (!fromContainer) return null;
    const fromItems = this.options.items(fromContainer);
    const fromIndex = fromItems.indexOf(item);
    if (fromIndex < 0) return null;

    const container = this.containerAtPoint(x, y);
    if (!container) return null;

    const targetItems = this.options.items(container).filter((candidate) => candidate !== item);
    const horizontal = this.orientation() === 'horizontal';
    const rtl = horizontal && getComputedStyle(container).direction === 'rtl';
    const coordinate = horizontal ? x : y;
    let index = targetItems.length;
    let before: TItem | null = null;
    for (let position = 0; position < targetItems.length; position += 1) {
      const candidate = targetItems[position]!;
      const rect = layoutRect(candidate);
      const start = horizontal ? rect.left : rect.top;
      const size = horizontal ? rect.width : rect.height;
      const midpoint = start + size / 2;
      const isBefore = horizontal && rtl ? coordinate > midpoint : coordinate < midpoint;
      if (isBefore) {
        index = position;
        before = candidate;
        break;
      }
    }

    if (container === fromContainer && index === fromIndex) return null;

    return {
      value: this.options.itemValue(item),
      item,
      from: { container: this.options.containerValue(fromContainer), index: fromIndex },
      to: { container: this.options.containerValue(container), index },
      containerElement: container,
      before,
    };
  }

  private containerAtPoint(x: number, y: number): TContainer | null {
    const containers = this.options.containers();
    let nearest: TContainer | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const container of containers) {
      if (this.options.canTargetContainer && !this.options.canTargetContainer(container)) continue;
      const rect = layoutRect(container);
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return container;

      const dx = Math.max(rect.left - x, 0, x - rect.right);
      const dy = Math.max(rect.top - y, 0, y - rect.bottom);
      const distance = Math.hypot(dx, dy);
      if (distance < nearestDistance) {
        nearest = container;
        nearestDistance = distance;
      }
    }
    return nearestDistance <= (this.options.containerMargin ?? 32) ? nearest : null;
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
    const root = this.options.root;
    let node: Node | null = root.parentNode;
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
      const rootNode = node.getRootNode();
      node = node.parentNode ?? (rootNode instanceof ShadowRoot ? rootNode.host : null);
    }
    return null;
  }

  private readonly autoScrollTick = (): void => {
    const item = this.draggingItem;
    if (!this.started || !item) {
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

      if (scrolled) this.syncScroll(null);
    }

    if (this.started) this.scrollFrame = requestAnimationFrame(this.autoScrollTick);
    else this.scrollFrame = 0;
  };
}

function sameTarget<TItem extends HTMLElement, TContainer extends HTMLElement>(
  a: DndTarget<TItem, TContainer> | null,
  b: DndTarget<TItem, TContainer> | null,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.value === b.value &&
    a.containerElement === b.containerElement &&
    a.to.index === b.to.index &&
    a.before === b.before
  );
}
