import { css } from 'lit';

export const cardStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    cursor: var(--lm-card-cursor, default);
    outline: none;

    --lm-card-bg: var(--lm-color-surface, #ffffff);
    --lm-card-border: var(--lm-color-border, #dfe3ea);
    --lm-card-padding: var(--lm-space-4, 1rem);
    --lm-card-radius: var(--lm-radius-lg, 0.875rem);
    --lm-card-shadow: none;
  }

  :host([variant='elevated']) {
    --lm-card-bg: var(--lm-color-surface-raised, #ffffff);
    --lm-card-border: transparent;
    --lm-card-shadow: var(--lm-shadow-md, 0 8px 24px rgb(16 24 40 / 0.08));
  }

  :host([variant='filled']) {
    --lm-card-bg: var(--lm-color-surface-sunken, #eceff4);
    --lm-card-border: transparent;
  }

  :host([selected]) {
    --lm-card-border: var(--lm-color-accent, #4666e0);
  }

  :host([dragging]) {
    position: relative;
    z-index: 20;
    opacity: 0.9;
    pointer-events: none;
    cursor: grabbing;
  }

  :host([dragging]) .base {
    box-shadow: var(--lm-shadow-md, 0 8px 24px rgb(16 24 40 / 0.18));
  }

  :host([disabled]) {
    opacity: 0.55;
    cursor: default;
  }

  :host(:focus-visible) {
    outline: 2px solid var(--lm-color-focus, #4666e0);
    outline-offset: 2px;
    border-radius: var(--lm-card-radius);
  }

  .base {
    box-sizing: border-box;
    overflow: hidden;
    border: 1px solid var(--lm-card-border);
    border-radius: var(--lm-card-radius);
    background: var(--lm-card-bg);
    color: var(--lm-color-text, #16181d);
    box-shadow: var(--lm-card-shadow);
    font-family: var(--lm-font-sans, ui-sans-serif, system-ui, sans-serif);
  }

  .media {
    display: block;
    background: var(--lm-color-surface-sunken, #eceff4);
  }

  .media ::slotted(img),
  .media ::slotted(video) {
    display: block;
    inline-size: 100%;
    object-fit: cover;
  }

  .header,
  .body,
  .footer {
    box-sizing: border-box;
  }

  .header,
  .footer {
    display: none;
    padding-inline: var(--lm-card-padding);
  }

  .header-row {
    display: flex;
    align-items: center;
    gap: var(--lm-space-2, 0.5rem);
    min-block-size: 1.25rem;
    min-inline-size: 0;
  }

  .heading {
    flex: 1;
    min-inline-size: 0;
  }

  .actions {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--lm-space-1, 0.25rem);
    margin-inline-start: auto;
  }

  .drag-handle {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    color: var(--lm-color-text-muted, #5b6472);
    cursor: grab;
    opacity: 0.6;
    touch-action: none;
    user-select: none;
  }

  .drag-handle[hidden] {
    display: none;
  }

  .drag-handle:hover {
    opacity: 0.95;
  }

  .drag-handle svg {
    display: block;
    inline-size: 1rem;
    block-size: 1rem;
  }

  :host([disabled]) .drag-handle {
    cursor: default;
    opacity: 0.3;
  }

  .body {
    padding: var(--lm-card-padding);
  }

  .base.has-header .header {
    display: block;
    padding-block-start: var(--lm-card-padding);
    padding-block-end: var(--lm-space-2, 0.5rem);
  }

  .base.has-header .body {
    padding-block-start: 0;
  }

  .base.has-footer .footer {
    display: block;
    padding-block: var(--lm-space-3, 0.75rem);
    border-block-start: 1px solid var(--lm-card-border);
  }

  .base.has-media .header {
    padding-block-start: var(--lm-space-3, 0.75rem);
  }

  @media (forced-colors: active) {
    .base {
      border-color: CanvasText;
    }

    :host([selected]) {
      --lm-card-border: Highlight;
    }

    :host(:focus-visible) {
      outline-color: Highlight;
    }

    :host([disabled]) {
      color: GrayText;
      opacity: 1;
    }

    :host([disabled]) .drag-handle {
      color: GrayText;
      opacity: 1;
    }

    :host([dragging]) .base {
      border-color: Highlight;
      box-shadow: none;
    }

    .footer {
      border-color: CanvasText;
    }
  }
`;
