import { html, type PropertyValues } from 'lit';
import {
  defineElement,
  ItemCollectionController,
  LumbreElement,
  reconcileKeyedChildren,
  resolveActiveKey,
  VirtualWindowWatcher,
  type KeyedChild,
  type ReconcileResult,
} from '@lumbre-ui/core';
import { msg } from '@lumbre-ui/core/i18n';
import '../scrollbar/scrollbar.js';
import { listStyles } from './list.styles.js';
import type { LmOption } from '../option/option.js';
import '../option/option.js';
import {
  normalizeOverscan,
  normalizeRowHeight,
  reconcileVirtualItems,
  virtualWindowSize,
} from '../item/virtual.js';

export type ListSelectionMode = 'none' | 'single' | 'multiple';

/** Position of a drop relative to the target row. */
export type ListDropPosition = 'before' | 'after' | 'inside';

/** Interaction that requested a drop. */
export type ListDropSource = 'pointer' | 'keyboard' | 'menu' | 'api';

/** Options for `requestDrop`. */
export interface ListDropRequestOptions {
  /** Interaction that requested the drop. Defaults to `api`. */
  source?: ListDropSource;
  /** Native drag transfer for pointer drags. */
  dataTransfer?: DataTransfer | null;
}

/** Detail of the cancelable `lm-drop` event. */
export interface ListDropDetail {
  /** Target option element. */
  item: LmOption;
  /** Target option value. */
  value: string;
  /** Drop position relative to the target row. */
  position: ListDropPosition;
  /** Interaction that requested the drop. */
  source: ListDropSource;
  /** Native drag transfer, or `null` for keyboard, menu or API requests. */
  dataTransfer: DataTransfer | null;
}

interface ScrollState {
  element: HTMLElement;
  top: number;
  left: number;
}

interface ListItemRecord {
  element: LmOption;
  value: string;
  label: string;
  disabled: boolean;
  selected: boolean;
}

const DEFAULT_ROW_HEIGHT = 36;
const DEFAULT_OVERSCAN = 4;

function searchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * A vertical list of `lm-option` elements with optional selection, roving
 * focus, row actions, inline editing, per-row drop targets, keyed child
 * reconciliation and an opt-in virtual window for large collections.
 *
 * Drop targets stay declarative: while a drag is over a row it receives
 * `data-drop-target` and `data-drop-position` (`before`, `after` or `inside`),
 * and dropping emits a cancelable `lm-drop` event without mutating the list.
 * With `virtual`, only the visible window plus overscan stays mounted and rows
 * expose `aria-setsize` and `aria-posinset` while keyboard, typeahead, editing,
 * actions and drops keep working across the whole collection.
 *
 * @summary Selectable list with keyboard navigation, row actions and opt-in virtualization.
 *
 * @customElement lm-list
 *
 * @slot - `lm-option` elements.
 *
 * @part scroll - The themed scroll container.
 * @part base - The list container.
 * @part status - Visually hidden live region for drop announcements.
 *
 * @fires lm-change - Emitted when the selection changes. `detail` has `value` and `values`.
 * @fires lm-edit-start - Inline editing started. `detail` has `item`, `value` and `label`.
 * @fires lm-edit-commit - Inline editing committed. `detail` has `item`, `value` and `label`.
 * @fires lm-edit-cancel - Inline editing cancelled. `detail` has `item`, `value` and `label`.
 * @fires lm-drop - Cancelable drop request. `detail` has `item`, `value`, `position`, `source` and `dataTransfer`.
 */
export class LmList extends LumbreElement {
  static styles = listStyles;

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
  declare selectionMode: ListSelectionMode;
  /** Selected value in single-selection mode. */
  declare value: string;
  /** Accessible name for the list. */
  declare label: string;
  /** Enables inline editing with F2. */
  declare editable: boolean;
  /** Enables per-row drop targets and keyboard drop requests. */
  declare dropTargets: boolean;
  /** Enables the bounded virtual window for large collections. */
  declare virtual: boolean;
  /** Fixed row height in pixels when `virtual` is enabled. */
  declare rowHeight: number;
  /** Rows kept above and below the viewport when `virtual` is enabled. */
  declare overscan: number;

  private readonly collection = new ItemCollectionController(this);
  private typeahead = '';
  private typeaheadTimer: number | undefined;
  private activeValue = '';
  private announcement = '';
  private forceGrid = false;
  private lastGrid = false;
  private dropTarget: LmOption | null = null;
  private dragDepth = 0;
  private virtualItems: LmOption[] | null = null;
  private renderedVirtualItems = new Set<LmOption>();
  private virtualViewportHeight = 0;
  private observedVirtualViewport: HTMLElement | null = null;
  private virtualResizeObserver: ResizeObserver | null = null;
  private readonly virtualWindow = this.createVirtualWindow();

