import { html, type PropertyValues } from 'lit';
import { defineElement, ItemCollectionController, LumbreElement } from '@lumbre-ui/core';
import { msg } from '@lumbre-ui/core/i18n';
import '../scrollbar/scrollbar.js';
import { listStyles } from './list.styles.js';
import type { LmOption } from '../option/option.js';
import '../option/option.js';

export type ListSelectionMode = 'none' | 'single' | 'multiple';

function searchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * A vertical list of `lm-option` elements with optional selection and roving
 * focus.
 *
 * @summary Selectable list with keyboard navigation.
 *
 * @customElement lm-list
 *
 * @slot - `lm-option` elements.
 *
 * @part scroll - The themed scroll container.
 * @part base - The list container.
 *
 * @fires lm-change - Emitted when the selection changes. `detail` has `value` and `values`.
 * @fires lm-edit-start - Inline editing started. `detail` has `item`, `value` and `label`.
 * @fires lm-edit-commit - Inline editing committed. `detail` has `item`, `value` and `label`.
 * @fires lm-edit-cancel - Inline editing cancelled. `detail` has `item`, `value` and `label`.
 */
export class LmList extends LumbreElement {
  static styles = listStyles;

  static properties = {
    selectionMode: { attribute: 'selection-mode', type: String, reflect: true },
    value: { type: String },
    label: { type: String },
    editable: { type: Boolean, reflect: true },
  };

  /** Selection behavior. */
  declare selectionMode: ListSelectionMode;
  /** Selected value in single-selection mode. */
  declare value: string;
  /** Accessible name for the list. */
  declare label: string;
  /** Enables inline editing with F2. */
  declare editable: boolean;

  private readonly collection = new ItemCollectionController(this);
  private typeahead = '';
  private typeaheadTimer: number | undefined;
  private activeValue = '';
  private forceGrid = false;
  private lastGrid = false;

  constructor() {
    super();
    this.selectionMode = 'none';
    this.value = '';
    this.label = '';
    this.editable = false;
  }

  /** Selected values, in DOM order. */
  get selectedValues(): string[] {
    return this.collection.items.filter((item) => item.selected).map((item) => item.value);
  }

  /** Value of the item currently being edited, or `null`. */
  get editingValue(): string | null {
    return (
      this.collection.items.find((item) => (item.element as LmOption).editing)?.value ?? null
    );
  }

  /** Selects or deselects an item by value. */
  select(value: string, selected = true, emit = true): void {
    const items = this.collection.items;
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
    const item = this.collection.findByValue(value);
    const element = item?.element as LmOption | undefined;
    if (!item || item.disabled || !element) return false;

    const editing = this.editingValue;
    if (editing && editing !== value) {
      (this.collection.findByValue(editing)?.element as LmOption | undefined)?.cancelEdit();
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
    const element = this.collection.findByValue(editing)?.element as LmOption | undefined;
    return element?.commitEdit(label) ?? false;
  }

  /** Cancels the active inline edit. */
  cancelEdit(): boolean {
    const editing = this.editingValue;
    if (!editing) return false;
    const element = this.collection.findByValue(editing)?.element as LmOption | undefined;
    return element?.cancelEdit() ?? false;
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    this.syncItems();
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
    return html`<lm-scrollbar part="scroll" class="scroll" .focusable=${false}>
      <div
        part="base"
        class="base"
        role=${grid ? 'grid' : selectable ? 'listbox' : 'list'}
        aria-label=${this.label || msg('List', { id: 'list.label' })}
        aria-multiselectable=${this.selectionMode === 'multiple' ? 'true' : undefined}
      >
        <slot @slotchange=${this.handleSlotChange}></slot>
      </div>
    </lm-scrollbar>`;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener('click', this.handleClick);
    this.addEventListener('keydown', this.handleKeydown);
  }

  override disconnectedCallback(): void {
    this.removeEventListener('click', this.handleClick);
    this.removeEventListener('keydown', this.handleKeydown);
    window.clearTimeout(this.typeaheadTimer);
    this.typeaheadTimer = undefined;
    super.disconnectedCallback();
  }

  private readonly handleSlotChange = (): void => {
    this.syncItems();
  };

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

    if (this.isTypeaheadKey(event)) {
      event.preventDefault();
      this.handleTypeahead(event.key, item);
      return;
    }

    if (event.key === 'Home' || event.key === 'End') {
      const first = this.collection.firstEnabled();
      const last = this.collection.lastEnabled();
      const target = event.key === 'Home' ? first : last;
      if (!target) return;
      event.preventDefault();
      this.focusItem(target.value);
      if (this.selectionMode !== 'none') this.select(target.value);
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const next = this.collection.nextEnabled(item.value, event.key === 'ArrowDown' ? 1 : -1);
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

    const items = this.collection.items;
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
        (candidate.element as LmOption).scrollIntoView?.({ block: 'nearest' });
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
    for (const child of this.children) {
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
    const selectable = this.selectionMode !== 'none';
    const grid = this.usesGrid();
    if (grid !== this.lastGrid) {
      this.lastGrid = grid;
      this.requestUpdate();
    }
    const items = this.collection.items;
    let active = this.activeValue;
    if (!items.some((item) => item.value === active && !item.disabled)) {
      active =
        items.find((item) => item.selected && !item.disabled)?.value ??
        items.find((item) => !item.disabled)?.value ??
        '';
    }
    this.activeValue = active;

    for (const item of items) {
      const element = item.element as LmOption;
      if (grid) element.setAttribute('role', 'row');
      else if (element.getAttribute('role') === 'row') element.removeAttribute('role');
      element.setGridMode(grid);
      element.syncSemantics({
        role: grid ? 'gridcell' : selectable ? 'option' : 'listitem',
        tabindex: item.value === active && !item.disabled ? '0' : '-1',
        'aria-selected': selectable ? (item.selected ? 'true' : 'false') : null,
        'aria-disabled': item.disabled ? 'true' : null,
      });
    }
  }

  private focusItem(value: string): void {
    const item = this.collection.findByValue(value);
    if (!item) return;
    this.activeValue = value;
    item.element.focus();
    this.syncItems();
  }

  private setItemSelected(element: HTMLElement, selected: boolean): void {
    (element as LmOption).selected = selected;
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
