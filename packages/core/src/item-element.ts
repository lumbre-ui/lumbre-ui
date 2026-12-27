import { html, nothing, type TemplateResult } from 'lit';
import { LumbreElement } from './lumbre-element.js';

/**
 * Base class for rich option-like elements.
 *
 * It provides the shared `value`, `label` and `disabled` contract, the
 * content/actions slots and inline editing behavior. Semantic roles and
 * selection state belong to the parent component (select listbox, menu, etc.).
 */
export class LumbreItemElement extends LumbreElement {
  static properties = {
    value: { type: String, reflect: true },
    label: { type: String },
    disabled: { type: Boolean, reflect: true },
  };

  /** Value submitted or identified by the item. */
  declare value: string;
  /** Accessible name and typeahead text. Falls back to the text content. */
  declare label: string;
  /** Disables the item. */
  declare disabled: boolean;

  private editActive = false;
  private editDraft = '';
  private editOriginal = '';
  private composing = false;
  private readonly semanticAttributes = new Map<string, string | null>();
  private readonly managedControls = new Map<
    Element,
    { ariaHidden: string | null; tabindex: string | null }
  >();

  constructor() {
    super();
    this.value = '';
    this.label = '';
    this.disabled = false;
  }

  /** Whether the item is currently being edited inline. */
  get editing(): boolean {
    return this.editActive;
  }

