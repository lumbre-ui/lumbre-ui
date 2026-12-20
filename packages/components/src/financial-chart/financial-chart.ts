import { html } from 'lit';
import { defineElement, LumbreElement } from '@lumbre-ui/core';
import type { ChartOhlcEntry } from '../chart/chart-model.js';
import {
  createFinancialChartRenderer,
  type FinancialChartType,
} from './financial-chart-renderer.js';
import '../chart/chart.js';
import { financialChartStyles } from './financial-chart.styles.js';

export type { FinancialChartType } from './financial-chart-renderer.js';

/**
 * Focused financial OHLC chart with candlestick and OHLC bar variants built in.
 *
 * It owns the financial data contract, localized OHLC table, accessible
 * description, tooltip and loading/empty/error states while composing the
 * shared `lm-chart` surface. No global renderer registration is required.
 *
 * @summary Accessible financial OHLC chart.
 *
 * @customElement lm-financial-chart
 *
 * @part base - The figure.
 * @part plot - The drawing surface.
 * @part axis - One axis tick label.
 * @part axis-title - An axis title.
 * @part legend - The legend list.
 * @part legend-item - One legend entry.
 * @part mark - One data mark.
 * @part tooltip - Pointer tooltip fed by the hit test.
 * @part description - Visually hidden accessible description.
 * @part table - The visually hidden OHLC data table.
 * @part message - Empty, loading, error or unsupported message.
 *
 * @cssprop --lm-chart-aspect-ratio - Plot aspect ratio, default `2 / 1`.
 * @cssprop --lm-chart-animation-ms - Live-update animation duration.
 * @cssprop --lm-chart-gap - Space between plot and legend.
 * @cssprop --lm-chart-fg - Foreground text color.
 * @cssprop --lm-chart-font - Font family.
 * @cssprop --lm-chart-grid - Grid line color.
 * @cssprop --lm-chart-axis - Axis label color.
 * @cssprop --lm-chart-surface - Surface separator color.
 * @cssprop --lm-chart-swatch-color - Legend swatch color override.
 * @cssprop --lm-financial-chart-close - Close line/area overlay color.
 * @cssprop --lm-financial-chart-high - HLC high overlay color.
 * @cssprop --lm-financial-chart-low - HLC low overlay color.
 * @cssprop --lm-financial-chart-volume - Volume overlay bar color.
 * @cssprop --lm-financial-chart-baseline - Baseline reference color.
 */
export class LmFinancialChart extends LumbreElement {
  static styles = financialChartStyles;

  static properties = {
    type: { type: String },
    ohlc: { attribute: false },
    label: { type: String },
    xLabel: { attribute: 'x-label', type: String },
    yLabel: { attribute: 'y-label', type: String },
    xMin: { attribute: 'x-min', type: Number },
    xMax: { attribute: 'x-max', type: Number },
    yMin: { attribute: 'y-min', type: Number },
    yMax: { attribute: 'y-max', type: Number },
    legend: { type: Boolean },
    grid: { type: Boolean },
    loading: { type: Boolean, reflect: true },
    error: { type: Boolean, reflect: true },
    emptyText: { attribute: 'empty-text', type: String },
    showVolume: { attribute: 'show-volume', type: Boolean },
    showCloseLine: { attribute: 'show-close-line', type: Boolean },
    showCloseArea: { attribute: 'show-close-area', type: Boolean },
    showHlc: { attribute: 'show-hlc', type: Boolean },
    showBaseline: { attribute: 'show-baseline', type: Boolean },
    baseline: { type: Number },
    formatValue: { attribute: false },
    formatX: { attribute: false },
    formatVolume: { attribute: false },
  };

  /** Financial mark variant: `candlestick` (default) or `ohlc`. */
  declare type: FinancialChartType;
  /** OHLC intervals to plot. */
  declare ohlc: readonly ChartOhlcEntry[];
  /** Accessible name and table caption. */
  declare label: string;
  /** Title of the interval x axis. */
  declare xLabel: string;
  /** Title of the price y axis. */
  declare yLabel: string;
  /** Lower bound of the x domain. */
  declare xMin?: number;
  /** Upper bound of the x domain. */
  declare xMax?: number;
  /** Lower bound of the price domain. */
  declare yMin?: number;
  /** Upper bound of the price domain. */
  declare yMax?: number;
  /** Shows the Up/Down legend. */
  declare legend: boolean;
  /** Shows grid lines. */
  declare grid: boolean;
  /** Shows a loading state over the plot. */
  declare loading: boolean;
  /** Shows an error message instead of data. */
  declare error: boolean;
  /** Overrides the empty message. */
  declare emptyText: string;
  /** Shows the volume bars overlay. */
  declare showVolume: boolean;
  /** Shows the close line overlay. */
  declare showCloseLine: boolean;
  /** Shows the close area overlay. */
  declare showCloseArea: boolean;
  /** Shows the high, low and close lines overlay. */
  declare showHlc: boolean;
  /** Shows the baseline comparison area and reference line overlay. */
  declare showBaseline: boolean;
  /** Reference value for the baseline overlay. Defaults to `0`. */
  declare baseline: number;
  /** Formats prices, table cells and tooltip values. */
  declare formatValue?: (value: number) => string;
  /** Formats numeric or temporal x labels and tooltip headers. */
  declare formatX?: (value: number) => string;
  /** Formats volume in table cells and tooltips. */
  declare formatVolume?: (value: number) => string;

  constructor() {
    super();
    this.type = 'candlestick';
    this.ohlc = [];
    this.label = '';
    this.xLabel = '';
    this.yLabel = '';
    this.legend = true;
    this.grid = true;
    this.loading = false;
    this.error = false;
    this.emptyText = '';
    this.showVolume = false;
    this.showCloseLine = false;
    this.showCloseArea = false;
    this.showHlc = false;
    this.showBaseline = false;
    this.baseline = 0;
  }

  private get variant(): FinancialChartType {
    return this.type === 'ohlc' ? 'ohlc' : 'candlestick';
  }

  protected render() {
    const renderer = createFinancialChartRenderer({
      type: this.variant,
      showVolume: this.showVolume,
      showCloseLine: this.showCloseLine,
      showCloseArea: this.showCloseArea,
      showHlc: this.showHlc,
      showBaseline: this.showBaseline,
      baseline:
        typeof this.baseline === 'number' && Number.isFinite(this.baseline) ? this.baseline : 0,
    });
    return html`<lm-chart
      exportparts="base, plot, axis, axis-title, legend, legend-item, mark, tooltip, description, table, message"
      .type=${this.variant}
      .ohlc=${this.ohlc}
      .label=${this.label}
      .xLabel=${this.xLabel}
      .yLabel=${this.yLabel}
      .xMin=${this.xMin}
      .xMax=${this.xMax}
      .yMin=${this.yMin}
      .yMax=${this.yMax}
      .legend=${this.legend}
      .grid=${this.grid}
      .loading=${this.loading}
      .error=${this.error}
      .emptyText=${this.emptyText}
      .formatValue=${this.formatValue}
      .formatX=${this.formatX}
      .formatVolume=${this.formatVolume}
      .renderers=${[renderer]}
    ></lm-chart>`;
  }
}

defineElement('lm-financial-chart', LmFinancialChart);

declare global {
  interface HTMLElementTagNameMap {
    'lm-financial-chart': LmFinancialChart;
  }
}
