import { css } from 'lit';

export const kanbanStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    min-inline-size: 0;
    container-type: inline-size;
    overflow: hidden;
    overflow: clip;
    color: var(--lm-color-text, #16181d);
    font-family: var(--lm-font-sans, ui-sans-serif, system-ui, sans-serif);
    font-size: var(--lm-text-base-size, 0.875rem);
    line-height: var(--lm-text-base-line, 1.25rem);

    --lm-card-cursor: pointer;
  }

  ::slotted(lm-column) {
    flex: 0 0 auto;
    flex-basis: var(--lm-kanban-column-size, clamp(16rem, 78cqi, 20rem));
    min-inline-size: 0;
  }

  .base {
    position: relative;
    box-sizing: border-box;
    min-inline-size: 0;
    container-type: inline-size;
  }

  .scroll {
    display: block;
    min-inline-size: 0;

    --lm-scrollbar-size: 0.5rem;
    --lm-scrollbar-track: transparent;
    --lm-scrollbar-thumb: var(--lm-color-border-strong, #c9cfda);
    --lm-scrollbar-thumb-hover: var(--lm-color-text-muted, #5b6472);
  }

  .scroll::part(viewport) {
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior-inline: contain;
  }

  .board {
    display: flex;
    align-items: stretch;
    gap: var(--lm-kanban-gap, var(--lm-space-3, 0.75rem));
    box-sizing: border-box;
    inline-size: max-content;
    min-inline-size: 100%;
  }

  .drop-indicator {
    position: absolute;
    z-index: 60;
    block-size: 0.25rem;
    border-radius: var(--lm-radius-full, 999px);
    background: var(--lm-color-accent, #4666e0);
    box-shadow: 0 0 0 1px var(--lm-color-surface, #ffffff);
    pointer-events: none;
  }

  .drop-indicator[hidden] {
    display: none;
  }

  .column-drop-indicator {
    position: absolute;
    z-index: 60;
    inline-size: 0.25rem;
    border-radius: var(--lm-radius-full, 999px);
    background: var(--lm-color-accent, #4666e0);
    box-shadow: 0 0 0 1px var(--lm-color-surface, #ffffff);
    pointer-events: none;
  }

  .column-drop-indicator[hidden] {
    display: none;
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

  @media (forced-colors: active) {
    .drop-indicator,
    .column-drop-indicator {
      background: Highlight;
      forced-color-adjust: none;
      box-shadow: none;
    }
  }
`;
