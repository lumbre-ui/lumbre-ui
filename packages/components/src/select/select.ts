import { html, nothing, type PropertyValues } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import {
  defineElement,
  FloatingController,
  floatingStyles,
  formFieldStyles,
  ItemCollectionController,
  type FormControlControllerOptions,
  type ItemCollectionItem,
  LumbreFormControl,
  renderFloatingSurface,
} from '@lumbre-ui/core';
import { msg } from '@lumbre-ui/core/i18n';
import { selectStyles } from './select.styles.js';

export type SelectSize = 'sm' | 'md' | 'lg';
export type SelectPresentation = 'auto' | 'popover' | 'sheet';

type SelectOption = ItemCollectionItem;

/**
 * A select with a custom listbox, adaptive popover/sheet presentation and native form support.
 *
 * @summary Form-associated select with a slotted option list.
 *
 * @customElement lm-select
 *
 * @slot - Native `<option>` or rich `lm-option` elements used as the data source.
 * @slot label - Label content. Takes precedence over the `label` property.
 * @slot help-text - Help content. Takes precedence over the `help-text` property.
 *
 * @part field - The label, trigger and help wrapper.
 * @part label - The visible label.
 * @part required - The required indicator.
 * @part trigger - The trigger button.
 * @part value - The selected label or placeholder.
 * @part listbox - The option list.
 * @part option - An option.
 * @part option-content - Cloned rich option content for the dropdown row.
 * @part value-content - Cloned `slot="selected"` option content for the trigger.
 * @part help-text - The help or error message.
 * @part surface - The floating surface.
 * @part popover - The anchored popover panel.
 * @part backdrop - The sheet backdrop.
 * @part sheet - The sheet panel.
 *
 * @cssprop --lm-select-height - Trigger height.
 * @cssprop --lm-select-bg - Trigger background.
 * @cssprop --lm-select-fg - Text color.
 * @cssprop --lm-select-border - Border color.
 *
 * @fires lm-change - Emitted when the value changes. `detail.value` contains the value.
 * @fires lm-open - Emitted when the listbox opens. `detail.presentation` contains the presentation.
 * @fires lm-close - Emitted when the listbox closes. `detail.presentation` contains the presentation.
 */
export class LmSelect extends LumbreFormControl {
  static styles = [formFieldStyles, floatingStyles, selectStyles];

  static properties = {
    ...LumbreFormControl.properties,
    size: { type: String, reflect: true },
    presentation: { type: String, reflect: true },
    placeholder: { type: String },
    open: { type: Boolean, reflect: true },
    ariaLabel: { attribute: 'aria-label', type: String },
  };

  /** Control size. */
  declare size: SelectSize;
  /** Presentation request: auto, popover or sheet. */
  declare presentation: SelectPresentation;
  /** Text shown when nothing is selected. */
  declare placeholder: string;
  /** Whether the listbox is open. */
  declare open: boolean;
  /** Accessible name when no visible label is rendered. */
  declare ariaLabel: string;

  private readonly formControlOptions: FormControlControllerOptions;
  private valueInitialised = false;
  private readonly collection = new ItemCollectionController(this);
  private readonly floating = new FloatingController(this, {
    presentation: 'auto',
    placement: 'bottom-start',
    offset: 4,
    matchAnchorWidth: true,
    focusOnOpen: false,
    trapFocus: false,
    onOpen: () => {
      if (!this.open) this.open = true;
      this.emit('lm-open', { presentation: this.resolvedPresentation });
      if (this.resolvedPresentation === 'sheet') {
        void this.updateComplete.then(() => this.focusListbox());
      }
    },
    onClose: () => {
      if (this.open) this.open = false;
      this.emit('lm-close', { presentation: this.resolvedPresentation });
    },
    onPresentationChange: (presentation) => {
      if (!this.open) return;
      if (presentation === 'sheet') {
        void this.updateComplete.then(() => this.focusListbox());
      } else {
        this.focus();
      }
    },
  });
  private lastValidationMessage = '';
  private activeIndex = -1;
  private typeahead = '';
  private typeaheadTimer: number | undefined;
  private seenCollectionVersion = 0;
  private optionContentSignature = '';
  private valueContentSignature = '';

