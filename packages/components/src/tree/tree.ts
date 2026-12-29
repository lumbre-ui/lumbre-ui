import { html, type PropertyValues } from 'lit';
import {
  defineElement,
  LumbreElement,
  reconcileKeyedChildren,
  resolveActiveKey,
  VirtualWindowWatcher,
  type KeyedChild,
  type ReconcileResult,
} from '@lumbre-ui/core';
import { msg } from '@lumbre-ui/core/i18n';
import { treeStyles } from './tree.styles.js';
import type { LmTreeItem } from './tree-item.js';
import './tree-item.js';
import {
  normalizeOverscan,
  normalizeRowHeight,
  reconcileVirtualItems,
  virtualWindowSize,
} from '../item/virtual.js';

export type TreeSelectionMode = 'none' | 'single' | 'multiple';

/** Position of a drop relative to the target row. */
export type TreeDropPosition = 'before' | 'after' | 'inside';

/** Interaction that requested a drop. */
export type TreeDropSource = 'pointer' | 'keyboard' | 'menu' | 'api';

/** Options for `requestDrop`. */
export interface TreeDropRequestOptions {
  /** Interaction that requested the drop. Defaults to `api`. */
  source?: TreeDropSource;
  /** Native drag transfer for pointer drags. */
  dataTransfer?: DataTransfer | null;
}

/** Detail of the cancelable `lm-drop` event. */
export interface TreeDropDetail {
  /** Target node element. */
  item: LmTreeItem;
  /** Target node value. */
  value: string;
  /** Drop position relative to the target row. */
  position: TreeDropPosition;
  /** Interaction that requested the drop. */
  source: TreeDropSource;
  /** Native drag transfer, or `null` for keyboard, menu or API requests. */
  dataTransfer: DataTransfer | null;
}

interface TreeEntry {
  item: LmTreeItem;
  depth: number;
  parent: LmTreeItem | null;
}

interface VirtualTreeNode {
  item: LmTreeItem;
  parent: VirtualTreeNode | null;
  children: VirtualTreeNode[];
}

const DEFAULT_ROW_HEIGHT = 32;
const DEFAULT_OVERSCAN = 4;

/**
 * A hierarchical tree of `lm-tree-item` elements with roving focus, selection,
 * lazy expansion, row actions, inline editing, per-row drop targets, keyed
 * child reconciliation and an opt-in virtual window for large trees.
 *
 * Expanding an item with `has-children` and no loaded children emits
 * `lm-expand`; the host can then reconcile child items. Drop targets stay
 * declarative: while a drag is over a row it receives `data-drop-target` and
 * `data-drop-position` (`before`, `after` or `inside`), and dropping emits a
 * cancelable `lm-drop` event without mutating the tree. With `virtual`, only
 * the visible window plus overscan stays mounted and rows expose `aria-setsize`
 * and `aria-posinset` while keyboard, expansion, editing, actions and drops
 * keep working across the whole tree.
 *
 * @summary Accessible tree with keyboard navigation, row actions and opt-in virtualization.
 *
 * @customElement lm-tree
 *
 * @slot - `lm-tree-item` elements.
 *
 * @part base - The tree container.
 * @part status - Visually hidden live region for drop announcements.
 *
 * @fires lm-change - Selection changed. `detail` has `value` and `values`.
 * @fires lm-expand - A lazy node needs children. `detail` has `item` and `value`.
 * @fires lm-edit-start - Inline editing started. `detail` has `item`, `value` and `label`.
 * @fires lm-edit-commit - Inline editing committed. `detail` has `item`, `value` and `label`.
 * @fires lm-edit-cancel - Inline editing cancelled. `detail` has `item`, `value` and `label`.
 * @fires lm-drop - Cancelable drop request. `detail` has `item`, `value`, `position`, `source` and `dataTransfer`.
 */
export class LmTree extends LumbreElement {
  static styles = treeStyles;

  static properties = {
    selectionMode: { attribute: 'selection-mode', type: String, reflect: true },
    value: { type: String },
    label: { type: String },
    editable: { type: Boolean, reflect: true },
    dropTargets: { attribute: 'drop-targets', type: Boolean, reflect: true },
    virtual: { type: Boolean, reflect: true },
    rowHeight: { attribute: 'row-height', type: Number, reflect: true },
    overscan: { type: Number, reflect: true },
  };

  /** Selection behavior. */
  declare selectionMode: TreeSelectionMode;
  /** Selected value in single-selection mode. */
  declare value: string;
  /** Accessible name for the tree. */
  declare label: string;
  /** Enables inline editing with F2. */
  declare editable: boolean;
  /** Enables per-row drop targets and keyboard drop requests. */
  declare dropTargets: boolean;
  /** Enables the bounded virtual window for large trees. */
  declare virtual: boolean;
  /** Fixed row height in pixels when `virtual` is enabled. */
  declare rowHeight: number;
  /** Rows kept above and below the viewport when `virtual` is enabled. */
  declare overscan: number;