  constructor() {
    super();
    this.selectionMode = 'none';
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
      count: () => (this.virtual && this.virtualItems ? this.virtualItems.length : 0),
      rowHeight: () => this.resolvedRowHeight,
      windowSize: () =>
        virtualWindowSize(
          this.virtualViewportHeight,
          this.resolvedRowHeight,
          this.resolvedOverscan,
        ),
      overscan: () => this.resolvedOverscan,
      scrollElement: () => this.virtualScrollViewport,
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

  private get virtualScrollViewport(): HTMLElement | null {
    if (
      typeof window === 'undefined' ||
      !this.virtual ||
      !this.isConnected ||
      !this.renderRoot
    ) {
      return null;
    }
    const scrollbar = this.renderRoot.querySelector('lm-scrollbar');
    return scrollbar?.shadowRoot?.querySelector<HTMLElement>('[part~="viewport"]') ?? null;
  }

  /** Selected values, in DOM order. */
  get selectedValues(): string[] {
    return this.itemRecords()
      .filter((item) => item.selected)
      .map((item) => item.value);
  }

  /** Value of the item currently being edited, or `null`. */
  get editingValue(): string | null {
    return this.itemRecords().find((item) => item.element.editing)?.value ?? null;
  }

  private itemRecords(): ListItemRecord[] {
    if (this.virtual && this.virtualItems) {
      return this.virtualItems.map((element) => ({
        element,
        value: element.value,
        label: element.label || element.text || element.value,
        disabled: element.disabled === true,
        selected: element.selected === true,
      }));
    }
    return this.collection.items.map((item) => ({
      element: item.element as LmOption,
      value: item.value,
      label: item.label,
      disabled: item.disabled,
      selected: item.selected,
    }));
  }

  private recordByValue(value: string): ListItemRecord | undefined {
    return this.itemRecords().find((item) => item.value === value);
  }

  private enabledRecords(): ListItemRecord[] {
    return this.itemRecords().filter((item) => !item.disabled);
  }

  private nextEnabledRecord(value: string, direction: 1 | -1): ListItemRecord | undefined {
    const items = this.itemRecords();
    if (items.length === 0) return undefined;
    const index = items.findIndex((item) => item.value === value);
    const start = index >= 0 ? index : direction === 1 ? -1 : 0;
    for (let step = 1; step <= items.length; step += 1) {
      const candidate = items[(start + direction * step + items.length) % items.length];
      if (candidate && !candidate.disabled) return candidate;
    }
    return undefined;
  }

  /** Selects or deselects an item by value. */
  select(value: string, selected = true, emit = true): void {
    const items = this.itemRecords();
    const target = items.find((item) => item.value === value);
    if (!target || target.disabled) return;

    if (this.selectionMode === 'single') {
      for (const item of items) this.setItemSelected(item.element, item.value === value);
      this.value = value;
      this.activeValue = value;
    } else if (this.selectionMode === 'multiple') {
      this.setItemSelected(target.element, selected);
      if (selected) this.activeValue = value;
    } else {
      return;
    }

    this.syncItems();
    if (emit) this.emitChange();
  }

  /** Starts inline editing for the item with the given value. */
  startEdit(value: string): boolean {
    const item = this.recordByValue(value);
    const element = item?.element;
    if (!item || item.disabled || !element) return false;

    const editing = this.editingValue;
    if (editing && editing !== value) {
      this.recordByValue(editing)?.element.cancelEdit();
    }

    if (!this.editable && !this.forceGrid) {
      this.forceGrid = true;
      this.requestUpdate();
    }
    this.activeValue = value;
    this.syncItems();
    this.focusItem(value);
    return element.startEdit();
  }

  /** Commits the active inline edit, optionally with an explicit label. */
  commitEdit(label?: string): boolean {
    const editing = this.editingValue;
    if (!editing) return false;
    const element = this.recordByValue(editing)?.element;
    return element?.commitEdit(label) ?? false;
  }

  /** Cancels the active inline edit. */
  cancelEdit(): boolean {
    const editing = this.editingValue;
    if (!editing) return false;
    const element = this.recordByValue(editing)?.element;
    return element?.cancelEdit() ?? false;
  }

  /**
   * Emits a cancelable `lm-drop` for a row without mutating the list.
   *
   * Keyboard, menu and API callers can use it to reuse the pointer drop
   * contract. Returns `true` when the event was emitted and not canceled, and
   * `false` when drop targets are disabled, the row is missing or disabled, or
   * a listener called `preventDefault()`.
   */
  requestDrop(
    value: string,
    position: ListDropPosition,
    options: ListDropRequestOptions = {},
  ): boolean {
    if (!this.dropTargets) return false;
    const item = this.recordByValue(value);
    if (!item || item.disabled) return false;
    const source = options.source ?? 'api';
    const detail: ListDropDetail = {
      item: item.element,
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
   * Reconciles the list children by value key without rebuilding existing
   * options. Selection, active item focus and scroll are preserved, and a
   * missing active item falls back to the selected enabled item or the first
   * enabled item.
   */
  reconcile(items: readonly KeyedChild<LmOption>[]): ReconcileResult<LmOption> {
    const scroll = this.captureScroll();
    const activeKey = this.activeValue;
    const hadFocus = this.containsComposed(this.deepActiveElement());
    const descriptors: KeyedChild<LmOption>[] = items.map((item) => {
      const ensure = (option: LmOption): LmOption => {
        option.value = item.key;
        return option;
      };
      const descriptor: KeyedChild<LmOption> = { key: item.key, update: item.update };
      const create = item.create;
      if (item.element) descriptor.element = ensure(item.element);
      else if (create) descriptor.create = () => ensure(create());
      else {
        descriptor.create = () => {
          const option = document.createElement('lm-option') as LmOption;
          option.value = item.key;
          return option;
        };
      }
      return descriptor;
    });
    const result =
      this.virtual && this.virtualItems
        ? reconcileVirtualItems<LmOption>(this.virtualItems, descriptors, {
            keyOf: (option) => option.value,
            create: (key) => {
              const option = document.createElement('lm-option') as LmOption;
              option.value = key;
              return option;
            },
          })
        : reconcileKeyedChildren<LmOption>(this, descriptors, {
            keyOf: (option) => option.value,
          });
    if (this.virtual && this.virtualItems) {
      this.virtualItems = result.elements;
      this.applyVirtualRowAttributes();
    }
    this.activeValue = activeKey;
    if (this.virtual && this.virtualItems) this.requestUpdate();
    this.syncItems();
    if (this.selectionMode === 'single' && this.value && !this.recordByValue(this.value)) {
      this.value = '';
    }
    if (hadFocus) {
      const active = this.recordByValue(this.activeValue);
      if (active && (!this.virtual || active.element.parentElement === this)) {
        active.element.focus({ preventScroll: true });
      } else if (this.virtual && this.virtualItems) {
        const fallback = this.virtualItems.find(
          (element) => this.renderedVirtualItems.has(element) && !element.disabled,
        );
        fallback?.focus({ preventScroll: true });
      }
    }
    this.restoreScroll(scroll);
    return result;
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (typeof document === 'undefined') return;
    if (this.virtual && !this.virtualItems) this.captureVirtual();
    else if (!this.virtual && this.virtualItems) this.restoreVirtual();
    else if (this.virtual && (changed.has('rowHeight') || changed.has('overscan'))) {
      this.applyVirtualRowAttributes();
    }
    if (changed.has('virtual')) this.virtualWindow.refresh();
  }

  private captureVirtual(): void {
    const items = [...(this.children ?? [])].filter(
      (child): child is LmOption => child.localName === 'lm-option',
    );
    for (const item of items) item.remove();
    this.virtualItems = items;
    this.renderedVirtualItems = new Set();
    this.applyVirtualRowAttributes();
    this.virtualWindow.alignTo(0);
    this.virtualWindow.refresh();
  }

  private restoreVirtual(): void {
    this.clearDropTarget();
    const items = this.virtualItems ?? [];
    for (const item of items) {
      if (item.parentElement === this) item.remove();
      item.removeAttribute('data-lm-virtual');
      item.style.removeProperty('--lm-row-height');
    }
    for (const item of items) this.append(item);
    this.virtualItems = null;
    this.renderedVirtualItems = new Set();
    this.virtualViewportHeight = 0;
    this.syncVirtualObserver(null);
    this.virtualWindow.refresh();
  }

  private applyVirtualRowAttributes(): void {
    if (!this.virtualItems) return;
    for (const item of this.virtualItems) {
      item.setAttribute('data-lm-virtual', '');
      item.style.setProperty('--lm-row-height', `${this.resolvedRowHeight}px`);
    }
  }

  private syncVirtualDom(): void {
    if (!this.virtual || !this.virtualItems) return;
    const items = this.virtualItems;
    const start = this.virtualWindow.startIndex;
    const end = this.virtualWindow.endIndex;
    const desired = items.slice(start, end);
    const desiredSet = new Set(desired);
    for (const item of items) {
      if (item.parentElement === this && !desiredSet.has(item)) item.remove();
    }
    let anchor: Element | null = null;
    for (let index = desired.length - 1; index >= 0; index -= 1) {
      const item = desired[index]!;
      if (item.parentElement !== this || item.nextElementSibling !== anchor) {
        this.insertBefore(item, anchor);
      }
      anchor = item;
    }
    this.renderedVirtualItems = desiredSet;
    if (this.dropTarget && !desiredSet.has(this.dropTarget)) this.clearDropTarget();
  }

  private revealVirtualIndex(index: number): boolean {
    if (!this.virtual || !this.virtualItems || index < 0) return false;
    const windowChanged = index < this.virtualWindow.startIndex || index >= this.virtualWindow.endIndex;
    if (windowChanged) this.virtualWindow.alignTo(index);
    const viewport = this.virtualScrollViewport;
    const rowHeight = this.resolvedRowHeight;
    if (viewport && viewport.clientHeight > 0) {
      const top = index * rowHeight;
      if (top < viewport.scrollTop) viewport.scrollTop = top;
      else if (top + rowHeight > viewport.scrollTop + viewport.clientHeight) {
        viewport.scrollTop = top + rowHeight - viewport.clientHeight;
      }
    } else if (windowChanged) {
      this.virtualWindow.scrollToIndex(index);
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

  private refreshVirtualScroll(): void {
    this.virtualWindow.refresh();
    const scrollbar = this.renderRoot?.querySelector('lm-scrollbar') as
      | (HTMLElement & { updateComplete?: Promise<unknown> })
      | null;
    if (!scrollbar?.updateComplete) return;
    void scrollbar.updateComplete.then(() => {
      if (!this.isConnected || !this.virtual) return;
      this.virtualWindow.refresh();
      this.measureVirtualViewport();
    });
  }

  private measureVirtualViewport(): void {
    if (!this.virtual) {
      this.syncVirtualObserver(null);
      return;
    }
    const viewport = this.virtualScrollViewport;
    this.syncVirtualObserver(viewport ?? this);
    const measured = viewport
      ? viewport.clientHeight || viewport.getBoundingClientRect?.().height || 0
      : 0;
    const fallback = measured > 0 ? measured : this.clientHeight || 0;
    const next = Math.max(0, Math.round(fallback));
    if (next !== this.virtualViewportHeight) {
      this.virtualViewportHeight = next;
      this.requestUpdate();
    }
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    this.refreshVirtualScroll();
    if (this.virtual) this.measureVirtualViewport();
    this.syncItems();
    if (changed.has('dropTargets') && !this.dropTargets) this.clearDropTarget();
    if (
      changed.has('value') &&
      this.selectionMode === 'single' &&
      this.value &&
      this.value !== this.selectedValues[0]
    ) {
      this.select(this.value, true, false);
    }
  }

  protected render() {
    const selectable = this.selectionMode !== 'none';
    const grid = this.usesGrid();
    const virtual = Boolean(this.virtual);
    const rowHeight = this.resolvedRowHeight;
    const virtualCount = virtual && this.virtualItems ? this.virtualItems.length : 0;
    const virtualStart = virtual ? this.virtualWindow.startIndex : 0;
    const virtualEnd = virtual ? this.virtualWindow.endIndex : 0;
    const virtualStyle = virtual
      ? `--lm-row-height: ${rowHeight}px; padding-block-start: ${
          virtualStart * rowHeight
        }px; padding-block-end: ${Math.max(0, virtualCount - virtualEnd) * rowHeight}px;`
      : undefined;
    return html`<lm-scrollbar part="scroll" class="scroll" .focusable=${false}>
        <div
          part="base"
          class="base"
          role=${grid ? 'grid' : selectable ? 'listbox' : 'list'}
          aria-label=${this.label || msg('List', { id: 'list.label' })}
          aria-multiselectable=${this.selectionMode === 'multiple' ? 'true' : undefined}
          style=${virtualStyle}
        >
          <slot @slotchange=${this.handleSlotChange}></slot>
        </div>
      </lm-scrollbar>
      <div part="status" class="status" role="status" aria-live="polite" aria-atomic="true">
        ${this.announcement}
      </div>`;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener('click', this.handleClick);
    this.addEventListener('keydown', this.handleKeydown);
    this.addEventListener('dragenter', this.handleDragEnter);
    this.addEventListener('dragover', this.handleDragOver);
    this.addEventListener('dragleave', this.handleDragLeave);
    this.addEventListener('drop', this.handleDrop);
    if (this.virtual) {
      this.virtualWindow.refresh();
      this.requestUpdate();
    }
  }

  override disconnectedCallback(): void {
    this.removeEventListener('click', this.handleClick);
    this.removeEventListener('keydown', this.handleKeydown);
    this.removeEventListener('dragenter', this.handleDragEnter);
    this.removeEventListener('dragover', this.handleDragOver);
    this.removeEventListener('dragleave', this.handleDragLeave);
    this.removeEventListener('drop', this.handleDrop);
    this.dragDepth = 0;
    this.clearDropTarget();
    window.clearTimeout(this.typeaheadTimer);
    this.typeaheadTimer = undefined;
    this.syncVirtualObserver(null);
    this.virtualResizeObserver?.disconnect();
    this.virtualResizeObserver = null;
    this.virtualWindow.refresh();
    super.disconnectedCallback();
  }

  private readonly handleSlotChange = (): void => {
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
    const candidates: Element[] = this.virtual && this.virtualItems ? this.virtualItems : [...this.children];
    for (const child of candidates) {
      if (!(child instanceof HTMLElement)) continue;
      if (!child.hasAttribute('data-drop-target')) continue;
      child.removeAttribute('data-drop-target');
      child.removeAttribute('data-drop-position');
    }
    this.dropTarget = null;
  }

  private dropPositionFor(event: DragEvent, item: LmOption): ListDropPosition {
    const rect = item.getBoundingClientRect();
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
    this.select(item.value, !item.selected);
    this.focusItem(item.value);
  };

  private readonly handleKeydown = (event: KeyboardEvent): void => {
    if (this.isNestedControlEvent(event)) return;
    const item = this.itemFromEvent(event);
    if (!item) return;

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
      const position: ListDropPosition =
        event.key === 'ArrowUp' ? 'before' : event.key === 'ArrowDown' ? 'after' : 'inside';
      event.preventDefault();
      this.requestDrop(item.value, position, { source: 'keyboard' });
      return;
    }

    if (this.isTypeaheadKey(event)) {
      event.preventDefault();
      this.handleTypeahead(event.key, item);
      return;
    }

    if (event.key === 'Home' || event.key === 'End') {
      const enabled = this.enabledRecords();
      const target = event.key === 'Home' ? enabled[0] : enabled[enabled.length - 1];
      if (!target) return;
      event.preventDefault();
      this.focusItem(target.value);
      if (this.selectionMode !== 'none') this.select(target.value);
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const next = this.nextEnabledRecord(item.value, event.key === 'ArrowDown' ? 1 : -1);
      if (next) {
        event.preventDefault();
        this.focusItem(next.value);
        if (this.selectionMode !== 'none') this.select(next.value);
      }
      return;
    }

    if ((event.key === 'Enter' || event.key === ' ') && this.selectionMode !== 'none') {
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

  private isTypeaheadKey(event: KeyboardEvent): boolean {
    return (
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      event.key.length === 1 &&
      event.key !== ' '
    );
  }

  private handleTypeahead(character: string, current: LmOption): void {
    const value = searchText(character);
    window.clearTimeout(this.typeaheadTimer);
    this.typeahead = this.typeahead.endsWith(value) ? value : this.typeahead + value;
    this.typeaheadTimer = window.setTimeout(() => {
      this.typeahead = '';
    }, 500);

    const items = this.itemRecords();
    const currentIndex = items.findIndex((item) => item.element === current);
    const start = currentIndex >= 0 ? currentIndex + 1 : 0;

    for (let step = 0; step < items.length; step += 1) {
      const candidate = items[(start + step) % items.length];
      if (
        candidate &&
        !candidate.disabled &&
        searchText(candidate.label).startsWith(this.typeahead)
      ) {
        this.focusItem(candidate.value);
        candidate.element.scrollIntoView?.({ block: 'nearest' });
        return;
      }
    }
  }

  private itemFromEvent(event: Event): LmOption | null {
    return (
      event
        .composedPath()
        .find(
          (node): node is LmOption =>
            node instanceof HTMLElement &&
            node.localName === 'lm-option' &&
            node.parentElement === this,
        ) ?? null
    );
  }

  private usesGrid(): boolean {
    if (this.editable || this.forceGrid) return true;
    const items: Element[] =
      this.virtual && this.virtualItems ? this.virtualItems : [...(this.children ?? [])];
    for (const child of items) {
      if (child.localName !== 'lm-option') continue;
      const item = child as LmOption;
      if (item.editing || item.hasAttribute('has-actions')) return true;
      for (const action of item.children) {
        if (action.getAttribute('slot') === 'actions') return true;
      }
    }
    return false;
  }

  private syncItems(): void {
    if (this.virtual && this.virtualItems) this.syncVirtualDom();
    const selectable = this.selectionMode !== 'none';
    const grid = this.usesGrid();
    if (grid !== this.lastGrid) {
      this.lastGrid = grid;
      this.requestUpdate();
    }
    const items = this.itemRecords();
    const enabled = items.filter((item) => !item.disabled);
    const selected = enabled.find((item) => item.selected)?.value ?? '';
    this.activeValue = resolveActiveKey(
      this.activeValue,
      enabled.map((item) => item.value),
      selected ? [selected] : [],
    );

    const virtualMode = Boolean(this.virtual && this.virtualItems);
    let tabStop = this.activeValue;
    let renderedRecords: Array<{ record: ListItemRecord; index: number }> = items.map(
      (record, index) => ({ record, index }),
    );
    if (virtualMode) {
      const rendered = this.renderedVirtualItems;
      const activeRendered = rendered.has(
        items.find((record) => record.value === this.activeValue)?.element as LmOption,
      );
      if (!activeRendered) {
        const fallback = this.virtualItems?.find(
          (element) => rendered.has(element) && !element.disabled,
        );
        tabStop = fallback?.value ?? '';
      }
      const start = this.virtualWindow.startIndex;
      const end = this.virtualWindow.endIndex;
      renderedRecords = [];
      for (let index = start; index < end; index += 1) {
        const record = items[index];
        if (record) renderedRecords.push({ record, index });
      }
    }

    const total = items.length;
    for (const { record, index } of renderedRecords) {
      const element = record.element;
      if (grid) element.setAttribute('role', 'row');
      else if (element.getAttribute('role') === 'row') element.removeAttribute('role');
      if (virtualMode && grid) {
        element.setAttribute('aria-posinset', String(index + 1));
        element.setAttribute('aria-setsize', String(total));
      } else {
        element.removeAttribute('aria-posinset');
        element.removeAttribute('aria-setsize');
      }
      element.setGridMode(grid);
      element.syncSemantics({
        role: grid ? 'gridcell' : selectable ? 'option' : 'listitem',
        tabindex: record.value === tabStop && !record.disabled ? '0' : '-1',
        'aria-selected': selectable ? (record.selected ? 'true' : 'false') : null,
        'aria-disabled': record.disabled ? 'true' : null,
        'aria-posinset': virtualMode && !grid ? String(index + 1) : null,
        'aria-setsize': virtualMode && !grid ? String(total) : null,
      });
    }
  }

  private focusItem(value: string): void {
    const item = this.recordByValue(value);
    if (!item) return;
    this.activeValue = value;
    if (this.virtual && this.virtualItems) {
      const index = this.virtualItems.indexOf(item.element);
      const windowChanged = this.revealVirtualIndex(index);
      if (windowChanged) this.requestUpdate();
      this.syncItems();
      item.element.focus({ preventScroll: true });
      return;
    }
    item.element.focus();
    this.syncItems();
  }

  private setItemSelected(element: HTMLElement, selected: boolean): void {
    (element as LmOption).selected = selected;
  }

  private announceDrop(label: string, position: ListDropPosition): void {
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

  private captureScroll(): ScrollState[] {
    const scrollbar = this.renderRoot?.querySelector('lm-scrollbar');
    const viewport = scrollbar?.shadowRoot?.querySelector<HTMLElement>('[part~="viewport"]');
    const elements: HTMLElement[] = [this];
    if (viewport) elements.push(viewport);
    return elements.map((element) => ({
      element,
      top: element.scrollTop,
      left: element.scrollLeft,
    }));
  }

  private restoreScroll(states: readonly ScrollState[]): void {
    for (const state of states) {
      state.element.scrollTop = state.top;
      state.element.scrollLeft = state.left;
    }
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

defineElement('lm-list', LmList);

declare global {
  interface HTMLElementTagNameMap {
    'lm-list': LmList;
  }
}