  constructor() {
    const options: FormControlControllerOptions = {};
    super(options);

    this.formControlOptions = options;
    this.size = 'md';
    this.presentation = 'auto';
    this.placeholder = '';
    this.open = false;
    this.ariaLabel = '';
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.initializeValue();
    this.syncFormValue();
  }

  override disconnectedCallback(): void {
    window.clearTimeout(this.typeaheadTimer);
    this.typeaheadTimer = undefined;
    this.open = false;
    super.disconnectedCallback();
  }

  /** The associated form, when available. */
  get form(): HTMLFormElement | null {
    return this.formControl.form;
  }

  /** Current validity message. */
  get validationMessage(): string {
    return this.formControl.validationMessage;
  }

  /** Effective presentation for the current viewport. */
  get resolvedPresentation(): 'popover' | 'sheet' {
    return this.floating.resolvedPresentation;
  }

  private get triggerId(): string {
    return `${this.field.id}-trigger`;
  }

  private get listboxId(): string {
    return `${this.field.id}-listbox`;
  }

  private get options(): SelectOption[] {
    return this.collection.items;
  }

  private get selectedOption(): SelectOption | undefined {
    return this.options.find((option) => option.value === this.value);
  }

  private get selectedLabel(): string {
    return this.selectedOption?.label ?? this.value ?? '';
  }

  override focus(options?: FocusOptions): void {
    this.renderRoot.querySelector<HTMLButtonElement>('.trigger')?.focus(options);
  }

  override blur(): void {
    this.renderRoot.querySelector<HTMLButtonElement>('.trigger')?.blur();
  }

  override click(): void {
    this.renderRoot.querySelector<HTMLButtonElement>('.trigger')?.click();
  }

  setCustomValidity(message: string): void {
    this.invalid = message.length > 0;
    this.errorMessage = message;
    this.validate();
    this.requestUpdate();
  }

  override formResetCallback(): void {
    super.formResetCallback();
    this.close();
    this.requestUpdate();
  }

  override formStateRestoreCallback(state: string | File | FormData | null): void {
    super.formStateRestoreCallback(state);
    this.close();
    this.requestUpdate();
  }

  override formDisabledCallback(disabled: boolean): void {
    super.formDisabledCallback(disabled);
    if (disabled) this.close();
  }

