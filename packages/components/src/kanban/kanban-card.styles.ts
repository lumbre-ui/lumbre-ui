import { css } from 'lit';

export const kanbanCardStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    min-inline-size: 0;
    color: var(--lm-kanban-card-fg, var(--lm-color-text, #16181d));
    font-family: var(--lm-font-sans, ui-sans-serif, system-ui, sans-serif);
    font-size: var(--lm-text-base-size, 0.875rem);
    line-height: var(--lm-text-base-line, 1.25rem);
    cursor: pointer;
    outline: none;

    --lm-kanban-card-bg: var(--lm-color-surface, #ffffff);
    --lm-kanban-card-fg: var(--lm-color-text, #16181d);
    --lm-kanban-card-border: var(--lm-color-border, #dfe3ea);
    --lm-kanban-card-padding: var(--lm-space-3, 0.75rem);
    --lm-kanban-card-radius: var(--lm-radius-md, 0.625rem);
    --lm-kanban-card-gap: var(--lm-space-2, 0.5rem);
    --lm-kanban-card-shadow: none;
  }

  :host([selected]) {
    --lm-kanban-card-border: var(--lm-color-accent, #4666e0);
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
    border-radius: var(--lm-kanban-card-radius);
  }

  .base {
    display: flex;
    flex-direction: column;
    gap: var(--lm-kanban-card-gap);
    box-sizing: border-box;
    min-inline-size: 0;
    padding: var(--lm-kanban-card-padding);
    border: 1px solid var(--lm-kanban-card-border);
    border-radius: var(--lm-kanban-card-radius);
    background: var(--lm-kanban-card-bg);
    box-shadow: var(--lm-kanban-card-shadow);
    overflow-wrap: anywhere;
  }

  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--lm-space-2, 0.5rem);
    min-block-size: 1.25rem;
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

  .actions {
    display: inline-flex;
    align-items: center;
    gap: var(--lm-space-1, 0.25rem);
    margin-inline-start: auto;
  }

  .content {
    min-inline-size: 0;
  }

  @media (forced-colors: active) {
    .base {
      border-color: CanvasText;
    }

    :host([selected]) .base {
      border-color: Highlight;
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
  }
`;