  private activeValue = '';
  private announcement = '';
  private observer: MutationObserver | null = null;
  private dropTarget: LmTreeItem | null = null;
  private dragDepth = 0;
  private virtualRoots: VirtualTreeNode[] | null = null;
  private virtualNodeByItem = new Map<LmTreeItem, VirtualTreeNode>();
  private virtualFlatItems: LmTreeItem[] = [];
  private virtualVisibleCache: TreeEntry[] | null = null;
  private renderedVirtualItems = new Set<LmTreeItem>();
  private virtualViewportHeight = 0;
  private observedVirtualViewport: HTMLElement | null = null;
  private virtualResizeObserver: ResizeObserver | null = null;
  private readonly virtualWindow = this.createVirtualWindow();

  constructor() {
    super();
    this.selectionMode = 'single';
    this.value = '';
    this.label = '';
    this.editable = false;
    this.dropTargets = false;
    this.virtual = false;
    this.rowHeight = DEFAULT_ROW_HEIGHT;
    this.overscan = DEFAULT_OVERSCAN;
  }

  private createVirtualWindow(): VirtualWindowWatcher {
    return new VirtualWindowWatcher({
      count: () => (this.virtual && this.virtualRoots ? this.visibleEntries().length : 0),
      rowHeight: () => this.resolvedRowHeight,
      windowSize: () =>
        virtualWindowSize(
          this.virtualViewportHeight,
          this.resolvedRowHeight,
          this.resolvedOverscan,
        ),
      overscan: () => this.resolvedOverscan,
      scrollElement: () => this.virtualScrollElement,
      onChange: () => {
        if (this.virtual) this.requestUpdate();
      },
    });
  }

  private get resolvedRowHeight(): number {
    return normalizeRowHeight(this.rowHeight, DEFAULT_ROW_HEIGHT);
  }

  private get resolvedOverscan(): number {
    return normalizeOverscan(this.overscan);
  }

  private get virtualScrollElement(): HTMLElement | null {
    if (typeof window === 'undefined' || !this.virtual || !this.isConnected) return null;
    return this;
  }

  /** Selected values, in DOM order. */
  get selectedValues(): string[] {
    return this.items()
      .filter((item) => item.selected)
      .map((item) => item.value);
  }

  /** Value of the item currently being edited, or `null`. */
  get editingValue(): string | null {
    return this.items().find((item) => item.editing)?.value ?? null;
  }

  /** Selects or deselects a node by value. */
  select(value: string, selected = true, emit = true): void {
    const target = this.itemByValue(value);
    if (!target || target.disabled || this.selectionMode === 'none') return;

    if (this.selectionMode === 'single') {
      for (const item of this.items()) item.selected = item === target;
      this.value = value;
      this.activeValue = value;
    } else {
      target.selected = selected;
      if (selected) this.activeValue = value;
    }
    this.syncItems();
    if (emit) this.emitChange();
  }

  /** Starts inline editing for the node with the given value. */
  startEdit(value: string): boolean {
    const item = this.itemByValue(value);
    if (!item || item.disabled) return false;

    const editing = this.editingValue;
    if (editing && editing !== value) {
      this.itemByValue(editing)?.cancelEdit();
    }

    this.activeValue = value;
    this.focusItem(value);
    return item.startEdit();
  }

  /** Commits the active inline edit, optionally with an explicit label. */
  commitEdit(label?: string): boolean {
    const editing = this.editingValue;
    if (!editing) return false;
    return this.itemByValue(editing)?.commitEdit(label) ?? false;
  }

  /** Cancels the active inline edit. */
  cancelEdit(): boolean {
    const editing = this.editingValue;
    if (!editing) return false;
    return this.itemByValue(editing)?.cancelEdit() ?? false;
  }

  /**
   * Emits a cancelable `lm-drop` for a node without mutating the tree.
   *
   * Keyboard, menu and API callers can use it to reuse the pointer drop
   * contract. Returns `true` when the event was emitted and not canceled, and
   * `false` when drop targets are disabled, the node is missing or disabled,
   * or a listener called `preventDefault()`.
   */
  requestDrop(
    value: string,
    position: TreeDropPosition,
    options: TreeDropRequestOptions = {},
  ): boolean {
    if (!this.dropTargets) return false;
    const item = this.itemByValue(value);
    if (!item || item.disabled) return false;
    const source = options.source ?? 'api';
    const detail: TreeDropDetail = {
      item,
      value: item.value,
      position,
      source,
      dataTransfer: options.dataTransfer ?? null,
    };
    if (source === 'keyboard' || source === 'menu') {
      this.announceDrop(item.label || item.value, position);
    }
    const event = this.emit('lm-drop', detail, { cancelable: true });
    return !event.defaultPrevented;
  }

