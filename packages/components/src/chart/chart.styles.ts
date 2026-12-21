import { css } from 'lit';

export const chartStyles = css`
  :host {
    display: block;
    color: var(--lm-chart-fg, var(--lm-color-text, #16181d));
    font-family: var(--lm-chart-font, var(--lm-font-sans, system-ui, sans-serif));
    font-size: var(--lm-text-xs-size, 0.75rem);
    line-height: var(--lm-text-xs-line, 1rem);
    --lm-chart-aspect-ratio: 2 / 1;
    --lm-chart-animation-ms: 320;
    --lm-chart-grid: var(--lm-color-border, #dfe3ea);
    --lm-chart-axis: var(--lm-color-text-muted, #6b7486);
  }

  .base {
    display: grid;
    gap: var(--lm-chart-gap, var(--lm-space-3, 0.75rem));
    margin: 0;
  }

  .plot {
    position: relative;
    inline-size: 100%;
    aspect-ratio: var(--lm-chart-aspect-ratio, 2 / 1);
    color: var(--lm-chart-axis);
  }

  .surface {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    overflow: visible;
  }

  .grid-line {
    stroke: var(--lm-chart-grid, #dfe3ea);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }

  .mark {
    vector-effect: non-scaling-stroke;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  path.mark:not([fill='none']) {
    stroke: var(--lm-chart-surface, var(--lm-color-surface, #fff));
    stroke-width: 1;
  }

  .tick {
    position: absolute;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    pointer-events: none;
  }

  .tick-y {
    inset-inline-start: 0;
    inline-size: 7.2%;
    text-align: end;
    transform: translateY(-50%);
  }

  .tick-x {
    inset-block-start: 90%;
    transform: translateX(-50%);
    max-inline-size: 12%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .label {
    position: absolute;
    display: flex;
  }

  .label-text {
    max-inline-size: 100%;
    overflow: hidden;
    padding: 0 var(--lm-space-1, 0.25rem);
    background: var(--lm-color-surface, #fff);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tooltip {
    position: absolute;
    z-index: 1;
    max-inline-size: 18rem;
    padding: var(--lm-space-1, 0.25rem) var(--lm-space-2, 0.5rem);
    border: 1px solid var(--lm-color-border, #dfe3ea);
    border-radius: var(--lm-radius-sm, 0.375rem);
    background: var(--lm-color-surface-raised, #fff);
    color: var(--lm-color-text, #16181d);
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.12);
    font-size: var(--lm-text-xs-size, 0.75rem);
    line-height: var(--lm-text-xs-line, 1rem);
    white-space: pre-line;
    pointer-events: none;
    transform: translate(-50%, calc(-100% - 0.5rem));
  }

  .tooltip[data-placement='bottom'] {
    transform: translate(-50%, 0.5rem);
  }

  .tooltip[hidden] {
    display: none;
  }

  .axis-title {
    position: absolute;
    color: var(--lm-chart-axis, #6b7486);
    font-size: var(--lm-text-xs-size, 0.75rem);
    font-weight: var(--lm-weight-medium, 500);
  }

  .axis-title-x {
    inset-block-start: 99%;
    inset-inline: 0;
    text-align: center;
  }

  .axis-title-y {
    position: static;
    display: block;
    color: var(--lm-chart-axis, #6b7486);
    font-size: var(--lm-text-xs-size, 0.75rem);
    font-weight: var(--lm-weight-medium, 500);
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--lm-space-2, 0.5rem) var(--lm-space-4, 1rem);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: var(--lm-space-2, 0.5rem);
    color: var(--lm-chart-axis, #6b7486);
  }

  .legend-swatch {
    position: relative;
    flex: none;
    inline-size: 0.75rem;
    block-size: 0.75rem;
    border-radius: var(--lm-radius-xs, 0.25rem);
    background: var(--lm-chart-swatch-color, var(--lm-color-chart-1, #3b56c4));
  }

  .legend-swatch[data-pattern='lines'] {
    background-image: repeating-linear-gradient(
      45deg,
      transparent 0 2px,
      var(--lm-color-surface, #fff) 2px 3px
    );
  }

  .legend-swatch[data-pattern='dots'] {
    background-image: radial-gradient(var(--lm-color-surface, #fff) 1px, transparent 1.2px);
    background-size: 4px 4px;
  }

  .message {
    margin: 0;
    color: var(--lm-color-text-muted, #6b7486);
  }

  .table,
  .description {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }

  :host([loading]) .plot,
  :host([error]) .plot {
    opacity: 0.4;
  }

  @media (forced-colors: active) {
    .grid-line {
      stroke: CanvasText;
    }

    .mark,
    path.mark:not([fill='none']) {
      forced-color-adjust: none;
      stroke: CanvasText;
    }

    .mark:not([fill='none']) {
      fill: CanvasText;
    }

    .legend-swatch {
      border: 1px solid CanvasText;
    }

    .label-text {
      border: 1px solid CanvasText;
      background: Canvas;
      color: CanvasText;
    }
  }
`;
