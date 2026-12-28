import { css } from 'lit';

/**
 * Shared row styles for selectable items.
 *
 * Components add their own tokens on top; the row contract is media + label +
 * description with selected, active and disabled states. Row actions use the
 * opt-in actions slot and stay inside the owning row surface when grid mode is
 * active.
 */
export const itemRowStyles = css`
  :host {
    display: block;
    color: var(--lm-item-color, var(--lm-color-text, #16181d));
    font-family: var(
      --lm-item-font-family,
      var(--lm-font-sans, ui-sans-serif, system-ui, sans-serif)
    );
    font-size: var(--lm-item-font-size, var(--lm-text-base-size, 0.875rem));
    line-height: var(--lm-item-line-height, var(--lm-text-base-line, 1.25rem));
    cursor: pointer;
    outline: none;
  }

  :host([disabled]) {
    opacity: 0.55;
    cursor: default;
  }

  :host([selected]) {
    background: var(--lm-item-bg-selected, var(--lm-color-accent-soft, #e7ecff));
    color: var(--lm-item-color-selected, var(--lm-color-accent-text, #2a3f9e));
  }

  :host([active]) {
    background: var(--lm-item-bg-active, var(--lm-color-surface-sunken, #eceff4));
  }

  :host([data-lm-virtual]) {
    block-size: var(--lm-row-height);
  }

  :host([data-lm-virtual]) .base {
    box-sizing: border-box;
    block-size: 100%;
    min-block-size: 0;
  }

  .base {
    display: flex;
    align-items: center;
    gap: var(--lm-item-gap, var(--lm-space-2, 0.5rem));
    min-block-size: var(--lm-item-min-block, 2.25rem);
    padding: var(--lm-item-padding, var(--lm-space-2, 0.5rem) var(--lm-space-3, 0.75rem));
    border-radius: var(--lm-item-radius, var(--lm-radius-sm, 0.375rem));
  }

  :host(:not([disabled]):not([selected]):not([active]):hover) .base {
    background: var(--lm-item-bg-hover, var(--lm-color-surface-sunken, #eceff4));
  }

  .media {
    display: none;
    flex: none;
    align-items: center;
    justify-content: center;
  }

  :host([has-media]) .media {
    display: inline-flex;
  }

  .field {
    position: relative;
    display: flex;
    flex: 1;
    min-inline-size: 0;
  }

  .item {
    display: flex;
    flex: 1;
    align-items: center;
    min-inline-size: 0;
    outline: none;
  }

  .field.editing .item {
    opacity: 0;
    pointer-events: none;
  }

  .base:focus-visible,
  .item:focus-visible {
    outline: 2px solid var(--lm-color-focus, #4666e0);
    outline-offset: -2px;
  }

  :host([data-drop-target][data-drop-position='before']) .base {
    box-shadow: inset 0 2px 0 0 var(--lm-color-accent, #4666e0);
  }

  :host([data-drop-target][data-drop-position='after']) .base {
    box-shadow: inset 0 -2px 0 0 var(--lm-color-accent, #4666e0);
  }

  :host([data-drop-target][data-drop-position='inside']) .base {
    outline: 2px dashed var(--lm-color-accent, #4666e0);
    outline-offset: -2px;
    background: var(--lm-color-accent-soft, #e7ecff);
  }

  .content {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-inline-size: 0;
  }

  .actions {
    display: none;
    flex: none;
    align-items: center;
    gap: var(--lm-item-actions-gap, var(--lm-space-1, 0.25rem));
  }

  :host([has-actions]) .actions {
    display: inline-flex;
  }

  .editor {
    position: absolute;
    inset-inline: 0;
    inset-block: calc(var(--lm-space-2, 0.5rem) * -1);
    box-sizing: border-box;
    min-inline-size: 0;
    border: 1px solid var(--lm-color-focus, #4666e0);
    border-radius: var(--lm-item-radius, var(--lm-radius-sm, 0.375rem));
    background: var(--lm-color-surface-raised, #ffffff);
    color: var(--lm-color-text, #16181d);
    font: inherit;
    padding-inline: var(--lm-space-2, 0.5rem);
  }

  .editor:focus-visible {
    outline: 2px solid var(--lm-color-focus, #4666e0);
    outline-offset: 1px;
  }

  ::slotted([slot='label']) {
    overflow: hidden;
    color: var(--lm-item-label-color, inherit);
    font-family: inherit;
    font-size: inherit;
    line-height: inherit;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  ::slotted([slot='description']) {
    overflow: hidden;
    color: var(--lm-item-description-color, var(--lm-color-text-muted, #5b6472));
    font-family: inherit;
    font-size: var(--lm-item-description-size, var(--lm-text-sm-size, 0.8125rem));
    line-height: var(--lm-item-description-line, var(--lm-text-sm-line, 1.125rem));
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (forced-colors: active) {
    ::slotted([slot='description']) {
      color: CanvasText;
    }

    .base:focus-visible,
    .item:focus-visible {
      outline-color: Highlight;
    }

    .editor {
      border-color: Highlight;
      background: Canvas;
      color: CanvasText;
    }

    :host([data-drop-target][data-drop-position='before']) .base {
      forced-color-adjust: none;
      box-shadow: inset 0 2px 0 0 Highlight;
      outline: none;
    }

    :host([data-drop-target][data-drop-position='after']) .base {
      forced-color-adjust: none;
      box-shadow: inset 0 -2px 0 0 Highlight;
      outline: none;
    }

    :host([data-drop-target][data-drop-position='inside']) .base {
      outline: 2px dashed Highlight;
      background: Canvas;
      color: Highlight;
    }
  }
`;