  /**
   * Reconciles tree children under the tree root or under `parent` by value
   * key without rebuilding existing nodes. Selection, expansion, active item
   * focus and scroll are preserved, and a missing active item falls back to
   * the selected enabled item or the first enabled visible item.
   */
  reconcile(
    items: readonly KeyedChild<LmTreeItem>[],
    parent: LmTreeItem | null = null,
  ): ReconcileResult<LmTreeItem> {
    const virtualMode = Boolean(this.virtual && this.virtualRoots);
    if (virtualMode) return this.reconcileVirtual(items, parent);
    if (parent && !this.contains(parent)) {
      return { elements: [], created: [], reused: [], removed: [] };
    }
    const scroll = { top: this.scrollTop, left: this.scrollLeft };
    const activeKey = this.activeValue;
    const hadFocus = this.containsComposed(this.deepActiveElement());
    const descriptors = this.describeChildren(items);
    const result = reconcileKeyedChildren<LmTreeItem>(parent ?? this, descriptors, {
      keyOf: (node) => node.value,
    });
    this.activeValue = activeKey;
    this.syncItems();
    if (
      this.selectionMode === 'single' &&
      this.value &&
      !this.itemByValue(this.value)
    ) {
      this.value = '';
    }
    if (hadFocus) {
      const active = this.itemByValue(this.activeValue);
      active?.focus({ preventScroll: true });
    }
    this.scrollTop = scroll.top;
    this.scrollLeft = scroll.left;
    return result;
  }

  private describeChildren(
    items: readonly KeyedChild<LmTreeItem>[],
  ): KeyedChild<LmTreeItem>[] {
    return items.map((item) => {
      const ensure = (node: LmTreeItem): LmTreeItem => {
        node.value = item.key;
        return node;
      };
      const descriptor: KeyedChild<LmTreeItem> = { key: item.key, update: item.update };
      const create = item.create;
      if (item.element) descriptor.element = ensure(item.element);
      else if (create) descriptor.create = () => ensure(create());
      else {
        descriptor.create = () => {
          const node = document.createElement('lm-tree-item') as LmTreeItem;
          node.value = item.key;
          return node;
        };
      }
      return descriptor;
    });
  }

  private reconcileVirtual(
    items: readonly KeyedChild<LmTreeItem>[],
    parent: LmTreeItem | null,
  ): ReconcileResult<LmTreeItem> {
    const parentNode = parent ? (this.virtualNodeByItem.get(parent) ?? null) : null;
    if (parent && !parentNode) {
      return { elements: [], created: [], reused: [], removed: [] };
    }
    const scroll = { top: this.scrollTop, left: this.scrollLeft };
    const activeKey = this.activeValue;
    const hadFocus = this.containsComposed(this.deepActiveElement());
    const existingNodes = parentNode ? parentNode.children : (this.virtualRoots ?? []);
    const existingNodesByItem = new Map<LmTreeItem, VirtualTreeNode>(
      existingNodes.map((node): [LmTreeItem, VirtualTreeNode] => [node.item, node]),
    );
    const result = reconcileVirtualItems<LmTreeItem>(
      existingNodes.map((node) => node.item),
      this.describeChildren(items),
      {
        keyOf: (node) => node.value,
        create: (key) => {
          const node = document.createElement('lm-tree-item') as LmTreeItem;
          node.value = key;
          return node;
        },
      },
    );
    const requested = new Set(result.elements);
    for (const node of existingNodes) {
      if (!requested.has(node.item)) this.removeVirtualNode(node);
    }
    const nextNodes = result.elements.map((element) => {
      const direct = existingNodesByItem.get(element);
      if (direct) {
        direct.parent = parentNode;
        return direct;
      }
      const existing = this.virtualNodeByItem.get(element);
      if (existing) {
        if (existing.parent) {
          existing.parent.children = existing.parent.children.filter((node) => node !== existing);
        }
        existing.parent = parentNode;
        return existing;
      }
      return this.adoptVirtualNode(element, parentNode);
    });
    if (parentNode) parentNode.children = nextNodes;
    else this.virtualRoots = nextNodes;
    this.invalidateVirtualVisible();
    this.rebuildVirtualIndex();
    this.applyVirtualTreeAttributes();
    this.activeValue = activeKey;
    this.requestUpdate();
    this.syncItems();
    if (this.selectionMode === 'single' && this.value && !this.itemByValue(this.value)) {
      this.value = '';
    }
    if (hadFocus) {
      const active = this.itemByValue(this.activeValue);
      if (active && this.renderedVirtualItems.has(active)) {
        active.focus({ preventScroll: true });
      } else {
        const fallback = this.visibleEntries().find(
          (entry) => this.renderedVirtualItems.has(entry.item) && !entry.item.disabled,
        )?.item;
        fallback?.focus({ preventScroll: true });
      }
    }
    this.scrollTop = scroll.top;
    this.scrollLeft = scroll.left;
    return result;
  }

