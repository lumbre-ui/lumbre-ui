import { html, type PropertyValues } from 'lit';
import { defineElement, LumbreElement } from '@lumbre-ui/core';
import { msg } from '@lumbre-ui/core/i18n';
import { treeStyles } from './tree.styles.js';
import type { LmTreeItem } from './tree-item.js';
import './tree-item.js';

export type TreeSelectionMode = 'none' | 'single' | 'multiple';

interface TreeEntry {
  item: LmTreeItem;
  depth: number;
  parent: LmTreeItem | null;
}

/**
 * A hierarchical tree of `lm-tree-item` elements with roving focus, selection
 * and lazy expansion.
 *
 * Expanding an item with `has-children` and no loaded children emits
 * `lm-expand`; the host can then append child items.
 *
 * @summary Accessible tree with keyboard navigation.
 *
 * @customElement lm-tree
 *
 * @slot - `lm-tree-item` elements.
 *
 * @part base - The tree container.
 *
 * @fires lm-change - Selection changed. `detail` has `value` and `values`.
 * @fires lm-expand - A lazy node needs children. `detail` has `item` and `value`.
 * @fires lm-edit-start - Inline editing started. `detail` has `item`, `value` and `label`.
 * @fires lm-edit-commit - Inline editing committed. `detail` has `item`, `value` and `label`.
 * @fires lm-edit-cancel - Inline editing cancelled. `detail` has `item`, `value` and `label`.
 */
export class LmTree extends LumbreElement {
  static styles = treeStyles;

  static properties = {
    selectionMode: { attribute: 'selection-mode', type: String, reflect: true },
    value: { type: String },
    label: { type: String },
    editable: { type: Boolean, reflect: true },
  };

  /** Selection behavior. */
  declare selectionMode: TreeSelectionMode;
  /** Selected value in single-selection mode. */
  declare value: string;
  /** Accessible name for the tree. */
  declare label: string;
  /** Enables inline editing with F2. */
  declare editable: boolean;

  private activeValue = '';
  private observer: MutationObserver | null = null;

  constructor() {
    super();
    this.selectionMode = 'single';
    this.value = '';
    this.label = '';
    this.editable = false;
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

  override connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener('click', this.handleClick);
    this.addEventListener('keydown', this.handleKeydown);
    this.addEventListener('lm-toggle', this.handleToggle);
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
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    this.syncItems();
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
    </div>`;
  }

  private handleSlotChange = (): void => {
    this.syncItems();
  };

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
    let active = this.activeValue;
    if (!entries.some((entry) => entry.item.value === active && !entry.item.disabled)) {
      active =
        entries.find((entry) => entry.item.selected && !entry.item.disabled)?.item.value ??
        entries.find((entry) => !entry.item.disabled)?.item.value ??
        '';
    }
    this.activeValue = active;

    for (const entry of entries) {
      const { item, depth } = entry;
      item.syncSemantics({
        role: 'treeitem',
        tabindex: item.value === active && !item.disabled ? '0' : '-1',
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
