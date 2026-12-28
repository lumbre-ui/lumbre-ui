import { css } from 'lit';

export const treeItemStyles = css`
  :host {
    display: block;
    color: var(--lm-color-text, #16181d);
    font-family: var(--lm-font-sans, ui-sans-serif, system-ui, sans-serif);
    font-size: var(--lm-text-base-size, 0.875rem);
    line-height: var(--lm-text-base-line, 1.25rem);
    outline: none;
  }

  :host([disabled]) {
    opacity: 0.5;
  }

  .base {
    display: flex;
    align-items: flex-start;
    gap: var(--lm-space-1, 0.25rem);
  }

  .item {
    flex: 1;
    min-inline-size: 0;
    outline: none;
  }

  .row {
    display: flex;
    align-items: center;
    gap: var(--lm-space-1, 0.25rem);
    min-block-size: 2rem;
    padding-inline: var(--lm-space-2, 0.5rem);
    border-radius: var(--lm-radius-sm, 0.375rem);
    cursor: pointer;
  }

  :host(:not([disabled]):hover) .row {
    background: var(--lm-color-surface-sunken, #eceff4);
  }

  :host([selected]) .row {
    background: var(--lm-color-accent-soft, #e7ecff);
    color: var(--lm-color-accent-text, #2a3f9e);
  }

  :host([data-lm-virtual]) {
    block-size: var(--lm-row-height);
  }

  :host([data-lm-virtual]) .base,
  :host([data-lm-virtual]) .item {
    block-size: 100%;
  }

  :host([data-lm-virtual]) .row {
    box-sizing: border-box;
    block-size: 100%;
    min-block-size: 0;
    padding-inline-start: calc(
      var(--lm-space-2, 0.5rem) +
        var(--lm-tree-depth, 0) * var(--lm-space-4, 1rem)
    );
  }

  :host([data-lm-virtual]) .group {
    display: none;
  }

  .item:focus-visible > .row {
    outline: 2px solid var(--lm-color-focus, #4666e0);
    outline-offset: -2px;
  }

  :host([data-drop-target][data-drop-position='before']) .row {
    box-shadow: inset 0 2px 0 0 var(--lm-color-accent, #4666e0);
  }

  :host([data-drop-target][data-drop-position='after']) .row {
    box-shadow: inset 0 -2px 0 0 var(--lm-color-accent, #4666e0);
  }

  :host([data-drop-target][data-drop-position='inside']) .row {
    outline: 2px dashed var(--lm-color-accent, #4666e0);
    outline-offset: -2px;
    background: var(--lm-color-accent-soft, #e7ecff);
  }

  .toggle,
  .spacer {
    flex: none;
    inline-size: 1.25rem;
    block-size: 1.25rem;
  }

  .toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 0;
    border-radius: var(--lm-radius-sm, 0.375rem);
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  .toggle::before {
    content: '';
    inline-size: 0.5rem;
    block-size: 0.5rem;
    border-inline-end: 2px solid currentColor;
    border-block-end: 2px solid currentColor;
    transform: rotate(-45deg);
    transition: transform var(--lm-duration-fast, 120ms) var(--lm-easing, ease);
  }

  :host([expanded]) .toggle::before {
    transform: rotate(45deg);
  }

  .media {
    display: inline-flex;
    flex: none;
  }

  .media:empty {
    display: none;
  }

  .label {
    flex: 1;
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .label[hidden] {
    display: none;
  }

  .editor {
    flex: 1;
    box-sizing: border-box;
    min-inline-size: 0;
    block-size: 1.5rem;
    border: 1px solid var(--lm-color-focus, #4666e0);
    border-radius: var(--lm-radius-sm, 0.375rem);
    background: var(--lm-color-surface-raised, #ffffff);
    color: var(--lm-color-text, #16181d);
    font: inherit;
    padding-inline: var(--lm-space-1, 0.25rem);
  }

  .editor:focus-visible {
    outline: 2px solid var(--lm-color-focus, #4666e0);
    outline-offset: 1px;
  }

  .actions {
    display: none;
    flex: none;
    align-items: center;
    gap: var(--lm-space-1, 0.25rem);
    min-block-size: 2rem;
  }

  :host([has-actions]) .actions {
    display: inline-flex;
  }

  .group {
    margin-inline-start: var(--lm-space-5, 1.25rem);
  }

  .group[hidden] {
    display: none;
  }

  @media (prefers-reduced-motion: reduce) {
    .toggle::before {
      transition: none;
    }
  }

  @media (forced-colors: active) {
    :host([disabled]) {
      color: GrayText;
      opacity: 1;
    }

    :host([selected]) .row {
      background: Highlight;
      color: HighlightText;
    }

    .item:focus-visible > .row {
      outline-color: Highlight;
    }

    .toggle:focus-visible {
      outline: 2px solid Highlight;
      outline-offset: 1px;
    }

    .editor {
      border-color: Highlight;
      background: Canvas;
      color: CanvasText;
    }

    :host([data-drop-target][data-drop-position='before']) .row {
      forced-color-adjust: none;
      box-shadow: inset 0 2px 0 0 Highlight;
      outline: none;
    }

    :host([data-drop-target][data-drop-position='after']) .row {
      forced-color-adjust: none;
      box-shadow: inset 0 -2px 0 0 Highlight;
      outline: none;
    }

    :host([data-drop-target][data-drop-position='inside']) .row {
      outline: 2px dashed Highlight;
      background: Canvas;
      color: Highlight;
    }
  }
`;

export const treeStyles = css`
  :host {
    display: block;
    min-inline-size: 0;
  }

  .base {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  :host([virtual]) .base {
    box-sizing: border-box;
    gap: 0;
  }

  ::slotted(lm-tree-item) {
    margin: 0;
  }

  :host([virtual]) ::slotted(lm-tree-item) {
    flex: none;
    block-size: var(--lm-row-height);
  }

  .status {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
`;
