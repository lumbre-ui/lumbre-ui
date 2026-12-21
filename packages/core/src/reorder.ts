import { animateFlip } from './flip.js';
import type { Gesture } from './behavior.js';

export interface ReorderDetail<T extends HTMLElement = HTMLElement> {
  item: T;
  from: number;
  to: number;
}

export interface ReorderGestureOptions<T extends HTMLElement = HTMLElement> {
  /** Items in their current DOM order. */
  items: () => readonly T[];
  /** Whether the controller should start new drags. Defaults to always. */
  enabled?: () => boolean;
  /** Items that cannot start a drag or receive a drop. */
  canDrag?: (item: T) => boolean;
  /**
   * Optional drag handle. When provided, a drag only starts from this element
   * and a `null` handle disables dragging for that item.
   */
  handle?: (item: T) => Element | null;
  /** Extra elements moved and animated with each item, such as tab panels. */
  companions?: (item: T) => readonly Element[];
  /** Called after a pointer drag changed the order. */
  onReorder?: (detail: ReorderDetail<T>) => void;
  /**
   * Called before a move is applied, whether from a pointer drag or `move()`.
   * Return `false` to cancel the DOM reorder (for cancelable business rules).
   */
  onBeforeMove?: (detail: ReorderDetail<T>) => boolean;
  /** Called after a move changed the DOM order. */
  onAfterMove?: (detail: ReorderDetail<T>) => void;
  /** Called when a drag starts moving after the threshold. */
  onDragStart?: (item: T) => void;
  /** Called when a drag ends, whether or not the order changed. */
  onDragEnd?: () => void;
  /** Pixels before a pointer drag starts. Defaults to 4. */
  threshold?: number;
  /** Primary reorder axis. Defaults to `x`. */
  axis?: 'x' | 'y' | (() => 'x' | 'y');
  /** Extra guard to reject a drag before it starts. */
  canStart?: (event: PointerEvent) => boolean;
  /**
   * Inserts the dragged item. Defaults to inserting it in the host. Use it when
   * items live in a shadow root or a different container than the gesture host.
   */
  insert?: (item: T, target: T | null, after: boolean) => void;
  /**
   * Resolves the item under a point. Defaults to `document.elementFromPoint`.
   * Provide a layout-based resolver when items are animated and hit testing
   * would follow their transforms.
   */
  targetAtPoint?: (x: number, y: number) => T | null;
  /** Layout rectangle used for before/after decisions. Defaults to `layoutRect`. */
  rectOf?: (item: T) => DOMRectReadOnly;
  /** Animate the dragged item too. Defaults to `false`. */
  animateDragged?: boolean;
  /** Flip animation duration in milliseconds. Defaults to 160. */
  duration?: number;
  /** Flip animation easing. */
  easing?: string;
  /**
   * Scroll container used when the pointer approaches its edges. Defaults to
   * the nearest scrollable light-DOM ancestor of the dragged item.
   */
  scrollContainer?: () => HTMLElement | null;
  /** Distance from an edge that starts auto-scrolling. Defaults to 48. */
  scrollEdge?: number;
  /** Maximum auto-scroll speed in pixels per frame. Defaults to 16. */
  scrollSpeed?: number;
}

interface DragState<T extends HTMLElement> {
  item: T;
  from: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  moved: boolean;
  nodes: Node[];
}

/**
 * Returns an element's layout rectangle without FLIP transforms.
 *
 * `getBoundingClientRect()` includes in-flight animations, which makes hit
 * testing follow the animated position instead of the final slot. Subtracting
 * the current translation gives a stable rectangle while keeping scroll offset.
 */
export function layoutRect(element: HTMLElement): DOMRect {
  const rect = element.getBoundingClientRect();
  const transform = getComputedStyle(element).transform;
  if (!transform || transform === 'none') return rect;

  try {
    const matrix = new DOMMatrixReadOnly(transform);
    return new DOMRect(rect.left - matrix.m41, rect.top - matrix.m42, rect.width, rect.height);
  } catch {
    return rect;
  }
}

/**
 * Pointer reordering for a flat list of elements.
 *
 * It owns the drag lifecycle, optional drag handles, companion moves and the
 * FLIP animation. The consumer owns item semantics, selection and any keyboard
 * interaction. `move()` is public so keyboard reordering can reuse the same
 * DOM and animation path.
 */
export class ReorderGesture<T extends HTMLElement = HTMLElement> implements Gesture {
  private readonly host: HTMLElement;
  private readonly options: ReorderGestureOptions<T>;
  private drag: DragState<T> | null = null;
  private suppressClick = false;
  private scrollFrame = 0;
  private scrollElements: HTMLElement[] = [];
  private scrollListenersBound = false;

  constructor(host: HTMLElement, options: ReorderGestureOptions<T>) {
    this.host = host;
    this.options = options;
    host.addEventListener('pointerdown', this.handlePointerDown);
  }