  private adoptVirtualNode(
    item: LmTreeItem,
    parent: VirtualTreeNode | null,
  ): VirtualTreeNode {
    const node: VirtualTreeNode = { item, parent, children: [] };
    const nested = [...(item.children ?? [])].filter(
      (child): child is LmTreeItem => child.localName === 'lm-tree-item',
    );
    for (const child of nested) child.remove();
    node.children = nested.map((child) => this.adoptVirtualNode(child, node));
    return node;
  }

  private removeVirtualNode(node: VirtualTreeNode): void {
    for (const child of node.children) this.removeVirtualNode(child);
    node.item.removeAttribute('data-lm-virtual');
    node.item.removeAttribute('data-lm-virtual-children');
    node.item.style.removeProperty('--lm-row-height');
    node.item.style.removeProperty('--lm-tree-depth');
    node.item.remove();
  }

  private rebuildVirtualIndex(): void {
    this.virtualNodeByItem.clear();
    const flat: LmTreeItem[] = [];
    const walk = (nodes: readonly VirtualTreeNode[]): void => {
      for (const node of nodes) {
        this.virtualNodeByItem.set(node.item, node);
        flat.push(node.item);
        walk(node.children);
      }
    };
    walk(this.virtualRoots ?? []);
    this.virtualFlatItems = flat;
  }

  private invalidateVirtualVisible(): void {
    this.virtualVisibleCache = null;
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (typeof document === 'undefined') return;
    if (this.virtual && !this.virtualRoots) this.captureVirtual();
    else if (!this.virtual && this.virtualRoots) this.restoreVirtual();
    else if (this.virtual && (changed.has('rowHeight') || changed.has('overscan'))) {
      this.applyVirtualTreeAttributes();
    }
    if (changed.has('virtual')) this.virtualWindow.refresh();
  }

  private captureVirtual(): void {
    const rootItems = [...(this.children ?? [])].filter(
      (child): child is LmTreeItem => child.localName === 'lm-tree-item',
    );
    for (const item of rootItems) item.remove();
    const adopt = (item: LmTreeItem, parent: VirtualTreeNode | null): VirtualTreeNode => {
      const nested = [...(item.children ?? [])].filter(
        (child): child is LmTreeItem => child.localName === 'lm-tree-item',
      );
      for (const child of nested) child.remove();
      const node: VirtualTreeNode = { item, parent, children: [] };
      node.children = nested.map((child) => adopt(child, node));
      return node;
    };
    this.virtualRoots = rootItems.map((item) => adopt(item, null));
    this.invalidateVirtualVisible();
    this.rebuildVirtualIndex();
    this.applyVirtualTreeAttributes();
    this.virtualWindow.alignTo(0);
    this.virtualWindow.refresh();
  }

  private restoreVirtual(): void {
    this.clearDropTarget();
    const roots = this.virtualRoots ?? [];
    for (const item of this.virtualFlatItems) {
      if (item.parentElement === this) item.remove();
      item.removeAttribute('data-lm-virtual');
      item.removeAttribute('data-lm-virtual-children');
      item.style.removeProperty('--lm-row-height');
      item.style.removeProperty('--lm-tree-depth');
      item.requestUpdate();
    }
    const build = (node: VirtualTreeNode): void => {
      for (const child of node.children) build(child);
      for (const child of node.children) node.item.append(child.item);
    };
    for (const root of roots) {
      build(root);
      this.append(root.item);
    }
    this.virtualRoots = null;
    this.virtualNodeByItem.clear();
    this.virtualFlatItems = [];
    this.invalidateVirtualVisible();
    this.renderedVirtualItems = new Set();
    this.virtualViewportHeight = 0;
    this.syncVirtualObserver(null);
    this.virtualWindow.refresh();
  }

  private applyVirtualTreeAttributes(): void {
    for (const item of this.virtualFlatItems) {
      const node = this.virtualNodeByItem.get(item);
      item.setAttribute('data-lm-virtual', '');
      item.style.setProperty('--lm-row-height', `${this.resolvedRowHeight}px`);
      const hasChildren = Boolean(node && node.children.length > 0);
      const hadChildren = item.hasAttribute('data-lm-virtual-children');
      if (hasChildren) item.setAttribute('data-lm-virtual-children', '');
      else item.removeAttribute('data-lm-virtual-children');
      if (hasChildren !== hadChildren) item.requestUpdate();
    }
  }