  protected override firstUpdated(): void {
    super.firstUpdated();
    this.syncFormValue();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('presentation')) this.floating.setPresentation(this.presentation);
    if (changed.has('open') && this.open !== this.floating.open) {
      if (this.open) this.floating.show(this.triggerElement());
      else this.floating.hide();
    }
  }

  protected override updated(changed: PropertyValues<this>): void {
    const previousMessage = this.lastValidationMessage;
    super.updated(changed);

    if (changed.has('presentation') && this.open && this.resolvedPresentation === 'sheet') {
      void this.updateComplete.then(() => this.focusListbox());
    }

    if (this.collection.version !== this.seenCollectionVersion) {
      this.seenCollectionVersion = this.collection.version;
      // Option attributes changed without a slot change event; revalidate the
      // host value so a stale value is not kept in the form.
      this.normalizeValue();
    }

    if (changed.has('value')) {
      this.normalizeValue();
      const selected = this.options.findIndex((option) => option.value === this.value);
      if (this.open) {
        this.activeIndex = selected >= 0 ? selected : this.firstEnabledIndex();
        this.scrollActiveIntoView();
      }
    }

    if (previousMessage !== this.lastValidationMessage && (this.field.touched || this.invalid)) {
      this.requestUpdate();
    }

    this.syncOptionContent();
  }

  private triggerElement(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.trigger');
  }

  private readonly handleSlotChange = (): void => {
    this.initializeValue();
    this.normalizeValue();
    this.requestUpdate();
  };

  private readonly handleTriggerClick = (): void => {
    if (this.isDisabled) return;
    if (this.open) {
      this.close();
    } else {
      this.openMenu();
    }
  };

  private readonly handleTriggerKeydown = (event: KeyboardEvent): void => {
    if (this.isDisabled) return;

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
      case 'Home':
      case 'End': {
        event.preventDefault();
        if (!this.open) {
          this.openMenu(event.key === 'ArrowUp' || event.key === 'End' ? 'last' : 'first');
          return;
        }

        if (event.key === 'Home') {
          this.activeIndex = this.firstEnabledIndex();
        } else if (event.key === 'End') {
          this.activeIndex = this.lastEnabledIndex();
        } else {
          this.moveActive(event.key === 'ArrowDown' ? 1 : -1);
        }
        this.requestUpdate();
        this.scrollActiveIntoView();
        break;
      }
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (this.open) {
          this.choose(this.activeIndex);
        } else {
          this.openMenu();
        }
        break;
      case 'Escape':
        if (this.open) {
          event.preventDefault();
          this.close(true);
        }
        break;
      case 'Tab':
        if (this.open && this.resolvedPresentation === 'sheet') {
          event.preventDefault();
          this.focusListbox();
        } else {
          this.close();
        }
        break;
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          this.handleTypeahead(event.key);
        }
        break;
    }
  };

  private readonly handleOptionClick = (index: number): void => {
    const option = this.options[index];

    if (!option || option.disabled) {
      if (this.resolvedPresentation === 'sheet') {
        this.focusListbox();
      } else {
        this.focus();
      }
      return;
    }

    this.choose(index);
  };

  private readonly handleOptionPointerMove = (index: number): void => {
    if (this.options[index]?.disabled) return;
    if (this.activeIndex === index) return;
    this.activeIndex = index;
    this.requestUpdate();
  };

  private readonly handleOptionKeydown = (event: KeyboardEvent): void => {
    this.handleTriggerKeydown(event);
  };

  private initializeValue(): void {
    if (this.valueInitialised) return;

    const attribute = this.getAttribute('value');
    if (attribute !== null) {
      this.formControlOptions.defaultValue = attribute;
      this.valueInitialised = true;
      return;
    }

    if (this.value) {
      this.formControlOptions.defaultValue = this.value;
      this.valueInitialised = true;
      return;
    }

    const options = this.options;
    if (options.length === 0) return;

    const selected = options.find((option) => option.selected && !option.disabled);
    const first = options.find((option) => !option.disabled);
    this.value = selected?.value ?? (this.placeholder ? '' : (first?.value ?? ''));
    this.formControlOptions.defaultValue = this.value;
    this.valueInitialised = true;
    this.syncFormValue();
    this.validate();
  }

  private normalizeValue(): void {
    if (!this.value || this.options.length === 0) return;
    if (this.options.some((option) => option.value === this.value)) return;

    this.value = '';
    this.syncFormValue();
    this.validate();
    this.requestUpdate();
  }

  private handleTypeahead(character: string): void {
    window.clearTimeout(this.typeaheadTimer);
    const value = character.toLowerCase();
    this.typeahead = this.typeahead.endsWith(value) ? value : this.typeahead + value;
    this.typeaheadTimer = window.setTimeout(() => {
      this.typeahead = '';
    }, 500);

    if (!this.open) this.openMenu();

    const options = this.options;
    const start = this.activeIndex >= 0 ? this.activeIndex + 1 : 0;

    for (let step = 0; step < options.length; step += 1) {
      const index = (start + step) % options.length;
      const option = options[index];
      if (option && !option.disabled && option.label.toLowerCase().startsWith(this.typeahead)) {
        this.activeIndex = index;
        this.requestUpdate();
        this.scrollActiveIntoView();
        return;
      }
    }
  }

  private focusListbox(): void {
    this.renderRoot.querySelector<HTMLElement>('.listbox')?.focus({ preventScroll: true });
  }

  private scrollActiveIntoView(): void {
    if (this.activeIndex < 0) return;

    void this.updateComplete.then(() => {
      this.renderRoot
        .querySelector(`#${this.optionId(this.activeIndex)}`)
        ?.scrollIntoView({ block: 'nearest' });
    });
  }

  private openMenu(direction: 'first' | 'last' = 'first'): void {
    if (this.isDisabled || this.options.length === 0) return;

    const selected = this.options.findIndex((option) => option.value === this.value);
    const preferred =
      selected >= 0
        ? selected
        : direction === 'last'
          ? this.lastEnabledIndex()
          : this.firstEnabledIndex();

    this.activeIndex = preferred;
    this.floating.show(this.triggerElement());
    this.scrollActiveIntoView();
  }

  private close(focusTrigger = false): void {
    this.floating.hide({ restoreFocus: focusTrigger });
  }

  private choose(index: number): void {
    const option = this.options[index];
    if (!option || option.disabled) return;

    const changed = option.value !== this.value;
    this.value = option.value;
    this.syncFormValue();
    this.validate();
    this.close(true);

    if (changed) this.emit('lm-change', { value: option.value });
    this.requestUpdate();
  }

  private moveActive(delta: number): void {
    const options = this.options;
    if (options.length === 0) return;

    let index = this.activeIndex;
    for (let step = 0; step < options.length; step += 1) {
      index = (index + delta + options.length) % options.length;
      if (!options[index]?.disabled) {
        this.activeIndex = index;
        return;
      }
    }
  }

  private firstEnabledIndex(): number {
    return this.options.findIndex((option) => !option.disabled);
  }

  private lastEnabledIndex(): number {
    for (let index = this.options.length - 1; index >= 0; index -= 1) {
      if (!this.options[index]?.disabled) return index;
    }
    return -1;
  }

  override syncFormValue(): void {
    this.formControl.setFormValue(this.value || null);
  }

  protected override validate(): void {
    const flags: ValidityStateFlags = {};

    if (this.required && !this.value) flags.valueMissing = true;
    if (this.invalid) flags.customError = true;

    let message = '';
    if (this.invalid) {
      message = this.errorMessage || msg('Invalid value', { id: 'select.invalid' });
    } else if (flags.valueMissing) {
      message = this.errorMessage || msg('Please select an option.', { id: 'select.valueMissing' });
    }

    this.lastValidationMessage = message;
    this.formControl.setValidity(
      flags,
      message,
      this.renderRoot.querySelector<HTMLButtonElement>('.trigger') ?? undefined,
    );
  }

  private optionId(index: number): string {
    return `${this.field.id}-option-${index}`;
  }

  private renderListbox() {
    if (this.options.length === 0) {
      return html`<div class="empty">${msg('No options', { id: 'select.empty' })}</div>`;
    }

    return html`
      <div
        part="listbox"
        class="listbox"
        id=${this.listboxId}
        role="listbox"
        tabindex="-1"
        aria-label=${this.ariaLabel || nothing}
        aria-labelledby=${this.ariaLabel ? nothing : this.field.labelId}
        aria-activedescendant=${this.activeIndex >= 0 ? this.optionId(this.activeIndex) : nothing}
        @keydown=${this.handleTriggerKeydown}
      >
        ${repeat(
          this.options,
          (option) => option.value,
          (option, index) => html`
            <div
              part="option"
              id=${this.optionId(index)}
              role="option"
              class="option ${option.disabled ? 'disabled' : ''} ${
                index === this.activeIndex ? 'active' : ''
              } ${option.value === this.value ? 'selected' : ''}"
              aria-selected=${option.value === this.value ? 'true' : 'false'}
              aria-disabled=${option.disabled ? 'true' : nothing}
              @click=${() => this.handleOptionClick(index)}
              @keydown=${this.handleOptionKeydown}
              @pointermove=${() => this.handleOptionPointerMove(index)}
            >
              ${
                option.element.localName === 'option'
                  ? option.label
                  : html`<span
                      part="option-content"
                      class="option-content"
                      data-option-index=${index}
                    ></span>`
              }
              ${
                option.value === this.value
                  ? html`<span class="check" aria-hidden="true">✓</span>`
                  : nothing
              }
            </div>
          `,
        )}
      </div>
    `;
  }

  private selectedViews(option: SelectOption): Element[] {
    if (option.element.localName === 'option') return [];
    return Array.from(option.element.children).filter(
      (child) => child.getAttribute('slot') === 'selected',
    );
  }

  private syncOptionContent(): void {
    if (!this.open) this.optionContentSignature = '';

    const options = this.options;
    const optionSignature = `${this.open}|${this.resolvedPresentation}|${options.length}|${this.collection.version}`;
    if (this.open && optionSignature !== this.optionContentSignature) {
      this.optionContentSignature = optionSignature;
      const contents = this.renderRoot.querySelectorAll<HTMLElement>('.option-content');
      for (const content of contents) {
        const index = Number(content.dataset.optionIndex);
        const option = options[index];
        content.replaceChildren();
        if (option && option.element.localName !== 'option') {
          const clone = option.element.cloneNode(true) as HTMLElement;
          for (const child of Array.from(clone.children)) {
            if (child.getAttribute('slot') === 'selected') child.remove();
          }
          content.append(clone);
        }
      }
    }

    const valueSignature = `${this.value}|${this.collection.version}`;
    if (valueSignature === this.valueContentSignature) return;
    this.valueContentSignature = valueSignature;

    const selectedContent = this.renderRoot.querySelector<HTMLElement>('.value-content');
    if (!selectedContent) return;

    selectedContent.replaceChildren();
    if (!this.selectedOption) return;
    for (const view of this.selectedViews(this.selectedOption)) {
      selectedContent.append(view.cloneNode(true));
    }
  }

  private renderSurfaceContent() {
    if (this.resolvedPresentation === 'sheet') {
      return html`
        <div
          part="sheet"
          class="sheet"
          role="dialog"
          aria-modal="true"
          aria-label=${this.ariaLabel || nothing}
          aria-labelledby=${this.ariaLabel ? nothing : this.field.labelId}
        >
          ${this.renderListbox()}
        </div>
      `;
    }

    return html`<div part="popover" class="popover">${this.renderListbox()}</div>`;
  }

  protected override renderControl() {
    return nothing;
  }

  protected render() {
    const invalid = this.field.invalid;
    const errorText = this.field.errorText;
    const helpVisible = this.field.helpVisible;
    const describedBy = this.field.describedBy;
    const activeId =
      this.open && this.activeIndex >= 0 ? this.optionId(this.activeIndex) : undefined;
    const hasRichValue = this.selectedOption
      ? this.selectedViews(this.selectedOption).length > 0
      : false;

    return html`
      <div part="field" class="field">
        <label part="label" class="label" id=${this.field.labelId} for=${this.triggerId}>
          <slot name="label">${this.label}</slot>
          ${
            this.required
              ? html`<span part="required" class="required" aria-hidden="true">*</span>`
              : nothing
          }
        </label>

        <button
          part="trigger"
          class="trigger ${invalid ? 'invalid' : ''}"
          id=${this.triggerId}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded=${this.open ? 'true' : 'false'}
          aria-controls=${this.listboxId}
          aria-activedescendant=${activeId ?? nothing}
          aria-label=${this.ariaLabel || nothing}
          aria-invalid=${invalid ? 'true' : nothing}
          aria-required=${this.required ? 'true' : nothing}
          aria-describedby=${describedBy || nothing}
          ?disabled=${this.isDisabled}
          @click=${this.handleTriggerClick}
          @keydown=${this.handleTriggerKeydown}
        >
          <span
            part="value"
            class="value ${this.selectedLabel ? '' : 'placeholder'} ${
              hasRichValue ? 'has-rich' : ''
            }"
          >
            <span class="value-fallback">${this.selectedLabel}</span>
            <span part="value-content" class="value-content"></span>
            ${
              this.selectedLabel
                ? nothing
                : this.placeholder || msg('Select an option', { id: 'select.placeholder' })
            }
          </span>
          <span class="chevron" aria-hidden="true"></span>
        </button>

        ${renderFloatingSurface(this.floating, { content: this.renderSurfaceContent() })}
        ${
          errorText
            ? html`<div part="help-text" id=${this.field.errorId} class="help error">
                ${errorText}
              </div>`
            : helpVisible
              ? html`<div part="help-text" id=${this.field.helpId} class="help">
                  <slot name="help-text" @slotchange=${this.field.handleHelpSlot}>
                    ${this.helpText}
                  </slot>
                </div>`
              : html`<slot
                  name="help-text"
                  style="display: none"
                  @slotchange=${this.field.handleHelpSlot}
                ></slot>`
        }
        <slot style="display: none" @slotchange=${this.handleSlotChange}></slot>
        <div class="live" role="status">${errorText}</div>
      </div>
    `;
  }
}

defineElement('lm-select', LmSelect);

declare global {
  interface HTMLElementTagNameMap {
    'lm-select': LmSelect;
  }
}
