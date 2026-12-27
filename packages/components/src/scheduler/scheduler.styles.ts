import { css } from 'lit';

export const schedulerStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    min-inline-size: 0;
    container-type: inline-size;
    color: var(--lm-scheduler-fg, var(--lm-color-text, #16181d));
    font-family: var(
      --lm-scheduler-font-family,
      var(--lm-font-sans, ui-sans-serif, system-ui, sans-serif)
    );
    font-size: var(--lm-scheduler-font-size, var(--lm-text-sm-size, 0.8125rem));
    line-height: var(--lm-scheduler-line-height, var(--lm-text-sm-line, 1.125rem));

    --lm-scheduler-bg: var(--lm-color-surface-raised, #ffffff);
    --lm-scheduler-fg: var(--lm-color-text, #16181d);
    --lm-scheduler-muted: var(--lm-color-text-muted, #5b6472);
    --lm-scheduler-border: var(--lm-color-border, #dfe3ea);
    --lm-scheduler-slot-height: 2rem;
    --lm-scheduler-axis-width: 4rem;
    --lm-scheduler-resource-width: 12rem;
    --lm-scheduler-day-min-width: 7rem;
    --lm-scheduler-viewport-max-block: 32rem;
    --lm-scheduler-event-stack-offset: 0.5rem;
    --lm-scheduler-slot-bg: var(--lm-color-surface, #ffffff);
    --lm-scheduler-slot-available: var(--lm-color-success, #1f9d74);
    --lm-scheduler-slot-unavailable: var(--lm-color-danger, #c92a3a);
    --lm-scheduler-slot-pending: var(--lm-color-warning, #a86b00);
    --lm-scheduler-selection-bg: var(--lm-color-accent-soft, #e7ecff);
    --lm-scheduler-now-color: var(--lm-color-danger, #c73737);
    --lm-scheduler-radius: var(--lm-radius-md, 0.625rem);
    --lm-scheduler-hover: var(--lm-color-surface-sunken, #eceff4);
    --lm-scheduler-lane-header-height: 2.25rem;
    --lm-scheduler-all-day-row-height: 1.75rem;
  }

  lm-scheduler-event,
  lm-scheduler-slot,
  lm-scheduler-resource {
    display: block;
    min-inline-size: 0;
  }

  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  .base {
    display: flex;
    flex-direction: column;
    gap: var(--lm-scheduler-gap, var(--lm-space-2, 0.5rem));
    min-inline-size: 0;
    max-inline-size: 100%;
    padding: var(--lm-space-2, 0.5rem);
    border-radius: var(--lm-scheduler-radius);
    background: var(--lm-scheduler-bg);
    color: var(--lm-scheduler-fg);
  }

  .header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--lm-space-2, 0.5rem);
    min-inline-size: 0;
  }

  .navigation {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--lm-space-1, 0.25rem);
  }

  .nav-button,
  .today-button,
  .view-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-block-size: max(var(--lm-touch-target, 0px), 2rem);
    padding-inline: var(--lm-space-2, 0.5rem);
    border: 1px solid var(--lm-scheduler-border);
    border-radius: var(--lm-scheduler-radius);
    background: var(--lm-scheduler-bg);
    color: var(--lm-scheduler-fg);
    font: inherit;
    font-weight: var(--lm-weight-medium, 500);
    cursor: pointer;
  }

  .nav-button {
    inline-size: max(var(--lm-touch-target, 0px), 2rem);
    padding: 0;
  }

  .nav-button:hover,
  .today-button:hover,
  .view-button:hover {
    background: var(--lm-scheduler-hover);
  }

  .nav-button:focus-visible,
  .today-button:focus-visible,
  .view-button:focus-visible {
    outline: 2px solid var(--lm-color-focus, #4666e0);
    outline-offset: -2px;
  }

  .chevron {
    inline-size: 0.5rem;
    block-size: 0.5rem;
    border-block-start: 2px solid currentColor;
    border-inline-end: 2px solid currentColor;
  }

  .chevron.previous {
    transform: rotate(-135deg);
  }

  .chevron.next {
    transform: rotate(45deg);
  }

  :host(:dir(rtl)) .chevron.previous {
    transform: rotate(135deg);
  }

  :host(:dir(rtl)) .chevron.next {
    transform: rotate(-45deg);
  }

  .title {
    flex: 1 1 12rem;
    min-inline-size: 0;
    margin: 0;
    font-size: var(--lm-text-base-size, 0.875rem);
    font-weight: var(--lm-weight-semibold, 600);
    line-height: var(--lm-text-base-line, 1.25rem);
    overflow-wrap: anywhere;
  }

  .view-switcher {
    display: inline-flex;
    flex: none;
    flex-wrap: wrap;
    gap: 0;
    padding: 2px;
    border-radius: var(--lm-scheduler-radius);
    background: var(--lm-scheduler-hover);
  }

  .view-button {
    border-color: transparent;
    background: transparent;
    font-weight: var(--lm-weight-regular, 400);
  }

  .view-button[aria-pressed='true'] {
    border-color: var(--lm-scheduler-border);
    background: var(--lm-scheduler-bg);
    color: var(--lm-scheduler-fg);
    font-weight: var(--lm-weight-semibold, 600);
  }

  .toolbar {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--lm-space-2, 0.5rem);
  }

  .toolbar:empty {
    display: none;
  }

  .viewport {
    min-inline-size: 0;
    max-inline-size: 100%;
    overflow: hidden;
    border: 1px solid var(--lm-scheduler-border);
    border-radius: var(--lm-scheduler-radius);
    background: var(--lm-scheduler-slot-bg);
  }

  .scroll {
    max-block-size: var(--lm-scheduler-viewport-max-block);
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--lm-color-border-strong, #c9cfda) transparent;
  }

  .grid-row {
    display: grid;
    grid-template-columns: var(--lm-scheduler-axis-width) repeat(
        var(--lm-scheduler-day-count, 7),
        minmax(var(--lm-scheduler-day-min-width), 1fr)
      );
    min-inline-size: max(
      100%,
      calc(
        var(--lm-scheduler-axis-width) + var(--lm-scheduler-day-count, 7) *
          var(--lm-scheduler-day-min-width)
      )
    );
  }

  .day-headers {
    border-block-end: 1px solid var(--lm-scheduler-border);
    background: var(--lm-scheduler-bg);
  }

  .day-header {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.125rem;
    min-inline-size: 0;
    padding: var(--lm-space-2, 0.5rem) var(--lm-space-1, 0.25rem);
    border-inline-start: 1px solid var(--lm-scheduler-border);
    text-align: center;
  }

  .day-header:first-of-type {
    border-inline-start: 0;
  }

  .day-header .weekday {
    color: var(--lm-scheduler-muted);
    font-size: var(--lm-text-xs-size, 0.75rem);
    text-transform: capitalize;
  }

  .day-header .day-number {
    font-weight: var(--lm-weight-semibold, 600);
    font-variant-numeric: tabular-nums;
  }

  .day-header[aria-current='date'] .day-number {
    color: var(--lm-color-accent-text, #2a3f9e);
  }

  .all-day {
    min-block-size: 2rem;
    border-block-end: 1px solid var(--lm-scheduler-border);
    background: var(--lm-scheduler-bg);
  }

  .all-day-label {
    display: flex;
    align-items: flex-start;
    justify-content: flex-end;
    padding: var(--lm-space-1, 0.25rem);
    border-inline-end: 1px solid var(--lm-scheduler-border);
    color: var(--lm-scheduler-muted);
    font-size: var(--lm-text-xs-size, 0.75rem);
    line-height: var(--lm-text-xs-line, 1rem);
  }

  .all-day-cell {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-inline-size: 0;
    min-block-size: 2rem;
    padding: 2px;
    border-inline-start: 1px solid var(--lm-scheduler-border);
  }

  .all-day-cell:first-of-type {
    border-inline-start: 0;
  }

  .all-day-rows {
    display: grid;
    grid-template-rows: repeat(
      var(--lm-scheduler-all-day-rows, 1),
      var(--lm-scheduler-all-day-row-height, 1.75rem)
    );
    gap: 2px;
    min-inline-size: 0;
  }

  .all-day-rows lm-scheduler-event {
    grid-column: 1;
    min-block-size: 0;
    overflow: hidden;
  }

  .time-layout {
    display: grid;
    grid-template-columns: var(--lm-scheduler-axis-width) 1fr;
    min-inline-size: max(
      100%,
      calc(
        var(--lm-scheduler-axis-width) + var(--lm-scheduler-day-count, 7) *
          var(--lm-scheduler-day-min-width)
      )
    );
  }

  .time-axis {
    display: grid;
    grid-template-rows: repeat(var(--lm-scheduler-slot-count, 48), var(--lm-scheduler-slot-height));
    padding-block-start: var(--lm-scheduler-axis-header-offset, 0px);
    border-inline-end: 1px solid var(--lm-scheduler-border);
    background: var(--lm-scheduler-bg);
  }

  .axis-slot {
    display: flex;
    align-items: flex-start;
    justify-content: flex-end;
    padding-inline-end: var(--lm-space-1, 0.25rem);
    color: var(--lm-scheduler-muted);
    font-size: var(--lm-text-xs-size, 0.75rem);
    line-height: var(--lm-text-xs-line, 1rem);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .time-grid {
    display: grid;
    grid-template-columns: repeat(
      var(--lm-scheduler-day-count, 7),
      minmax(var(--lm-scheduler-day-min-width), 1fr)
    );
    min-inline-size: 0;
  }

  .day-column {
    min-inline-size: 0;
    border-inline-start: 1px solid var(--lm-scheduler-border);
  }

  .day-column:first-child {
    border-inline-start: 0;
  }

  .day-lanes {
    display: grid;
    grid-template-columns: repeat(var(--lm-scheduler-lane-count, 1), minmax(0, 1fr));
    min-inline-size: 0;
  }

  .day-lanes .lane {
    inline-size: 100%;
    min-inline-size: 0;
  }

  .day-body {
    position: relative;
    block-size: calc(var(--lm-scheduler-slot-height) * var(--lm-scheduler-slot-count, 48));
    background-image: repeating-linear-gradient(
      to bottom,
      transparent 0,
      transparent calc(var(--lm-scheduler-slot-height) - 1px),
      var(--lm-scheduler-border) calc(var(--lm-scheduler-slot-height) - 1px),
      var(--lm-scheduler-border) var(--lm-scheduler-slot-height)
    );
  }

  .selection-preview {
    position: absolute;
    z-index: 0;
    inset-inline: 0;
    border: 1px solid var(--lm-color-accent, #4666e0);
    border-radius: var(--lm-radius-sm, 0.375rem);
    background: var(--lm-scheduler-selection-bg, var(--lm-color-accent-soft, #e7ecff));
    opacity: 0.7;
    pointer-events: none;
  }

  .selection-preview.selection-active {
    z-index: 3;
    border-style: dashed;
    box-shadow: inset 0 0 0 1px var(--lm-color-accent, #4666e0);
    opacity: 0.9;
  }

  lm-scheduler-event[data-previewing],
  lm-scheduler-slot[data-previewing] {
    opacity: 0.55;
  }

  :host([interactive]) lm-scheduler-event.event-block {
    cursor: grab;
    touch-action: none;
  }

  :host([interactive]) lm-scheduler-slot.slot-block {
    cursor: pointer;
    touch-action: none;
  }

  :host([interactive]) .day-body {
    cursor: cell;
    touch-action: none;
  }

  :host([data-interacting]) {
    user-select: none;
  }

  :host([data-interacting]) lm-scheduler-event.event-block {
    cursor: grabbing;
  }

  lm-scheduler-event:focus-visible,
  lm-scheduler-slot:focus-visible,
  .day-body:focus-visible {
    outline: 2px solid var(--lm-color-focus, #4666e0);
    outline-offset: -2px;
  }

  :host([interactive]) .agenda-row[data-selected] {
    background: var(--lm-scheduler-selection-bg, var(--lm-color-accent-soft, #e7ecff));
  }

  lm-scheduler-event.event {
    min-inline-size: 0;
    overflow: hidden;
  }

  lm-scheduler-event.event-block {
    position: absolute;
    z-index: 1;
  }

  lm-scheduler-event.event-chip {
    display: block;
    min-inline-size: 0;
  }

  lm-scheduler-slot.slot-block {
    position: absolute;
    z-index: 0;
    overflow: hidden;
  }

  .now {
    position: absolute;
    z-index: 2;
    inset-inline: 0;
    block-size: 2px;
    background: var(--lm-scheduler-now-color);
    pointer-events: none;
  }

  .now::before {
    content: '';
    position: absolute;
    inset-block-start: -3px;
    inset-inline-start: -3px;
    inline-size: 8px;
    block-size: 8px;
    border-radius: 50%;
    background: var(--lm-scheduler-now-color);
  }

  .month-wrap {
    max-block-size: var(--lm-scheduler-viewport-max-block);
    overflow: auto;
  }

  .month-weekdays,
  .month {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    min-inline-size: 42rem;
  }

  .month-weekdays {
    border-block-end: 1px solid var(--lm-scheduler-border);
    background: var(--lm-scheduler-bg);
  }

  .month-weekday {
    padding: var(--lm-space-1, 0.25rem);
    color: var(--lm-scheduler-muted);
    font-size: var(--lm-text-xs-size, 0.75rem);
    text-align: center;
    text-transform: capitalize;
  }

  .month-day {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-inline-size: 0;
    min-block-size: 5rem;
    padding: var(--lm-space-1, 0.25rem);
    border-block-end: 1px solid var(--lm-scheduler-border);
    border-inline-start: 1px solid var(--lm-scheduler-border);
  }

  .month-day:nth-child(7n + 1) {
    border-inline-start: 0;
  }

  .month-day.outside {
    background: var(--lm-scheduler-hover);
    color: var(--lm-scheduler-muted);
  }

  .month-day[aria-current='date'] {
    box-shadow: inset 0 0 0 2px var(--lm-color-accent, #4666e0);
  }

  .month-day-number {
    font-variant-numeric: tabular-nums;
    font-weight: var(--lm-weight-medium, 500);
  }

  .month-events {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-inline-size: 0;
  }

  .month-all-day-rows {
    display: grid;
    grid-template-rows: repeat(
      var(--lm-scheduler-all-day-rows, 1),
      var(--lm-scheduler-all-day-row-height, 1.75rem)
    );
    gap: 2px;
    min-inline-size: 0;
  }

  .month-all-day-rows lm-scheduler-event {
    grid-column: 1;
    min-block-size: 0;
    overflow: hidden;
  }

  .agenda-viewport {
    max-block-size: var(--lm-scheduler-viewport-max-block);
    overflow: auto;
  }

  .agenda-wrap {
    min-inline-size: 0;
  }

  .agenda {
    inline-size: 100%;
    border-collapse: collapse;
    font: inherit;
  }

  .agenda th,
  .agenda td {
    padding: var(--lm-space-2, 0.5rem);
    border-block-end: 1px solid var(--lm-scheduler-border);
    text-align: start;
    vertical-align: top;
  }

  .agenda thead th {
    position: sticky;
    inset-block-start: 0;
    background: var(--lm-scheduler-bg);
    color: var(--lm-scheduler-muted);
    font-weight: var(--lm-weight-semibold, 600);
    white-space: nowrap;
  }

  .agenda tbody th {
    font-weight: var(--lm-weight-semibold, 600);
  }

  .agenda-row:focus-visible {
    outline: 2px solid var(--lm-color-focus, #4666e0);
    outline-offset: -2px;
  }

  .agenda-empty {
    padding: var(--lm-space-6, 1.5rem);
    color: var(--lm-scheduler-muted);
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

  @container (max-width: 36rem) {
    .header {
      align-items: flex-start;
    }

    .title {
      flex-basis: 100%;
      order: -1;
    }

    .view-switcher {
      flex: 1 1 100%;
      flex-wrap: wrap;
    }

    .view-button {
      flex: 1 1 auto;
    }

    .month-weekdays,
    .month {
      min-inline-size: 28rem;
    }
  }

  :host([data-viewport='mobile']) .header {
    align-items: flex-start;
  }

  :host([data-viewport='mobile']) .title {
    flex-basis: 100%;
    order: -1;
  }

  :host([data-viewport='mobile']) .view-switcher {
    flex: 1 1 100%;
    flex-wrap: wrap;
  }

  :host([data-viewport='mobile']) .view-button {
    flex: 1 1 auto;
  }

  @media (prefers-reduced-motion: no-preference) {
    .nav-button:hover,
    .today-button:hover,
    .view-button:hover {
      transition:
        background-color var(--lm-duration-fast, 120ms) var(--lm-easing, cubic-bezier(0.2, 0, 0, 1)),
        border-color var(--lm-duration-fast, 120ms) var(--lm-easing, cubic-bezier(0.2, 0, 0, 1));
    }
  }

  @media (forced-colors: active) {
    .viewport,
    .nav-button,
    .today-button,
    .view-button,
    .month-day,
    .day-column,
    .day-header,
    .all-day,
    .all-day-cell,
    .time-axis,
    .agenda th,
    .agenda td {
      border-color: CanvasText;
    }

    .day-header[aria-current='date'] .day-number {
      color: Highlight;
    }

    .selection-preview {
      border-color: Highlight;
      background: transparent;
      forced-color-adjust: none;
    }

    .view-button[aria-pressed='true'],
    .month-day[aria-current='date'] {
      outline: 2px solid Highlight;
      outline-offset: -2px;
    }

    lm-scheduler-event:focus-visible,
    lm-scheduler-slot:focus-visible,
    .day-body:focus-visible,
    .selection-preview {
      outline: 2px solid Highlight;
      outline-offset: -2px;
    }

    .now,
    .now::before {
      background: Highlight;
    }

    .nav-button:focus-visible,
    .today-button:focus-visible,
    .view-button:focus-visible,
    .agenda-row:focus-visible {
      outline-color: Highlight;
    }
  }
`;