  private visibleVirtualEntries(): TreeEntry[] {
    if (this.virtualVisibleCache) return this.virtualVisibleCache;
    const entries: TreeEntry[] = [];
    const walk = (
      nodes: readonly VirtualTreeNode[],
      depth: number,
      parent: LmTreeItem | null,
    ): void => {
      for (const node of nodes) {
        entries.push({ item: node.item, depth, parent });
        if (node.item.expanded) walk(node.children, depth + 1, node.item);
      }
    };
    walk(this.virtualRoots ?? [], 1, null);
    this.virtualVisibleCache = entries;
    return entries;
  }

  private syncVirtualDom(): void {
    if (!this.virtual || !this.virtualRoots) return;
    const entries = this.visibleEntries();
    const start = this.virtualWindow.startIndex;
    const end = this.virtualWindow.endIndex;
    const desired = entries.slice(start, end);
    const desiredSet = new Set(desired.map((entry) => entry.item));
    for (const item of this.virtualFlatItems) {
      if (item.parentElement === this && !desiredSet.has(item)) item.remove();
    }
    let anchor: Element | null = null;
    for (let index = desired.length - 1; index >= 0; index -= 1) {
      const entry = desired[index]!;
      const item = entry.item;
      const depth = String(entry.depth - 1);
      if (item.style.getPropertyValue('--lm-tree-depth') !== depth) {
        item.style.setProperty('--lm-tree-depth', depth);
      }
      if (item.parentElement !== this || item.nextElementSibling !== anchor) {
        this.insertBefore(item, anchor);
      }
      anchor = item;
    }
    this.renderedVirtualItems = desiredSet;
    if (this.dropTarget && !desiredSet.has(this.dropTarget)) this.clearDropTarget();
    this.observer?.takeRecords();
  }

  private revealVirtualIndex(index: number): boolean {
    if (!this.virtual || !this.virtualRoots || index < 0) return false;
    const entries = this.visibleEntries();
    const entryIndex = index;
    if (entryIndex < 0 || entryIndex >= entries.length) return false;
    const windowChanged = entryIndex < this.virtualWindow.startIndex || entryIndex >= this.virtualWindow.endIndex;
    if (windowChanged) this.virtualWindow.alignTo(entryIndex);
    const rowHeight = this.resolvedRowHeight;
    if (this.clientHeight > 0) {
      const top = entryIndex * rowHeight;
      if (top < this.scrollTop) this.scrollTop = top;
      else if (top + rowHeight > this.scrollTop + this.clientHeight) {
        this.scrollTop = top + rowHeight - this.clientHeight;
      }
    } else if (windowChanged) {
      this.virtualWindow.scrollToIndex(entryIndex);
    }
    return windowChanged;
  }

  private syncVirtualObserver(target: HTMLElement | null): void {
    if (typeof ResizeObserver === 'undefined') return;
    if (this.observedVirtualViewport === target) return;
    if (this.observedVirtualViewport) {
      this.virtualResizeObserver?.unobserve(this.observedVirtualViewport);
    }
    this.observedVirtualViewport = target;
    if (!target) return;
    if (!this.virtualResizeObserver) {
      this.virtualResizeObserver = new ResizeObserver(() => {
        this.measureVirtualViewport();
      });
    }
    this.virtualResizeObserver.observe(target);
  }

