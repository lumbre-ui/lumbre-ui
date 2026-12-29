import { css } from 'lit';

export const listStyles = css`
  :host {
    display: block;
    min-inline-size: 0;
  }

  .scroll {
    max-block-size: inherit;
    border: 1px solid var(--lm-color-border, #dfe3ea);
    border-radius: var(--lm-radius-md, 0.625rem);
    background: var(--lm-color-surface-raised, #ffffff);

    --lm-scrollbar-size: 0.5rem;
    --lm-scrollbar-track: transparent;
    --lm-scrollbar-thumb: var(--lm-color-border-strong, #c9cfda);
    --lm-scrollbar-thumb-hover: var(--lm-color-text-muted, #5b6472);
  }

  .base {
    display: flex;
    flex-direction: column;
    gap: 1px;
    padding: var(--lm-space-1, 0.25rem);
  }

  :host([virtual]) .base {
    box-sizing: border-box;
    gap: 0;
  }

  ::slotted(lm-option) {
    margin: 0;
  }

  :host([virtual]) ::slotted(lm-option) {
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

  @media (forced-colors: active) {
    .scroll {
      border-color: CanvasText;
    }
  }
`;