  /** Text used for typeahead and fallback labels. */
  get text(): string {
    if (this.label) {
      const label = this.label.replace(/\s+/g, ' ').trim();
      if (label) return label;
    }

    const parts: string[] = [];
    for (const node of this.childNodes) {
      if ((node as Element).getAttribute?.('slot') === 'actions') continue;
      if (node.textContent) parts.push(node.textContent);
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim() || this.value;
  }

  /**
   * Starts inline editing. Disabled items cannot be edited.
   *
   * Emits `lm-edit-start` with `{ item, value, label }`.
   */
  startEdit(initial?: string): boolean {
    if (this.disabled) return false;
    if (this.editActive) {
      this.focus();
      return true;
    }

    this.editDraft = initial ?? this.editableLabel;
    this.editOriginal = this.editDraft;
    this.editActive = true;
    this.composing = false;
    this.emit('lm-edit-start', { item: this, value: this.value, label: this.editOriginal });
    this.requestUpdate();
    void this.updateComplete.then(() => {
      if (!this.editActive) return;
      const input = this.renderRoot.querySelector<HTMLInputElement>('[part~="editor"]');
      input?.focus();
      input?.select();
    });
    return true;
  }

  /**
   * Commits the current edit and returns focus to the row.
   *
   * Emits `lm-edit-commit` with `{ item, value, label }`.
   */
  commitEdit(value?: string): boolean {
    if (!this.editActive) return false;
    const input = this.renderRoot.querySelector<HTMLInputElement>('[part~="editor"]');
    const draft = typeof value === 'string' ? value : (input?.value ?? this.editDraft);
    const label = draft.trim();
    this.editActive = false;
    this.composing = false;
    this.emit('lm-edit-commit', { item: this, value: this.value, label });
    this.requestUpdate();
    this.focus();
    return true;
  }

  /**
   * Cancels the current edit and returns focus to the row.
   *
   * Emits `lm-edit-cancel` with `{ item, value, label }`.
   */
  cancelEdit(): boolean {
    if (!this.editActive) return false;
    this.editActive = false;
    this.composing = false;
    this.emit('lm-edit-cancel', { item: this, value: this.value, label: this.editOriginal });
    this.requestUpdate();
    this.focus();
    return true;
  }

  override focus(options?: FocusOptions): void {
    if (this.editActive) {
      const input = this.renderRoot.querySelector<HTMLInputElement>('[part~="editor"]');
      if (input) {
        input.focus(options);
        return;
      }
    }

    const semantic = this.semanticElement();
    if (semantic) semantic.focus(options);
    else super.focus(options);
  }

  override blur(): void {
    const active = (this.renderRoot as ShadowRoot).activeElement;
    if (active instanceof HTMLElement) active.blur();
    else super.blur();
  }

  /**
   * Applies ARIA state to the item's internal semantic surface instead of the
   * host, so a sibling `actions` slot stays outside the option/treeitem subtree.
   *
   * @internal
   */
  syncSemantics(attributes: Record<string, string | null | undefined>): void {
    this.semanticAttributes.clear();
    for (const [name, value] of Object.entries(attributes)) {
      this.semanticAttributes.set(name, value ?? null);
    }
    this.applySemantics();
  }

  protected get editableLabel(): string {
    const labelSlot = this.querySelector(':scope > [slot="label"]');
    const slotText = labelSlot?.textContent?.replace(/\s+/g, ' ').trim();
    if (slotText) return slotText;
    if (this.label) return this.label;
    return this.text;
  }

  protected get editAriaLabel(): string {
    return 'Edit';
  }

  protected renderEditor(ariaLabel: string): TemplateResult | typeof nothing {
    if (!this.editActive) return nothing;
    const excluded = this.controlsExcludedFromComposite;
    return html`<input
      part="editor"
      class="editor"
      type="text"
      autocomplete="off"
      aria-label=${ariaLabel}
      aria-hidden=${excluded ? 'true' : nothing}
      tabindex=${excluded ? '-1' : nothing}
      .value=${this.editDraft}
      @input=${this.handleEditInput}
      @keydown=${this.handleEditKeydown}
      @click=${this.handleEditorClick}
      @compositionstart=${this.handleCompositionStart}
      @compositionend=${this.handleCompositionEnd}
    />`;
  }

  protected renderActions(): TemplateResult {
    return html`<span part="actions" class="actions"
      ><slot name="actions" @slotchange=${this.handleActionsSlotChange}></slot
    ></span>`;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.syncActionsState();
  }

  protected override firstUpdated(): void {
    this.syncMediaState();
    this.syncActionsState();
    this.applySemantics();
  }

  protected override updated(): void {
    this.syncMediaState();
    this.syncActionsState();
    this.applySemantics();
  }

  private semanticElement(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('[data-lm-semantic]');
  }

  private applySemantics(): void {
    const semantic = this.semanticElement();
    if (!semantic) return;
    for (const [name, value] of this.semanticAttributes) {
      if (value === null) semantic.removeAttribute(name);
      else semantic.setAttribute(name, value);
    }
  }

  private readonly handleActionsSlotChange = (): void => {
    this.syncActionsState();
  };

  private get controlsExcludedFromComposite(): boolean {
    return (
      typeof this.closest === 'function' &&
      this.closest('lm-list, lm-tree, lm-select') != null
    );
  }

  private syncActionsState(): void {
    const actions = [...this.children].filter(
      (child) => child.getAttribute('slot') === 'actions',
    );
    const hasActions = actions.length > 0;
    this.toggleAttribute('has-actions', hasActions);

    const excluded = this.controlsExcludedFromComposite;
    for (const action of actions) {
      if (excluded) {
        if (!this.managedControls.has(action)) {
          this.managedControls.set(action, {
            ariaHidden: action.getAttribute('aria-hidden'),
            tabindex: action.getAttribute('tabindex'),
          });
        }
        action.setAttribute('aria-hidden', 'true');
        action.setAttribute('tabindex', '-1');
      } else if (this.managedControls.has(action)) {
        const original = this.managedControls.get(action);
        if (original?.ariaHidden == null) action.removeAttribute('aria-hidden');
        else action.setAttribute('aria-hidden', original.ariaHidden);
        if (original?.tabindex == null) action.removeAttribute('tabindex');
        else action.setAttribute('tabindex', original.tabindex);
        this.managedControls.delete(action);
      }
    }
  }

  private readonly handleEditInput = (event: Event): void => {
    this.editDraft = (event.target as HTMLInputElement).value;
  };

  private readonly handleEditorClick = (event: Event): void => {
    event.stopPropagation();
  };

  private readonly handleCompositionStart = (): void => {
    this.composing = true;
  };

  private readonly handleCompositionEnd = (): void => {
    this.composing = false;
  };

  private readonly handleEditKeydown = (event: KeyboardEvent): void => {
    event.stopPropagation();
    const legacyKeyCode = (event as KeyboardEvent & { keyCode?: number }).keyCode;
    if (this.composing || event.isComposing || legacyKeyCode === 229) return;

    if (event.key === 'Enter') {
      event.preventDefault();
      this.commitEdit();
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      this.cancelEdit();
    }
  };

  private readonly handleMediaSlotChange = (event: Event): void => {
    const slot = event.target as HTMLSlotElement;
    this.setMediaState(slot.assignedNodes({ flatten: true }).length > 0);
  };

  private syncMediaState(): void {
    const slot = this.renderRoot.querySelector<HTMLSlotElement>('slot[name="media"]');
    if (slot) this.setMediaState(slot.assignedNodes({ flatten: true }).length > 0);
  }

  private setMediaState(hasMedia: boolean): void {
    if (hasMedia === this.hasAttribute('has-media')) return;
    this.toggleAttribute('has-media', hasMedia);
  }

  protected render() {
    return html`<div part="base" class="base">
      <span part="media" class="media"
        ><slot name="media" @slotchange=${this.handleMediaSlotChange}></slot
      ></span>
      <div class="field ${this.editActive ? 'editing' : ''}">
        <div part="item" class="item" data-lm-semantic>
          <span part="content" class="content">
            <slot name="label">${this.label}</slot>
            <slot name="description"></slot>
            <slot></slot>
          </span>
        </div>
        ${this.renderEditor(this.editAriaLabel)}
      </div>
      ${this.renderActions()}
    </div>`;
  }
}