  private measureVirtualViewport(): void {
    if (!this.virtual) {
      this.syncVirtualObserver(null);
      return;
    }
    this.syncVirtualObserver(this);
    const measured = this.clientHeight || this.getBoundingClientRect?.().height || 0;
    const next = Math.max(0, Math.round(measured));
    if (next !== this.virtualViewportHeight) {
      this.virtualViewportHeight = next;
      this.requestUpdate();
    }
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener('click', this.handleClick);
    this.addEventListener('keydown', this.handleKeydown);
    this.addEventListener('lm-toggle', this.handleToggle);
    this.addEventListener('dragenter', this.handleDragEnter);
    this.addEventListener('dragover', this.handleDragOver);
    this.addEventListener('dragleave', this.handleDragLeave);
    this.addEventListener('drop', this.handleDrop);
    if (typeof MutationObserver !== 'undefined') {
      this.observer = new MutationObserver(() => {
        if (this.virtual) this.invalidateVirtualVisible();
        this.requestUpdate();
      });
      this.observer.observe(this, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['expanded', 'disabled', 'selected', 'has-children'],
      });
    }
    if (this.virtual) {
      this.virtualWindow.refresh();
      this.requestUpdate();
    }
  }

  override disconnectedCallback(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.removeEventListener('click', this.handleClick);
    this.removeEventListener('keydown', this.handleKeydown);
    this.removeEventListener('lm-toggle', this.handleToggle);
    this.removeEventListener('dragenter', this.handleDragEnter);
    this.removeEventListener('dragover', this.handleDragOver);
    this.removeEventListener('dragleave', this.handleDragLeave);
    this.removeEventListener('drop', this.handleDrop);
    this.dragDepth = 0;
    this.clearDropTarget();
    this.syncVirtualObserver(null);
    this.virtualResizeObserver?.disconnect();
    this.virtualResizeObserver = null;
    this.virtualWindow.refresh();
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    if (this.virtual) {
      this.virtualWindow.refresh();
      this.measureVirtualViewport();
    } else {
      this.virtualWindow.refresh();
    }
    this.syncItems();
    if (changed.has('dropTargets') && !this.dropTargets) this.clearDropTarget();
    if (changed.has('value') && this.selectionMode === 'single') {
      const current = this.selectedValues[0];
      if (this.value && this.value !== current) this.select(this.value, true, false);
    }
  }

  protected render() {
    const virtual = Boolean(this.virtual);
    const rowHeight = this.resolvedRowHeight;
    const count = virtual && this.virtualRoots ? this.visibleEntries().length : 0;
    const start = virtual ? this.virtualWindow.startIndex : 0;
    const end = virtual ? this.virtualWindow.endIndex : 0;
    const virtualStyle = virtual
      ? `--lm-row-height: ${rowHeight}px; padding-block-start: ${start * rowHeight}px; padding-block-end: ${Math.max(0, count - end) * rowHeight}px;`
      : undefined;
    return html`<div
        part="base"
        class="base"
        role="tree"
        aria-label=${this.label || msg('Tree', { id: 'tree.label' })}
        aria-multiselectable=${this.selectionMode === 'multiple' ? 'true' : undefined}
        style=${virtualStyle}
      >
        <slot @slotchange=${this.handleSlotChange}></slot>
      </div>
      <div part="status" class="status" role="status" aria-live="polite" aria-atomic="true">
        ${this.announcement}
      </div>`;
  }

  private handleSlotChange = (): void => {
    this.syncItems();
  };

  private readonly handleDragEnter = (event: DragEvent): void => {
    if (!this.dropTargets) return;
    this.dragDepth += 1;
    this.updateDropVisual(event);
  };

  private readonly handleDragOver = (event: DragEvent): void => {
    if (!this.dropTargets) return;
    this.updateDropVisual(event);
  };

  private readonly handleDragLeave = (event: DragEvent): void => {
    if (!this.dropTargets) return;
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (this.dragDepth === 0 || !this.containsComposed(event.relatedTarget as Node | null)) {
      this.clearDropTarget();
    }
  };

  private readonly handleDrop = (event: DragEvent): void => {
    if (!this.dropTargets) return;
    const item = this.itemFromEvent(event);
    const position = item ? this.dropPositionFor(event, item) : null;
    this.dragDepth = 0;
    this.clearDropTarget();
    if (!item || item.disabled || !position) return;
    event.preventDefault();
    this.requestDrop(item.value, position, {
      source: 'pointer',
      dataTransfer: event.dataTransfer ?? null,
    });
  };

  private updateDropVisual(event: DragEvent): void {
    const item = this.itemFromEvent(event);
    if (!item || item.disabled) {
      this.clearDropTarget();
      return;
    }
    const position = this.dropPositionFor(event, item);
    if (this.dropTarget && this.dropTarget !== item) this.clearDropTarget();
    this.dropTarget = item;
    item.setAttribute('data-drop-target', '');
    item.setAttribute('data-drop-position', position);
    event.preventDefault();
  }

  private clearDropTarget(): void {
    if (this.dropTarget) {
      this.dropTarget.removeAttribute('data-drop-target');
      this.dropTarget.removeAttribute('data-drop-position');
    }
    for (const item of this.items()) {
      if (!item.hasAttribute('data-drop-target')) continue;
      item.removeAttribute('data-drop-target');
      item.removeAttribute('data-drop-position');
    }
    this.dropTarget = null;
  }

  private dropPositionFor(event: DragEvent, item: LmTreeItem): TreeDropPosition {
    const row = item.shadowRoot?.querySelector<HTMLElement>('[part~="row"]') ?? item;
    const rect = row.getBoundingClientRect();
    if (!(rect.height > 0)) return 'inside';
    const ratio = (event.clientY - rect.top) / rect.height;
    if (ratio < 0.25) return 'before';
    if (ratio > 0.75) return 'after';
    return 'inside';
  }

  private readonly handleClick = (event: Event): void => {
    if (this.isNestedControlEvent(event)) return;
    const item = this.itemFromEvent(event);
    if (!item || item.disabled) return;
    this.activeValue = item.value;
    if (this.selectionMode !== 'none') this.select(item.value, !item.selected);
    this.focusItem(item.value);
  };

  private readonly handleToggle = (event: Event): void => {
    const detail = (event as CustomEvent<{ value: string; expanded: boolean }>).detail;
    const item = this.itemByValue(detail?.value ?? '');
    if (!item || !detail?.expanded) return;
    if (item.hasChildren && !this.hasLoadedChildren(item)) {
      this.emit('lm-expand', { item, value: item.value });
    }
    if (this.virtualRoots) {
      this.invalidateVirtualVisible();
      this.requestUpdate();
    }
    this.syncItems();
  };

  private readonly handleKeydown = (event: KeyboardEvent): void => {
    if (this.isNestedControlEvent(event)) return;
    const item = this.itemFromEvent(event);
    if (!item) return;
    const entries = this.visibleEntries();
    const index = entries.findIndex((entry) => entry.item === item);
    if (index < 0) return;

    if (event.key === 'F2' && this.editable) {
      if (item.disabled) return;
      event.preventDefault();
      this.startEdit(item.value);
      return;
    }

    if (
      this.dropTargets &&
      event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      (event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === 'Enter')
    ) {
      if (item.disabled) return;
      const position: TreeDropPosition =
        event.key === 'ArrowUp' ? 'before' : event.key === 'ArrowDown' ? 'after' : 'inside';
      event.preventDefault();
      this.requestDrop(item.value, position, { source: 'keyboard' });
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const step = event.key === 'ArrowDown' ? 1 : -1;
      for (let cursor = index + step; cursor >= 0 && cursor < entries.length; cursor += step) {
        const candidate = entries[cursor]?.item;
        if (!candidate || candidate.disabled) continue;
        event.preventDefault();
        this.focusItem(candidate.value);
        return;
      }
      return;
    }

    if (event.key === 'Home' || event.key === 'End') {
      const enabled = entries.filter((entry) => !entry.item.disabled);
      const target = event.key === 'Home' ? enabled[0] : enabled[enabled.length - 1];
      if (!target) return;
      event.preventDefault();
      this.focusItem(target.item.value);
      return;
    }

    if (event.key === 'ArrowRight') {
      if (item.disabled) return;
      if (item.hasNestedItems && !item.expanded) {
        event.preventDefault();
        this.setExpanded(item, true);
      } else {
        const child = this.firstEnabledChildItem(item);
        if (child) {
          event.preventDefault();
          this.focusItem(child.value);
        }
      }
      return;
    }

    if (event.key === 'ArrowLeft') {
      if (item.expanded) {
        event.preventDefault();
        this.setExpanded(item, false);
      } else {
        let parent = entries[index]?.parent;
        while (parent?.disabled) parent = this.parentOf(parent);
        if (parent) {
          event.preventDefault();
          this.focusItem(parent.value);
        }
      }
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      if (this.selectionMode === 'none') return;
      event.preventDefault();
      this.select(item.value, !item.selected);
    }
  };

  private isNestedControlEvent(event: Event): boolean {
    return event.composedPath().some((node) => {
      if (!(node instanceof HTMLElement)) return false;
      if (node.getAttribute('slot') === 'actions') return true;
      return node.matches(
        'button, a, input, select, textarea, [contenteditable=""], [contenteditable="true"]',
      );
    });
  }

  private setExpanded(item: LmTreeItem, expanded: boolean): void {
    item.expanded = expanded;
    if (expanded && item.hasChildren && !this.hasLoadedChildren(item)) {
      this.emit('lm-expand', { item, value: item.value });
    }
    if (this.virtualRoots) {
      this.invalidateVirtualVisible();
      this.requestUpdate();
    }
    this.syncItems();
  }

  private hasLoadedChildren(item: LmTreeItem): boolean {
    if (this.virtualRoots) {
      return (this.virtualNodeByItem.get(item)?.children.length ?? 0) > 0;
    }
    return [...item.children].some((child) => child.localName === 'lm-tree-item');
  }

  private firstEnabledChildItem(item: LmTreeItem): LmTreeItem | null {
    if (this.virtualRoots) {
      return (
        this.virtualNodeByItem
          .get(item)
          ?.children.find((child) => !child.item.disabled)?.item ?? null
      );
    }
    return (
      [...item.children].find(
        (child): child is LmTreeItem =>
          child.localName === 'lm-tree-item' && !(child as LmTreeItem).disabled,
      ) ?? null
    );
  }

  private parentOf(item: LmTreeItem): LmTreeItem | undefined {
    if (this.virtualRoots) {
      return this.virtualNodeByItem.get(item)?.parent?.item;
    }
    let parent = item.parentElement;
    while (parent) {
      if (parent.localName === 'lm-tree-item') return parent as LmTreeItem;
      parent = parent.parentElement;
    }
    return undefined;
  }

  private itemFromEvent(event: Event): LmTreeItem | null {
    return (
      event
        .composedPath()
        .find(
          (node): node is LmTreeItem =>
            node instanceof HTMLElement && node.localName === 'lm-tree-item',
        ) ?? null
    );
  }

  private items(): LmTreeItem[] {
    if (this.virtualRoots) return [...this.virtualFlatItems];
    return [...this.querySelectorAll<LmTreeItem>('lm-tree-item')];
  }

  private itemByValue(value: string): LmTreeItem | undefined {
    return this.items().find((item) => item.value === value);
  }

  private visibleEntries(): TreeEntry[] {
    if (this.virtualRoots) return this.visibleVirtualEntries();
    const entries: TreeEntry[] = [];
    const walk = (parent: LmTreeItem | LmTree, depth: number, parentItem: LmTreeItem | null) => {
      for (const child of [...parent.children]) {
        if (child.localName !== 'lm-tree-item') continue;
        const item = child as LmTreeItem;
        entries.push({ item, depth, parent: parentItem });
        if (item.expanded) walk(item, depth + 1, item);
      }
    };
    walk(this, 1, null);
    return entries;
  }

  private syncItems(): void {
    if (this.virtual && this.virtualRoots) this.syncVirtualDom();
    const selectable = this.selectionMode !== 'none';
    const entries = this.visibleEntries();
    const enabled = entries.filter((entry) => !entry.item.disabled).map((entry) => entry.item);
    const selected = enabled.find((item) => item.selected)?.value ?? '';
    this.activeValue = resolveActiveKey(
      this.activeValue,
      enabled.map((item) => item.value),
      selected ? [selected] : [],
    );

    const virtualMode = Boolean(this.virtual && this.virtualRoots);
    let tabStop = this.activeValue;
    let renderedEntries: Array<{ entry: TreeEntry; index: number }> = entries.map(
      (entry, index) => ({ entry, index }),
    );
    if (virtualMode) {
      const rendered = this.renderedVirtualItems;
      const activeEntry = entries.find(
        (entry) => entry.item.value === this.activeValue && !entry.item.disabled,
      );
      if (!activeEntry || !rendered.has(activeEntry.item)) {
        const fallback = entries.find(
          (entry) => rendered.has(entry.item) && !entry.item.disabled,
        );
        tabStop = fallback?.item.value ?? '';
      }
      const start = this.virtualWindow.startIndex;
      const end = this.virtualWindow.endIndex;
      renderedEntries = [];
      for (let index = start; index < end; index += 1) {
        const entry = entries[index];
        if (entry) renderedEntries.push({ entry, index });
      }
    }

    const total = entries.length;
    for (const { entry, index } of renderedEntries) {
      const { item, depth } = entry;
      item.syncSemantics({
        role: 'treeitem',
        tabindex: item.value === tabStop && !item.disabled ? '0' : '-1',
        'aria-level': String(depth),
        'aria-expanded': item.hasNestedItems ? (item.expanded ? 'true' : 'false') : null,
        'aria-selected': selectable ? (item.selected ? 'true' : 'false') : null,
        'aria-disabled': item.disabled ? 'true' : null,
        'aria-posinset': virtualMode ? String(index + 1) : null,
        'aria-setsize': virtualMode ? String(total) : null,
      });
    }
  }

  private focusItem(value: string): void {
    const item = this.itemByValue(value);
    if (!item) return;
    this.activeValue = value;
    if (this.virtual && this.virtualRoots) {
      const entries = this.visibleEntries();
      const index = entries.findIndex((entry) => entry.item === item);
      const windowChanged = this.revealVirtualIndex(index);
      if (windowChanged) this.requestUpdate();
      this.syncItems();
      item.focus({ preventScroll: true });
      return;
    }
    item.focus();
    this.syncItems();
  }

  private announceDrop(label: string, position: TreeDropPosition): void {
    const prefix =
      position === 'before'
        ? msg('Drop before', { id: 'item.dropBefore' })
        : position === 'after'
          ? msg('Drop after', { id: 'item.dropAfter' })
          : msg('Drop inside', { id: 'item.dropInside' });
    const message = `${prefix}: ${label}`;
    if (this.announcement === message) {
      this.announcement = '';
      this.requestUpdate();
      void this.updateComplete.then(() => {
        this.announcement = message;
        this.requestUpdate();
      });
      return;
    }
    this.announcement = message;
    this.requestUpdate();
  }

  private deepActiveElement(): Element | null {
    if (typeof document === 'undefined') return null;
    let active: Element | null = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return active;
  }

  private containsComposed(node: Node | null): boolean {
    let current: Node | null = node;
    while (current) {
      if (current === this) return true;
      if (current.parentNode) current = current.parentNode;
      else if (current instanceof ShadowRoot) current = current.host;
      else break;
    }
    return false;
  }

  private emitChange(): void {
    this.emit('lm-change', {
      value: this.selectionMode === 'single' ? this.value : (this.selectedValues[0] ?? ''),
      values: this.selectedValues,
    });
  }
}

defineElement('lm-tree', LmTree);

declare global {
  interface HTMLElementTagNameMap {
    'lm-tree': LmTree;
  }
}