  /** Whether a drag session is in progress. */
  get active(): boolean {
    return this.drag !== null;
  }

  /** Whether a pointer drag is active. */
  get dragging(): boolean {
    return this.drag?.moved === true;
  }

  /** Moves an item relative to a target, with optional companion elements. */
  move(item: T, target: T, after: boolean, skipAnimationFor?: T): void {
    const detail = this.detailFor(item, target, after);
    if (!detail) return;
    if (this.options.onBeforeMove?.(detail) === false) return;
    animateFlip(
      this.options.items(),
      () => {
        if (this.options.insert) this.options.insert(item, target, after);
        else if (after) this.host.insertBefore(item, target.nextSibling);
        else this.host.insertBefore(item, target);
        this.moveCompanions(item, target, after);
      },
      {
        duration: this.options.duration,
        easing: this.options.easing,
        skip: skipAnimationFor,
      },
    );
    this.options.onAfterMove?.(detail);
  }

  private detailFor(item: T, target: T, after: boolean): ReorderDetail<T> | null {
    const items = this.options.items();
    const from = items.indexOf(item);
    const targetIndex = items.indexOf(target);
    if (from < 0 || targetIndex < 0 || item === target) return null;
    const remaining = items.filter((candidate) => candidate !== item);
    const to = remaining.indexOf(target) + (after ? 1 : 0);
    if (to < 0 || to === from) return null;
    return { item, from, to };
  }

  destroy(): void {
    this.host.removeEventListener('pointerdown', this.handlePointerDown);
    this.stopDrag();
  }

  private moveCompanions(item: T, target: T, after: boolean): void {
    const companions = this.options.companions?.(item) ?? [];
    const targetCompanions = this.options.companions?.(target) ?? [];

    for (let index = 0; index < companions.length; index += 1) {
      const companion = companions[index]!;
      const targetCompanion = targetCompanions[index];
      if (targetCompanion) {
        this.host.insertBefore(companion, after ? targetCompanion.nextSibling : targetCompanion);
      } else if (after) {
        this.host.insertBefore(companion, item.nextSibling);
      } else {
        this.host.insertBefore(companion, item);
      }
    }
  }

  private findItem(node: EventTarget | null): T | null {
    if (!(node instanceof Node)) return null;
    let current: Node | null = node;
    while (current) {
      const item = this.options.items().find((candidate) => candidate === current);
      if (item) return item;
      const root = current.getRootNode();
      current = root instanceof ShadowRoot ? root.host : current.parentNode;
    }
    return null;
  }

  private get axis(): 'x' | 'y' {
    return typeof this.options.axis === 'function'
      ? this.options.axis()
      : (this.options.axis ?? 'x');
  }

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    if (this.options.enabled && !this.options.enabled()) return;
    if (this.options.canStart && !this.options.canStart(event)) return;

    const item = this.findItem(
      event.composedPath().find((node): node is Element => node instanceof Element) ?? null,
    );
    if (!item || this.options.canDrag?.(item) === false) return;

    const handle = this.options.handle?.(item);
    if (this.options.handle) {
      const path = event.composedPath();
      if (!handle || !path.includes(handle)) return;
      event.preventDefault();
    }

