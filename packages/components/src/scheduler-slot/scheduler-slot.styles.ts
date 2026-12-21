import { css } from 'lit';

export const schedulerSlotStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    inline-size: 100%;
    min-inline-size: 0;
    color: var(--lm-scheduler-fg, var(--lm-color-text, #16181d));
    font-family: var(
      --lm-scheduler-font-family,
      var(--lm-font-sans, ui-sans-serif, system-ui, sans-serif)
    );
    font-size: var(--lm-text-xs-size, 0.75rem);
    line-height: var(--lm-text-xs-line, 1rem);
  }

  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  .base {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: var(--lm-space-1, 0.25rem);
    block-size: 100%;
    min-block-size: 100%;
    min-inline-size: 0;
    padding: 1px var(--lm-space-1, 0.25rem);
    overflow: hidden;
    border: 1px solid
      var(
        --lm-scheduler-slot-accent,
        var(--lm-scheduler-slot-available, var(--lm-color-success, #1f9d74))
      );
    border-inline-start-width: 3px;
    border-radius: var(--lm-radius-sm, 0.375rem);
    background: var(--lm-scheduler-slot-bg, var(--lm-color-surface, #ffffff));
    color: var(--lm-scheduler-fg, var(--lm-color-text, #16181d));
    --lm-scheduler-slot-accent: var(
      --lm-scheduler-slot-available,
      var(--lm-color-success, #1f9d74)
    );
  }

  .base[data-status='available'] {
    --lm-scheduler-slot-accent: var(
      --lm-scheduler-slot-available,
      var(--lm-color-success, #1f9d74)
    );
  }

  .base[data-status='unavailable'] {
    --lm-scheduler-slot-accent: var(
      --lm-scheduler-slot-unavailable,
      var(--lm-color-danger, #c92a3a)
    );
    border-style: dashed;
    background: color-mix(
      in srgb,
      var(--lm-scheduler-slot-unavailable, var(--lm-color-danger, #c92a3a)) 10%,
      var(--lm-scheduler-slot-bg, var(--lm-color-surface, #ffffff))
    );
  }

  .base[data-status='pending'] {
    --lm-scheduler-slot-accent: var(--lm-scheduler-slot-pending, var(--lm-color-warning, #a86b00));
    border-style: dotted;
    background: color-mix(
      in srgb,
      var(--lm-scheduler-slot-pending, var(--lm-color-warning, #a86b00)) 12%,
      var(--lm-scheduler-slot-bg, var(--lm-color-surface, #ffffff))
    );
  }

  .base[data-tone-explicit][data-tone='neutral'] {
    --lm-scheduler-slot-accent: var(--lm-color-border-strong, #c9cfda);
  }

  .base[data-tone-explicit][data-tone='primary'] {
    --lm-scheduler-slot-accent: var(--lm-color-accent, #4666e0);
  }

  .base[data-tone-explicit][data-tone='success'] {
    --lm-scheduler-slot-accent: var(--lm-color-success, #1f9d74);
  }

  .base[data-tone-explicit][data-tone='warning'] {
    --lm-scheduler-slot-accent: var(--lm-color-warning, #a86b00);
  }

  .base[data-tone-explicit][data-tone='danger'] {
    --lm-scheduler-slot-accent: var(--lm-color-danger, #c92a3a);
  }

  .base[data-cues] {
    background-image: repeating-linear-gradient(
      135deg,
      color-mix(in srgb, currentColor 16%, transparent) 0 2px,
      transparent 2px 7px
    );
  }

  .base[data-cues][data-status='available'] {
    background-image: radial-gradient(
      circle at 2px 2px,
      color-mix(in srgb, currentColor 20%, transparent) 1.25px,
      transparent 1.5px
    );
    background-size: 6px 6px;
  }

  .base[data-cues][data-status='pending'] {
    background-image: repeating-linear-gradient(
      90deg,
      color-mix(in srgb, currentColor 18%, transparent) 0 2px,
      transparent 2px 9px
    );
  }

  .base[data-cues][data-status='unavailable'] {
    background-image:
      repeating-linear-gradient(
        45deg,
        color-mix(in srgb, currentColor 16%, transparent) 0 2px,
        transparent 2px 8px
      ),
      repeating-linear-gradient(
        135deg,
        color-mix(in srgb, currentColor 16%, transparent) 0 2px,
        transparent 2px 8px
      );
  }

  .base[data-selected] {
    outline: 2px solid var(--lm-color-focus, #4666e0);
    outline-offset: -2px;
  }

  .label {
    display: block;
    flex: 1 1 auto;
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: var(--lm-weight-medium, 500);
    line-height: 1rem;
  }

  .label:empty {
    display: none;
  }

  .status {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 0.125rem;
    white-space: nowrap;
    font-size: 0.6875rem;
    font-weight: var(--lm-weight-medium, 500);
    line-height: 0.875rem;
  }

  .status-icon {
    font-weight: var(--lm-weight-bold, 700);
    line-height: 1;
  }

  @media (prefers-reduced-motion: no-preference) {
    .base {
      transition:
        background-color var(--lm-duration-fast, 120ms) var(--lm-easing, cubic-bezier(0.2, 0, 0, 1)),
        border-color var(--lm-duration-fast, 120ms) var(--lm-easing, cubic-bezier(0.2, 0, 0, 1));
    }
  }

  @media (forced-colors: active) {
    .base,
    .base[data-status],
    .base[data-cues] {
      border-color: CanvasText;
      background: Canvas;
      background-image: none;
      color: CanvasText;
      forced-color-adjust: none;
    }

    .base[data-status='unavailable'] {
      border-style: dashed;
    }

    .base[data-status='pending'] {
      border-style: dotted;
    }

    .base[data-selected] {
      outline: 2px solid Highlight;
      outline-offset: -2px;
    }
  }
`;
