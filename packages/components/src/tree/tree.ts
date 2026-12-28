import { html, type PropertyValues } from 'lit';
import {
  defineElement,
  LumbreElement,
  reconcileKeyedChildren,
  resolveActiveKey,
  type KeyedChild,
  type ReconcileResult,
} from '@lumbre-ui/core';
import { msg } from '@lumbre-ui/core/i18n';
import { treeStyles } from './tree.styles.js';
import type { LmTreeItem } from './tree-item.js';
import './tree-item.js';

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

/**
 * A hierarchical tree of `lm-tree-item` elements with roving focus, selection,
 * lazy expansion, row actions, inline editing, per-row drop targets and keyed
 * child reconciliation.
 *
 * Expanding an item with `has-children` and no loaded children emits
 * `lm-expand`; the host can then append child items. Drop targets stay
 * declarative: while a drag is over a row it receives `data-drop-target` and
 * `data-drop-position` (`before`, `after` or `inside`), and dropping emits a
 * cancelable `lm-drop` event without mutating the tree.
 *
 * @summary Accessible tree with keyboard navigation, row drop targets and keyed updates.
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

  private activeValue = '';
  private announcement = '';
  private observer: MutationObserver | null = null;
  private dropTarget: LmTreeItem | null = null;
  private dragDepth = 0;

  constructor() {
    super();
    this.selectionMode = 'single';
    this.value = '';
    this.label = '';
    this.editable = false;
    this.dropTargets = false;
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
    if (parent && !this.contains(parent)) {
      return { elements: [], created: [], reused: [], removed: [] };
    }
    const scroll = { top: this.scrollTop, left: this.scrollLeft };
    const activeKey = this.activeValue;
    const hadFocus = this.containsComposed(this.deepActiveElement());
    const descriptors: KeyedChild<LmTreeItem>[] = items.map((item) => {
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
      this.observer = new MutationObserver(() => this.requestUpdate());
      this.observer.observe(this, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['expanded', 'disabled', 'selected', 'has-children'],
      });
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
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    this.syncItems();
    if (changed.has('dropTargets') && !this.dropTargets) this.clearDropTarget();
    if (changed.has('value') && this.selectionMode === 'single') {
      const current = this.selectedValues[0];
      if (this.value && this.value !== current) this.select(this.value, true, false);
    }
  }

  protected render() {
    return html`<div
        part="base"
        class="base"
        role="tree"
        aria-label=${this.label || msg('Tree', { id: 'tree.label' })}
        aria-multiselectable=${this.selectionMode === 'multiple' ? 'true' : undefined}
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
    this.syncItems();
  }

  private hasLoadedChildren(item: LmTreeItem): boolean {
    return [...item.children].some((child) => child.localName === 'lm-tree-item');
  }

  private firstEnabledChildItem(item: LmTreeItem): LmTreeItem | null {
    return (
      [...item.children].find(
        (child): child is LmTreeItem =>
          child.localName === 'lm-tree-item' && !(child as LmTreeItem).disabled,
      ) ?? null
    );
  }

  private parentOf(item: LmTreeItem): LmTreeItem | undefined {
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
    return [...this.querySelectorAll<LmTreeItem>('lm-tree-item')];
  }

  private itemByValue(value: string): LmTreeItem | undefined {
    return this.items().find((item) => item.value === value);
  }

  private visibleEntries(): TreeEntry[] {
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
    const selectable = this.selectionMode !== 'none';
    const entries = this.visibleEntries();
    const enabled = entries.filter((entry) => !entry.item.disabled).map((entry) => entry.item);
    const selected = enabled.find((item) => item.selected)?.value ?? '';
    this.activeValue = resolveActiveKey(
      this.activeValue,
      enabled.map((item) => item.value),
      selected ? [selected] : [],
    );

    for (const entry of entries) {
      const { item, depth } = entry;
      item.syncSemantics({
        role: 'treeitem',
        tabindex: item.value === this.activeValue && !item.disabled ? '0' : '-1',
        'aria-level': String(depth),
        'aria-expanded': item.hasNestedItems ? (item.expanded ? 'true' : 'false') : null,
        'aria-selected': selectable ? (item.selected ? 'true' : 'false') : null,
        'aria-disabled': item.disabled ? 'true' : null,
      });
    }
  }

  private focusItem(value: string): void {
    const item = this.itemByValue(value);
    if (!item) return;
    this.activeValue = value;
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
