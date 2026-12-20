import { css } from 'lit';

export const kanbanColumnStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    min-inline-size: 0;
    flex: 0 0 18rem;
    flex-basis: var(--lm-kanban-column-size, clamp(16rem, 78cqi, 20rem));
    color: var(--lm-kanban-column-fg, var(--lm-color-text, #16181d));
    font-family: var(--lm-font-sans, ui-sans-serif, system-ui, sans-serif);
    font-size: var(--lm-text-base-size, 0.875rem);
    line-height: var(--lm-text-base-line, 1.25rem);

    --lm-kanban-column-bg: var(--lm-color-surface-sunken, #eceff4);
    --lm-kanban-column-border: var(--lm-color-border, #dfe3ea);
    --lm-kanban-column-padding: var(--lm-space-2, 0.5rem);
    --lm-kanban-column-radius: var(--lm-radius-lg, 0.875rem);
    --lm-kanban-gap: var(--lm-space-2, 0.5rem);
  }

  :host([collapsed]) {
    flex: 0 0 auto;
    flex-basis: auto;
  }

  .base {
    display: flex;
    flex: 1;
    flex-direction: column;
    box-sizing: border-box;
    min-inline-size: 0;
    min-block-size: 0;
    block-size: 100%;
    padding: var(--lm-kanban-column-padding);
    border: 1px solid var(--lm-kanban-column-border);
    border-radius: var(--lm-kanban-column-radius);
    background: var(--lm-kanban-column-bg);
  }

  :host([data-drop-target]) .base {
    outline: 2px solid var(--lm-color-accent, #4666e0);
    outline-offset: -2px;
  }

  :host([data-drop-blocked]) .base {
    outline: 2px dashed var(--lm-color-danger, #c9372c);
    outline-offset: -2px;
  }

  :host([data-over-limit]) .base {
    border-color: var(--lm-color-danger, #c9372c);
  }

  .header {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--lm-space-2, 0.5rem);
    min-block-size: 2rem;
    padding: 0 var(--lm-space-1, 0.25rem) var(--lm-space-2, 0.5rem);
  }

  .collapse {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    inline-size: 1.75rem;
    block-size: 1.75rem;
    padding: 0;
    border: 0;
    border-radius: var(--lm-radius-sm, 0.375rem);
    background: transparent;
    color: inherit;
    cursor: pointer;
  }

  .collapse[hidden] {
    display: none;
  }

  .collapse:hover {
    background: var(--lm-color-surface-raised, #ffffff);
  }

  .collapse:focus-visible {
    outline: 2px solid var(--lm-color-focus, #4666e0);
    outline-offset: 1px;
  }

  .chevron {
    box-sizing: border-box;
    inline-size: 0.5rem;
    block-size: 0.5rem;
    border-inline-end: 2px solid currentColor;
    border-block-end: 2px solid currentColor;
    transform: rotate(-45deg);
    transition: transform var(--lm-duration-fast, 120ms) var(--lm-easing, ease);
  }

  .collapse[aria-expanded='true'] .chevron {
    transform: rotate(45deg);
  }

  .heading {
    flex: 1;
    min-inline-size: 0;
    overflow: hidden;
    font-weight: var(--lm-weight-semibold, 600);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .count {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 0.125rem;
    padding-inline: var(--lm-space-1, 0.25rem);
    border-radius: var(--lm-radius-full, 999px);
    color: var(--lm-color-text-muted, #5b6472);
    font-size: var(--lm-text-xs-size, 0.75rem);
    font-variant-numeric: tabular-nums;
    line-height: var(--lm-text-xs-line, 1rem);
    white-space: nowrap;
  }

  :host([data-over-limit]) .count {
    background: color-mix(in srgb, var(--lm-color-danger, #c92a3a) 12%, transparent);
    color: var(--lm-color-danger-text, #b42333);
  }

  .actions {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--lm-space-1, 0.25rem);
  }

  .list {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--lm-kanban-gap);
    min-inline-size: 0;
    min-block-size: 2.5rem;
  }

  .list[hidden] {
    display: none;
  }

  .empty {
    padding: var(--lm-space-4, 1rem) var(--lm-space-2, 0.5rem);
    border: 1px dashed var(--lm-color-border, #dfe3ea);
    border-radius: var(--lm-radius-md, 0.625rem);
    color: var(--lm-color-text-muted, #5b6472);
    font-size: var(--lm-text-sm-size, 0.8125rem);
    line-height: var(--lm-text-sm-line, 1.125rem);
    text-align: center;
  }

  .sr-only {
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

  @media (prefers-reduced-motion: reduce) {
    .chevron {
      transition: none;
    }
  }

  @media (forced-colors: active) {
    .base {
      border-color: CanvasText;
    }

    :host([data-over-limit]) .base {
      border: 2px double CanvasText;
    }

    :host([data-drop-target]) .base {
      outline-color: Highlight;
    }

    :host([data-drop-blocked]) .base {
      outline-color: CanvasText;
    }

    .collapse:focus-visible {
      outline-color: Highlight;
    }

    .collapse:hover {
      background: Highlight;
      color: HighlightText;
    }

    .empty {
      border-color: CanvasText;
    }

    :host([data-over-limit]) .count {
      background: transparent;
      color: CanvasText;
    }
  }
`;