    this.drag = {
      item,
      from: this.options.items().indexOf(item),
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false,
      nodes: Array.from(this.host.childNodes),
    };
    this.suppressClick = false;
    document.addEventListener('pointermove', this.handlePointerMove);
    document.addEventListener('pointerup', this.handlePointerUp);
    document.addEventListener('pointercancel', this.handlePointerCancel);
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag) return;

    drag.lastX = event.clientX;
    drag.lastY = event.clientY;

    if (!drag.moved) {
      if (
        Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) <
        (this.options.threshold ?? 4)
      ) {
        return;
      }
      drag.moved = true;
      this.host.setAttribute('data-reordering', '');
      this.options.onDragStart?.(drag.item);
      this.bindScrollListeners();
      this.startAutoScroll();
    }

    event.preventDefault();
    this.updateTarget(event.clientX, event.clientY);
  };

  private updateTarget(x: number, y: number): void {
    const drag = this.drag;
    if (!drag) return;

    const target =
      this.options.targetAtPoint?.(x, y) ?? this.findItem(document.elementFromPoint(x, y));
    if (!target || target === drag.item || this.options.canDrag?.(target) === false) return;

    const rect = this.options.rectOf?.(target) ?? layoutRect(target);
    const rtl = this.axis === 'x' && getComputedStyle(this.host).direction === 'rtl';
    const after =
      this.axis === 'y'
        ? y > rect.top + rect.height / 2
        : rtl
          ? x < rect.left + rect.width / 2
          : x > rect.left + rect.width / 2;
    this.move(drag.item, target, after, this.options.animateDragged ? undefined : drag.item);
  }

  private startAutoScroll(): void {
    if (this.scrollFrame) return;
    this.scrollFrame = requestAnimationFrame(this.autoScrollTick);
  }

  private stopAutoScroll(): void {
    if (!this.scrollFrame) return;
    cancelAnimationFrame(this.scrollFrame);
    this.scrollFrame = 0;
  }

  private bindScrollListeners(): void {
    if (this.scrollListenersBound) return;
    const drag = this.drag;
    if (!drag) return;
    const elements: HTMLElement[] = [];
    const add = (element: HTMLElement | null): void => {
      if (element && !elements.includes(element)) elements.push(element);
    };
    add(this.options.scrollContainer?.() ?? null);
    add(this.nearestScrollable(drag.item));
    let node: Node | null = this.host.parentNode;
    while (node) {
      if (node instanceof HTMLElement) {
        const style = getComputedStyle(node);
        if (/(auto|scroll)/.test(`${style.overflowX} ${style.overflowY}`)) add(node);
      }
      const rootNode = node.getRootNode();
      node = node.parentNode ?? (rootNode instanceof ShadowRoot ? rootNode.host : null);
    }
    this.scrollElements = elements;
    this.scrollListenersBound = true;
    for (const element of elements) {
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
      this.scrollElements = [];
      return;
    }
    this.scrollListenersBound = false;
    for (const element of this.scrollElements) {
      element.removeEventListener('scroll', this.handleScroll);
    }
    this.scrollElements = [];
    if (typeof document !== 'undefined') {
      document.removeEventListener('scroll', this.handleScroll, true);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('scroll', this.handleScroll);
    }
  }

  private readonly handleScroll = (): void => {
    const drag = this.drag;
    if (!drag?.moved) return;
    this.updateTarget(drag.lastX, drag.lastY);
  };

  private nearestScrollable(item: T): HTMLElement | null {
    let node: Node | null = item.parentNode;
    while (node) {
      if (node instanceof HTMLElement) {
        const style = getComputedStyle(node);
        const scrollable = /(auto|scroll)/.test(`${style.overflowX} ${style.overflowY}`);
        if (
          scrollable &&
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

  private edgeScroll(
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

  private readonly autoScrollTick = (): void => {
    const drag = this.drag;
    if (!drag?.moved) {
      this.scrollFrame = 0;
      return;
    }

    const container = this.options.scrollContainer?.() ?? this.nearestScrollable(drag.item);
    let scrolled = false;

    if (container) {
      const rect = container.getBoundingClientRect();
      const edge = this.options.scrollEdge ?? 48;
      const speed = this.options.scrollSpeed ?? 16;

      if (this.axis === 'y') {
        const delta = this.edgeScroll(drag.lastY, rect.top, rect.bottom, edge, speed);
        if (delta !== 0) {
          const before = container.scrollTop;
          container.scrollTop += delta;
          scrolled = container.scrollTop !== before;
        }
      } else {
        const delta = this.edgeScroll(drag.lastX, rect.left, rect.right, edge, speed);
        if (delta !== 0) {
          const before = container.scrollLeft;
          container.scrollLeft += delta;
          scrolled = container.scrollLeft !== before;
        }
      }
    }

    if (scrolled) this.updateTarget(drag.lastX, drag.lastY);
    this.scrollFrame = requestAnimationFrame(this.autoScrollTick);
  };

  private readonly handlePointerUp = (): void => {
    const drag = this.drag;
    if (!drag) return;

    if (drag.moved) {
      const to = this.options.items().indexOf(drag.item);
      if (to !== drag.from) {
        this.options.onReorder?.({ item: drag.item, from: drag.from, to });
      }
      this.suppressClick = true;
      window.setTimeout(() => {
        this.suppressClick = false;
      }, 0);
    }

    this.stopDrag();
  };

  private readonly handlePointerCancel = (): void => {
    const drag = this.drag;
    if (drag?.moved) this.host.replaceChildren(...drag.nodes);
    this.stopDrag();
  };

  private readonly handleClick = (event: MouseEvent): void => {
    if (!this.suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
    this.suppressClick = false;
    window.removeEventListener('click', this.handleClick, true);
  };

  private stopDrag(): void {
    const wasDragging = this.drag?.moved === true;
    this.drag = null;
    this.stopAutoScroll();
    this.clearScrollListeners();
    this.host.removeAttribute('data-reordering');
    document.removeEventListener('pointermove', this.handlePointerMove);
    document.removeEventListener('pointerup', this.handlePointerUp);
    document.removeEventListener('pointercancel', this.handlePointerCancel);

    if (wasDragging) {
      window.addEventListener('click', this.handleClick, true);
      window.setTimeout(() => {
        this.suppressClick = false;
        window.removeEventListener('click', this.handleClick, true);
      }, 0);
      this.options.onDragEnd?.();
    }
  }
}
