import { css } from 'lit';

export const schedulerResourceStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    inline-size: var(--lm-scheduler-resource-width, 100%);
    max-inline-size: 100%;
    min-inline-size: 0;
    color: var(--lm-scheduler-fg, var(--lm-color-text, #16181d));
    font-family: var(
      --lm-scheduler-font-family,
      var(--lm-font-sans, ui-sans-serif, system-ui, sans-serif)
    );
    font-size: var(--lm-text-xs-size, 0.75rem);
    line-height: var(--lm-text-xs-line, 1rem);
    --_resource-accent: var(--lm-color-border-strong, #c9cfda);
  }

  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  .base {
    display: flex;
    flex-direction: column;
    min-inline-size: 0;
    block-size: 100%;
    border-inline-start: 1px solid var(--lm-scheduler-border, var(--lm-color-border, #dfe3ea));
    background: var(--lm-scheduler-bg, var(--lm-color-surface-raised, #ffffff));
    color: var(--lm-scheduler-fg, var(--lm-color-text, #16181d));
  }

  .base[data-tone='primary'] {
    --_resource-accent: var(--lm-color-accent, #4666e0);
  }

  .base[data-tone='success'] {
    --_resource-accent: var(--lm-color-success, #1f9d74);
  }

  .base[data-tone='warning'] {
    --_resource-accent: var(--lm-color-warning, #a86b00);
  }

  .base[data-tone='danger'] {
    --_resource-accent: var(--lm-color-danger, #c92a3a);
  }

  .header {
    display: flex;
    flex-direction: column;
    gap: 0.0625rem;
    min-inline-size: 0;
    min-block-size: var(--lm-scheduler-lane-header-height, auto);
    padding: 0.25rem var(--lm-space-2, 0.5rem);
    border-block-end: 1px solid var(--lm-scheduler-border, var(--lm-color-border, #dfe3ea));
    border-block-start: 2px solid var(--lm-scheduler-resource-custom, var(--_resource-accent));
    background: var(--lm-scheduler-bg, var(--lm-color-surface-raised, #ffffff));
  }

  .base[data-cues] .header {
    background-image: repeating-linear-gradient(
      135deg,
      color-mix(in srgb, var(--_resource-accent) 18%, transparent) 0 2px,
      transparent 2px 7px
    );
  }

  .title {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--lm-text-xs-size, 0.75rem);
    font-weight: var(--lm-weight-semibold, 600);
    line-height: var(--lm-text-xs-line, 1rem);
  }

  .subtitle {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--lm-scheduler-muted, var(--lm-color-text-muted, #5b6472));
    font-size: 0.6875rem;
    line-height: 0.9375rem;
  }

  .body {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-inline-size: 0;
    min-block-size: 0;
  }

  @media (prefers-reduced-motion: no-preference) {
    .header {
      transition:
        background-color var(--lm-duration-fast, 120ms) var(--lm-easing, cubic-bezier(0.2, 0, 0, 1)),
        border-color var(--lm-duration-fast, 120ms) var(--lm-easing, cubic-bezier(0.2, 0, 0, 1));
    }
  }

  @media (forced-colors: active) {
    .base,
    .header {
      border-color: CanvasText;
      background: Canvas;
      background-image: none;
      color: CanvasText;
      forced-color-adjust: none;
    }

    .subtitle {
      color: CanvasText;
    }
  }
`;
