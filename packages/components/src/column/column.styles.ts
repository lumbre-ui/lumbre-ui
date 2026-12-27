import { css } from 'lit';
import { gapAlignmentStyles } from '../layout/shared.js';

export const columnStyles = css`
  ${gapAlignmentStyles('lm-column', 'stretch')}

  :host {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: var(--lm-column-gap);
    align-items: var(--lm-column-align);
    justify-content: var(--lm-column-justify);
    min-inline-size: 0;
    container-type: inline-size;
  }

  :host([container='none']) {
    container-type: normal;
  }

  :host([collapsed]) {
    flex: 0 0 auto;
    flex-basis: auto;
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

  .base {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-self: stretch;
    box-sizing: border-box;
    min-inline-size: 0;
    min-block-size: 0;
    block-size: 100%;
    padding: var(--lm-column-padding, var(--lm-space-2, 0.5rem));
    border: 1px solid var(--lm-column-border, var(--lm-color-border, #dfe3ea));
    border-radius: var(--lm-column-radius, var(--lm-radius-lg, 0.875rem));
    background: var(--lm-column-bg, var(--lm-color-surface-sunken, #eceff4));
    color: var(--lm-column-fg, var(--lm-color-text, #16181d));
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
    gap: var(--lm-column-gap);
    align-items: var(--lm-column-align);
    justify-content: var(--lm-column-justify);
    min-inline-size: 0;
    min-block-size: 2.5rem;
  }

  .list[hidden] {
    display: none;
  }

  .empty {
    padding: var(--lm-space-4, 1rem) var(--lm-space-2, 0.5rem);
    border: 1px dashed var(--lm-column-border, var(--lm-color-border, #dfe3ea));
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

    :host([dragging]) .base {
      border-color: Highlight;
      box-shadow: none;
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
