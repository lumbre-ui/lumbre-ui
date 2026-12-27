import { css } from 'lit';

export const schedulerEventStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    min-inline-size: 0;
    color: var(--lm-scheduler-event-fg, var(--lm-color-text, #16181d));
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
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.0625rem;
    min-inline-size: 0;
    block-size: 100%;
    padding: 1px var(--lm-space-1, 0.25rem);
    overflow: hidden;
    border: 1px solid;
    border-inline-start-width: 3px;
    border-radius: var(--lm-scheduler-event-radius, var(--lm-radius-sm, 0.375rem));
    background: var(--lm-scheduler-event-bg, var(--lm-scheduler-event-custom-bg, var(--_tone-bg)));
    color: var(--lm-scheduler-event-fg, var(--lm-scheduler-event-custom-fg, var(--_tone-fg)));
    border-color: var(
      --lm-scheduler-event-border,
      var(--lm-scheduler-event-custom, var(--_tone-border))
    );
    --_tone-bg: var(--lm-color-accent-soft, #e8edff);
    --_tone-fg: var(--lm-color-accent-text, #2a3f9e);
    --_tone-border: var(--lm-color-accent, #4666e0);
  }

  .base[data-tone='neutral'] {
    --_tone-bg: var(--lm-color-surface-sunken, #eceff4);
    --_tone-fg: var(--lm-color-text, #16181d);
    --_tone-border: var(--lm-color-border-strong, #c9cfda);
  }

  .base[data-tone='success'] {
    --_tone-bg: color-mix(
      in srgb,
      var(--lm-color-success, #1f9d74) 12%,
      var(--lm-color-surface, #ffffff)
    );
    --_tone-fg: var(--lm-color-success-text, #0e7a57);
    --_tone-border: var(--lm-color-success, #1f9d74);
  }

  .base[data-tone='warning'] {
    --_tone-bg: color-mix(
      in srgb,
      var(--lm-color-warning, #a86b00) 12%,
      var(--lm-color-surface, #ffffff)
    );
    --_tone-fg: var(--lm-color-warning-text, #8a5a00);
    --_tone-border: var(--lm-color-warning, #a86b00);
  }

  .base[data-tone='danger'] {
    --_tone-bg: color-mix(
      in srgb,
      var(--lm-color-danger, #c92a3a) 12%,
      var(--lm-color-surface, #ffffff)
    );
    --_tone-fg: var(--lm-color-danger-text, #b42333);
    --_tone-border: var(--lm-color-danger, #c92a3a);
  }

  .base[data-cues] {
    background-image: repeating-linear-gradient(
      135deg,
      color-mix(in srgb, currentColor 20%, transparent) 0 2px,
      transparent 2px 7px
    );
  }

  .base[data-cues][data-tone='primary'] {
    background-image: repeating-linear-gradient(
      45deg,
      color-mix(in srgb, currentColor 20%, transparent) 0 2px,
      transparent 2px 8px
    );
  }

  .base[data-cues][data-tone='success'] {
    background-image: radial-gradient(
      circle at 2px 2px,
      color-mix(in srgb, currentColor 24%, transparent) 1.25px,
      transparent 1.5px
    );
    background-size: 6px 6px;
  }

  .base[data-cues][data-tone='warning'] {
    background-image: repeating-linear-gradient(
      90deg,
      color-mix(in srgb, currentColor 20%, transparent) 0 2px,
      transparent 2px 9px
    );
  }

  .base[data-cues][data-tone='danger'] {
    background-image:
      repeating-linear-gradient(
        45deg,
        color-mix(in srgb, currentColor 18%, transparent) 0 2px,
        transparent 2px 8px
      ),
      repeating-linear-gradient(
        135deg,
        color-mix(in srgb, currentColor 18%, transparent) 0 2px,
        transparent 2px 8px
      );
  }

  .base[data-status='tentative'] {
    border-style: dashed;
  }

  .base[data-status='cancelled'] {
    border-style: dashed;
    text-decoration: line-through;
  }

  .base[data-selected] {
    outline: 2px solid var(--lm-color-focus, #4666e0);
    outline-offset: -2px;
  }

  :host([continues-before]) .base {
    border-start-start-radius: 0;
    border-end-start-radius: 0;
    border-inline-start-style: dashed;
  }

  :host([continues-after]) .base {
    border-start-end-radius: 0;
    border-end-end-radius: 0;
    border-inline-end: 1px dashed var(--lm-scheduler-event-border, var(--_tone-border));
  }

  .title {
    display: block;
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: var(--lm-weight-medium, 500);
    line-height: 1rem;
  }

  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--lm-space-2, 0.5rem);
    min-inline-size: 0;
    font-size: 0.6875rem;
    line-height: 0.875rem;
  }

  .time {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--lm-scheduler-muted, var(--lm-color-text-muted, #5b6472));
    font-variant-numeric: tabular-nums;
  }

  .status {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 0.125rem;
    white-space: nowrap;
    font-weight: var(--lm-weight-medium, 500);
  }

  .status-icon {
    font-weight: var(--lm-weight-bold, 700);
    line-height: 1;
  }

  .handle {
    position: absolute;
    inset-inline: 0;
    z-index: 1;
    block-size: 0.5rem;
    cursor: ns-resize;
    touch-action: none;
  }

  .handle-start {
    inset-block-start: 0;
  }

  .handle-end {
    inset-block-end: 0;
  }

  .handle::after {
    content: '';
    position: absolute;
    inset-block-start: 50%;
    inset-inline-start: 50%;
    inline-size: 1.5rem;
    block-size: 2px;
    border-radius: var(--lm-radius-full, 999px);
    background: currentColor;
    opacity: 0;
    transform: translate(-50%, -50%);
  }

  .base:hover .handle::after,
  .base[data-selected] .handle::after,
  .base:focus-within .handle::after {
    opacity: 0.55;
  }

  @media (prefers-reduced-motion: no-preference) {
    .handle::after {
      transition: opacity var(--lm-duration-fast, 120ms)
        var(--lm-easing, cubic-bezier(0.2, 0, 0, 1));
    }

    .base {
      transition:
        background-color var(--lm-duration-fast, 120ms) var(--lm-easing, cubic-bezier(0.2, 0, 0, 1)),
        border-color var(--lm-duration-fast, 120ms) var(--lm-easing, cubic-bezier(0.2, 0, 0, 1));
    }
  }

  @media (forced-colors: active) {
    .base,
    .base[data-tone],
    .base[data-cues] {
      border-color: CanvasText;
      background: Canvas;
      background-image: none;
      color: CanvasText;
      forced-color-adjust: none;
    }

    .base[data-status='tentative'],
    .base[data-status='cancelled'],
    :host([continues-before]) .base,
    :host([continues-after]) .base {
      border-style: dashed;
    }

    .base[data-selected] {
      outline: 2px solid Highlight;
      outline-offset: -2px;
    }

    .handle::after {
      background: Highlight;
    }

    .time {
      color: CanvasText;
    }
  }
`;
