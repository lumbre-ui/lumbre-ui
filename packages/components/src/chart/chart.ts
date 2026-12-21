import { html, nothing, svg, type PropertyValues } from 'lit';
import { defineElement, LumbreElement } from '@lumbre-ui/core';
import { enableLocaleUpdates, getLocale, msg } from '@lumbre-ui/core/i18n';
import {
  isEmptySpec,
  isCategorical,
  ohlcEntries,
  positionCount,
  seriesId,
  seriesPoints,
  valueDomain,
  type ChartGeo,
  type ChartOhlcEntry,
  type ChartOrientation,
  type ChartSeries,
  type ChartSpec,
  type ChartStack,
} from './chart-model.js';
import { getChartScaleFactory, niceDomain, subscribeChartScales } from './chart-scale.js';
import {
  resolveChartRenderer,
  subscribeChartRenderers,
  type ChartGeometry,
  type ChartHit,
  type ChartLabel,
  type ChartLegendItem,
  type ChartMark,
  type ChartRenderer,
  type ChartRenderContext,
  type ChartTableCell,
  type ChartTableModel,
} from './chart-renderer.js';
import { chartStyles } from './chart.styles.js';
import { interpolateMarks } from './chart-animation.js';

/** Nominal drawing frame; the SVG scales it without touching the layout math. */
const FRAME_WIDTH = 720;
const FRAME_HEIGHT = 360;
const XY_PADDING = { top: 16, right: 20, bottom: 44, left: 56 };
const POLAR_PADDING = { top: 12, right: 12, bottom: 12, left: 12 };
const PALETTE_SIZE = 6;
const TAU = Math.PI * 2;

type ChartAxes = NonNullable<ChartRenderer['axes']>;

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function percent(value: number, total: number): number {
  return round((value / total) * 100);
}

function descriptionParagraph(text: string): unknown {
  return html`<p id="chart-description" part="description" class="description">${text}</p>`;
}

function arcPath(mark: Extract<ChartMark, { kind: 'arc' }>): string {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle } = mark;
  const point = (radius: number, angle: number): string =>
    `${round(cx + radius * Math.cos(angle))} ${round(cy + radius * Math.sin(angle))}`;
  const sweep = endAngle - startAngle;
  if (sweep >= TAU - 0.0001) {
    const middle = startAngle + Math.PI;
    const outerRing = `M${point(outerRadius, startAngle)} A${outerRadius} ${outerRadius} 0 1 1 ${point(outerRadius, middle)} A${outerRadius} ${outerRadius} 0 1 1 ${point(outerRadius, startAngle)} Z`;
    if (innerRadius <= 0) return `M${round(cx)} ${round(cy)} ${outerRing}`;
    const innerRing = `M${point(innerRadius, startAngle)} A${innerRadius} ${innerRadius} 0 1 0 ${point(innerRadius, middle)} A${innerRadius} ${innerRadius} 0 1 0 ${point(innerRadius, startAngle)} Z`;
    return `${outerRing} ${innerRing}`;
  }
  const large = sweep > Math.PI ? 1 : 0;
  if (innerRadius <= 0) {
    return `M${round(cx)} ${round(cy)} L${point(outerRadius, startAngle)} A${outerRadius} ${outerRadius} 0 ${large} 1 ${point(outerRadius, endAngle)} Z`;
  }
  return `M${point(outerRadius, startAngle)} A${outerRadius} ${outerRadius} 0 ${large} 1 ${point(outerRadius, endAngle)} L${point(innerRadius, endAngle)} A${innerRadius} ${innerRadius} 0 ${large} 0 ${point(innerRadius, startAngle)} Z`;
}

/**
 * A chart that renders its marks through registered renderers.
 *
 * The element owns the frame, the axes, the legend and the accessible data
 * table. Chart types are opt-in: import a renderer module and register it with
 * `registerChartRenderer`. Without a registered renderer the chart still
 * exposes its data table and an explanation instead of an empty surface.
 *
 * @summary Accessible chart with pluggable renderers.
 *
 * @customElement lm-chart
 *
 * @part base - The figure.
 * @part plot - The drawing surface.
 * @part axis - One axis tick label.
 * @part axis-title - An axis title.
 * @part legend - The legend list.
 * @part legend-item - One legend entry.
 * @part mark - One data mark.
 * @part label - One in-plot data label.
 * @part tooltip - Pointer tooltip fed by the renderer hit test.
 * @part description - Visually hidden accessible description.
 * @part table - The visually hidden data table.
 * @part message - Empty, loading, error or unsupported message.
 */
export class LmChart extends LumbreElement {
  static styles = chartStyles;

  static properties = {
    type: { type: String },
    series: { attribute: false },
    categories: { attribute: false },
    geo: { attribute: false },
    ohlc: { attribute: false },
    orientation: { type: String },
    label: { type: String },
    description: { type: String },
    xLabel: { attribute: 'x-label', type: String },
    yLabel: { attribute: 'y-label', type: String },
    xMin: { attribute: 'x-min', type: Number },
    xMax: { attribute: 'x-max', type: Number },
    yMin: { attribute: 'y-min', type: Number },
    yMax: { attribute: 'y-max', type: Number },
    stack: { type: String },
    legend: { type: Boolean, reflect: true },
    grid: { type: Boolean, reflect: true },
    loading: { type: Boolean, reflect: true },
    error: { type: Boolean, reflect: true },
    emptyText: { attribute: 'empty-text', type: String },
    formatValue: { attribute: false },
    formatX: { attribute: false },
    formatVolume: { attribute: false },
    renderers: { attribute: false },
  };

  /** Renderer id, for example `line`, `bar`, `area`, `pie` or `donut`. */
  declare type: string;
  /** Series to plot. */
  declare series: readonly ChartSeries[];
  /** Labels of the categorical x axis. */
  declare categories: readonly string[];
  /** Geographic features and projection; used by the `choropleth` renderer. */
  declare geo?: ChartGeo;
  /** OHLC intervals; used by opt-in financial renderers. */
  declare ohlc?: readonly ChartOhlcEntry[];
  /** Bar orientation: `vertical` (default) or `horizontal` for categorical bars. */
  declare orientation: ChartOrientation;
  /** Accessible name of the chart. */
  declare label: string;
  /** Accessible description; overrides the default `ChartRenderer.description`. */
  declare description: string;
  /** Title of the x axis. */
  declare xLabel: string;
  /** Title of the y axis. */
  declare yLabel: string;
  /** Lower bound of the x domain. */
  declare xMin?: number;
  /** Upper bound of the x domain. */
  declare xMax?: number;
  /** Lower bound of the y domain. */
  declare yMin?: number;
  /** Upper bound of the y domain. */
  declare yMax?: number;
  /** Stacks series on the value axis: `none`, `stacked` or `percent`. */
  declare stack: ChartStack;
  /** Shows the legend. */
  declare legend: boolean;
  /** Shows horizontal grid lines. */
  declare grid: boolean;
  /** Shows a loading state over the plot. */
  declare loading: boolean;
  /** Shows an error message instead of interactive data. */
  declare error: boolean;
  /** Overrides the empty message. */
  declare emptyText: string;
  /** Formats axis ticks, legend values and table cells. */
  declare formatValue?: (value: number) => string;
  /** Formats numeric x values, for example dates, without changing value formatting. */
  declare formatX?: (value: number) => string;
  /** Formats volume values; defaults to a locale number formatter. */
  declare formatVolume?: (value: number) => string;
  /** Instance renderers; they take precedence over the global registry. */
  declare renderers: readonly ChartRenderer[];

  private formatters = new Map<string, Intl.NumberFormat>();
  private disposers: Array<() => void> = [];
  private tooltipPinned = false;
  private targetGeometry?: ChartGeometry;
  private lastGeometry?: ChartGeometry;
  private animationFrame?: number;

  constructor() {
    super();
    this.type = '';
    this.series = [];
    this.categories = [];
    this.label = '';
    this.description = '';
    this.xLabel = '';
    this.yLabel = '';
    this.stack = 'none';
    this.orientation = 'vertical';
    this.legend = true;
    this.grid = true;
    this.loading = false;
    this.error = false;
    this.emptyText = '';
    this.renderers = [];
    enableLocaleUpdates(this);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    const document = this.ownerDocument;
    document.addEventListener('pointerdown', this.handleDocumentPointerDown, true);
    this.disposers.push(
      subscribeChartRenderers(() => this.requestUpdate()),
      subscribeChartScales(() => this.requestUpdate()),
      () => document.removeEventListener('pointerdown', this.handleDocumentPointerDown, true),
    );
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.cancelAnimation();
    for (const dispose of this.disposers) dispose();
    this.disposers = [];
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('yMin') || changed.has('yMax')) {
      // Keep the domains coherent when only one bound is provided.
      if (typeof this.yMin === 'number' && typeof this.yMax === 'number' && this.yMin > this.yMax) {
        [this.yMin, this.yMax] = [this.yMax, this.yMin];
      }
    }
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    const target = this.targetGeometry;
    if (!target) return;
    const previous = this.lastGeometry;
    this.lastGeometry = target;
    if (
      !previous ||
      !this.isConnected ||
      !(changed.has('series') || changed.has('geo') || changed.has('ohlc'))
    ) {
      this.cancelAnimation();
      return;
    }
    this.animateMarks(previous.marks, target.marks);
  }

  private cancelAnimation(): void {
    const view = this.ownerDocument?.defaultView;
    if (this.animationFrame != null && view) view.cancelAnimationFrame(this.animationFrame);
    this.animationFrame = undefined;
  }

  private animationDuration(): number {
    const view = this.ownerDocument?.defaultView;
    if (view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 0;
    const raw = view?.getComputedStyle(this).getPropertyValue('--lm-chart-animation-ms').trim();
    const parsed = raw ? Number.parseFloat(raw) : Number.NaN;
    return Number.isFinite(parsed) ? Math.max(0, parsed) : 320;
  }

  private paintMark(element: Element, mark: ChartMark): void {
    if (mark.kind === 'path') {
      element.setAttribute('d', mark.d);
      if (mark.opacity == null) element.removeAttribute('opacity');
      else element.setAttribute('opacity', String(round(mark.opacity)));
      if (mark.closed) {
        if (mark.fill) element.setAttribute('fill', mark.fill);
      } else {
        element.setAttribute('fill', 'none');
      }
      if (mark.stroke !== undefined) element.setAttribute('stroke', mark.stroke);
      else if (mark.closed) element.removeAttribute('stroke');
      if (mark.dash !== undefined) {
        if (mark.dash) element.setAttribute('stroke-dasharray', mark.dash);
        else element.removeAttribute('stroke-dasharray');
      }
      return;
    }
    if (mark.kind === 'rect') {
      element.setAttribute('x', String(round(mark.x)));
      element.setAttribute('y', String(round(mark.y)));
      element.setAttribute('width', String(round(mark.width)));
      element.setAttribute('height', String(round(mark.height)));
      if (mark.radius == null) {
        element.removeAttribute('rx');
        element.removeAttribute('ry');
      } else {
        const radius = String(round(mark.radius));
        element.setAttribute('rx', radius);
        element.setAttribute('ry', radius);
      }
      if (mark.opacity == null) element.removeAttribute('opacity');
      else element.setAttribute('opacity', String(round(mark.opacity)));
      if (mark.fill) element.setAttribute('fill', mark.fill);
      return;
    }
    if (mark.kind === 'circle') {
      element.setAttribute('cx', String(round(mark.cx)));
      element.setAttribute('cy', String(round(mark.cy)));
      element.setAttribute('r', String(round(mark.r)));
      return;
    }
    element.setAttribute('d', arcPath(mark));
  }

  /** Fades target marks in when their structure cannot be morphed. */
  private fadeMarks(
    elements: readonly Element[],
    target: readonly ChartMark[],
    duration: number,
  ): void {
    const view = this.ownerDocument?.defaultView;
    if (!view?.requestAnimationFrame || elements.length !== target.length) return;
    const opacities = target.map((mark) =>
      mark.kind === 'path' || mark.kind === 'rect' ? (mark.opacity ?? 1) : 1,
    );
    elements.forEach((element) => element.setAttribute('opacity', '0'));
    let start: number | undefined;
    const step = (time: number): void => {
      if (start === undefined) start = time;
      const progress = Math.min(1, (time - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      elements.forEach((element, index) => {
        const opacity = (opacities[index] ?? 1) * eased;
        element.setAttribute('opacity', String(round(opacity)));
      });
      if (progress < 1) {
        this.animationFrame = view.requestAnimationFrame(step);
      } else {
        elements.forEach((element, index) => {
          const targetOpacity = opacities[index] ?? 1;
          if (targetOpacity === 1) element.removeAttribute('opacity');
          else element.setAttribute('opacity', String(round(targetOpacity)));
        });
        this.animationFrame = undefined;
      }
    };
    this.animationFrame = view.requestAnimationFrame(step);
  }

  private animateMarks(from: readonly ChartMark[], to: readonly ChartMark[]): void {
    const duration = this.animationDuration();
    const view = this.ownerDocument?.defaultView;
    if (duration <= 0 || !view?.requestAnimationFrame) return;
    const elements = [...this.renderRoot.querySelectorAll('[part~="mark"]')];
    if (elements.length !== to.length) return;
    const initial = interpolateMarks(from, to, 0);
    this.cancelAnimation();
    if (!initial) {
      this.fadeMarks(elements, to, duration);
      return;
    }
    initial.forEach((mark, index) => {
      const element = elements[index];
      if (element) this.paintMark(element, mark);
    });
    let start: number | undefined;
    const step = (time: number): void => {
      if (start === undefined) start = time;
      const progress = Math.min(1, (time - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      const marks = interpolateMarks(from, to, eased);
      if (!marks) {
        this.animationFrame = undefined;
        return;
      }
      marks.forEach((mark, index) => {
        const element = elements[index];
        if (element) this.paintMark(element, mark);
      });
      if (progress < 1) this.animationFrame = view.requestAnimationFrame(step);
      else this.animationFrame = undefined;
    };
    this.animationFrame = view.requestAnimationFrame(step);
  }

  private get spec(): ChartSpec {
    return {
      type: this.type,
      series: this.series,
      categories: this.categories,
      geo: this.geo,
      ohlc: this.ohlc,
      xMin: this.xMin,
      xMax: this.xMax,
      yMin: this.yMin,
      yMax: this.yMax,
      stack: this.stack,
      orientation: this.orientation,
    };
  }

  private formatter(key: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
    const locale = getLocale();
    const fullKey = `${locale}:${key}`;
    let formatter = this.formatters.get(fullKey);
    if (!formatter) {
      formatter = new Intl.NumberFormat(locale, options);
      this.formatters.set(fullKey, formatter);
    }
    return formatter;
  }

  private formatNumber(value: number): string {
    if (this.formatValue) return this.formatValue(value);
    return this.formatter('n', { maximumFractionDigits: 2 }).format(value);
  }

  private formatXNumber(value: number): string {
    if (this.formatX) return this.formatX(value);
    return this.format(value);
  }

  private formatPercent(fraction: number): string {
    return this.formatter('p', {
      style: 'percent',
      maximumFractionDigits: 0,
    }).format(fraction);
  }

  private seriesValue(
    seriesIndex: number,
    categoryIndex: number,
    spec: ChartSpec = this.spec,
  ): number | undefined {
    const series = spec.series[seriesIndex];
    if (!series) return undefined;
    return seriesPoints(series, spec).find((point) => point.x === categoryIndex)?.y;
  }

  /** Axis and legend values, which read as percentages when stacking percent. */
  private format(value: number): string {
    if (this.formatValue) return this.formatValue(value);
    if (this.stack !== 'percent') return this.formatNumber(value);
    return this.formatPercent(value / 100);
  }

  private colors(count: number): string[] {
    return Array.from({ length: count }, (_, index) => {
      const series = this.series[index];
      return series?.color ?? `var(--lm-color-chart-${(index % PALETTE_SIZE) + 1})`;
    });
  }

  private frame(renderer?: ChartRenderer) {
    const axes = renderer?.axes ?? 'none';
    const padding = renderer?.padding ?? (axes === 'polar' ? POLAR_PADDING : XY_PADDING);
    return {
      width: FRAME_WIDTH,
      height: FRAME_HEIGHT,
      plot: {
        x: padding.left,
        y: padding.top,
        width: FRAME_WIDTH - padding.left - padding.right,
        height: FRAME_HEIGHT - padding.top - padding.bottom,
      },
    };
  }

  private scales(
    axes: ChartAxes,
    plot: { x: number; y: number; width: number; height: number },
    renderer?: ChartRenderer,
  ) {
    if (axes === 'polar' || axes === 'none') return {};
    const spec = this.spec;
    const categorical = isCategorical(spec);
    const band = getChartScaleFactory('band');
    if (!band) return {};

    if (axes === 'matrix') {
      const x = band({ count: spec.categories?.length ?? 0, range: [plot.x, plot.x + plot.width] });
      const y = band({
        count: Math.max(1, spec.series.length),
        range: [plot.y, plot.y + plot.height],
      });
      return { x, y };
    }

    const linear = getChartScaleFactory('linear');
    if (!linear) return {};

    const override = renderer?.valueDomain?.(spec);
    const extent = override ?? valueDomain(spec);
    const includeZero = override ? override.includeZero === true : true;
    const rawMin = this.yMin ?? (includeZero ? Math.min(0, extent.min) : extent.min);
    const rawMax = this.yMax ?? (includeZero ? Math.max(0, extent.max) : extent.max);
    const [domainMin, domainMax] = niceDomain(rawMin, rawMax);
    if (spec.orientation === 'horizontal' && categorical) {
      const x = linear({
        domain: [domainMin, domainMax],
        range: [plot.x, plot.x + plot.width],
      });
      const y = band({
        count: spec.categories?.length ?? 0,
        range: [plot.y, plot.y + plot.height],
      });
      return { x, y };
    }
    const y = linear({
      domain: [domainMin, domainMax],
      range: [plot.y + plot.height, plot.y],
    });

    if (categorical) {
      const x = band({ count: spec.categories?.length ?? 0, range: [plot.x, plot.x + plot.width] });
      return { x, y };
    }

    const xs: number[] = [];
    for (const series of spec.series)
      for (const point of seriesPoints(series, spec)) xs.push(point.x);
    for (const point of ohlcEntries(spec)) xs.push(point.x);
    const xOverride = renderer?.xDomain?.(spec);
    const xStart = this.xMin ?? (xOverride ? xOverride.min : Math.min(0, ...xs));
    const xEnd = this.xMax ?? (xOverride ? xOverride.max : Math.max(1, ...xs));
    const [xMin, xMax] = niceDomain(xStart, xEnd, Math.max(2, positionCount(spec)));
    const x = linear({ domain: [xMin, xMax], range: [plot.x, plot.x + plot.width] });
    return { x, y };
  }

  private context(renderer?: ChartRenderer): ChartRenderContext {
    const axes = renderer?.axes ?? 'none';
    const frame = this.frame(renderer);
    return {
      spec: this.spec,
      frame,
      scales: this.scales(axes, frame.plot, renderer),
      colors: this.colors(Math.max(this.series.length, this.spec.categories?.length ?? 0, 1)),
      formatValue: (value) => this.format(value),
      formatX: (value) => this.formatXNumber(value),
      formatVolume: (value) =>
        this.formatVolume
          ? this.formatVolume(value)
          : this.formatter('v', { maximumFractionDigits: 2 }).format(value),
      formatPercent: (value) =>
        this.formatter('d', {
          style: 'percent',
          maximumFractionDigits: 2,
        }).format(value / 100),
    };
  }

  private legendItems(context: ChartRenderContext): readonly ChartLegendItem[] {
    const renderer = resolveChartRenderer(this.type, this.spec, this.renderers);
    if (renderer?.legend) return renderer.legend(context);
    return this.series.map((series, index) => ({
      id: seriesId(series, index),
      label: series.label,
      color: context.colors[index],
      pattern: series.pattern,
    }));
  }

  private patternId(index: number): string {
    return `lm-chart-pattern-${index}`;
  }

  private fill(series: ChartSeries | undefined, index: number): string {
    const pattern = series?.pattern ?? 'solid';
    if (pattern === 'solid') {
      return this.series[index]?.color ?? `var(--lm-color-chart-${(index % PALETTE_SIZE) + 1})`;
    }
    return `url(#${this.patternId(index)})`;
  }

  private strokeSeries(series: ChartSeries | undefined, index: number): string {
    return (
      series?.color ??
      this.series[index]?.color ??
      `var(--lm-color-chart-${(index % PALETTE_SIZE) + 1})`
    );
  }

  private renderPatterns(): unknown {
    const patterns = this.series
      .map((series, index) => ({ series, index, pattern: series.pattern ?? 'solid' }))
      .filter((entry) => entry.pattern !== 'solid');
    if (patterns.length === 0) return nothing;
    return svg`<defs>
      ${patterns.map(({ index, pattern }) => {
        const color =
          this.series[index]?.color ?? `var(--lm-color-chart-${(index % PALETTE_SIZE) + 1})`;
        return svg`<pattern
          id=${this.patternId(index)}
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          style=${`color: ${color}`}
        >
          ${
            pattern === 'dots'
              ? svg`<circle cx="2" cy="2" r="1.4" fill="currentColor" />`
              : svg`<path d="M0 8 L8 0" stroke="currentColor" stroke-width="1.5" />`
          }
        </pattern>`;
      })}
    </defs>`;
  }

  private renderMark(mark: ChartMark): unknown {
    const series = this.series[mark.series] ?? this.series[0];
    if (mark.kind === 'arc') {
      return svg`<path part="mark" class="mark" d=${arcPath(mark)} fill=${mark.fill ?? this.fill(series, mark.series)}></path>`;
    }
    if (mark.kind === 'rect') {
      const radius = mark.radius == null ? nothing : round(mark.radius);
      return svg`<rect part="mark" class="mark" x=${mark.x} y=${mark.y} width=${mark.width} height=${mark.height} rx=${radius} ry=${radius} fill=${mark.fill ?? this.fill(series, mark.series)} opacity=${mark.opacity ?? nothing}></rect>`;
    }
    if (mark.kind === 'circle') {
      return svg`<circle part="mark" class="mark" cx=${mark.cx} cy=${mark.cy} r=${mark.r} fill=${this.fill(series, mark.series)}></circle>`;
    }
    const pattern = series?.pattern ?? 'solid';
    if (mark.closed) {
      return svg`<path part="mark" class="mark" d=${mark.d} fill=${mark.fill ?? this.fill(series, mark.series)} fill-rule="evenodd" opacity=${mark.opacity ?? nothing}></path>`;
    }
    const patternDash = pattern === 'dots' ? '1 5' : pattern === 'lines' ? '6 4' : undefined;
    const dash = mark.dash !== undefined ? mark.dash : patternDash;
    return svg`<path
      part="mark"
      class="mark"
      d=${mark.d}
      fill="none"
      stroke=${mark.stroke ?? this.strokeSeries(series, mark.series)}
      stroke-dasharray=${dash || nothing}
      stroke-linecap=${pattern === 'dots' ? 'round' : nothing}
    ></path>`;
  }

  private renderAxes(context: ChartRenderContext): unknown {
    const { x, y } = context.scales;
    if (!x || !y) return nothing;
    const horizontal = context.spec.orientation === 'horizontal' && y.bandwidth !== undefined;
    // Matrix charts use categorical rows, so numeric grid lines do not apply.
    if (!this.grid || (y.bandwidth !== undefined && !horizontal)) return nothing;
    const { plot } = context.frame;
    const lines = horizontal
      ? x.ticks(5).map((tick) => {
          const pos = round(x.map(tick));
          return svg`<line class="grid-line" x1=${pos} y1=${round(plot.y)} x2=${pos} y2=${round(plot.y + plot.height)}></line>`;
        })
      : y.ticks(5).map((tick) => {
          const pos = round(y.map(tick));
          return svg`<line class="grid-line" x1=${FRAME_WIDTH - XY_PADDING.right} y1=${pos} x2=${XY_PADDING.left} y2=${pos}></line>`;
        });
    return svg`<g class="grid" aria-hidden="true">${lines}</g>`;
  }

  private renderAxisLabels(context: ChartRenderContext): unknown {
    const { x, y } = context.scales;
    if (!x || !y) return nothing;
    const categories = context.spec.categories ?? [];
    const categorical = isCategorical(context.spec);
    const horizontal = categorical && context.spec.orientation === 'horizontal';
    const matrix = y.bandwidth !== undefined && !horizontal;
    const yLabels = matrix
      ? context.spec.series.map(
          (entry, index) => [entry.label, y.map(index) + (y.bandwidth ?? 0) / 2] as const,
        )
      : horizontal
        ? categories.map((label, index) => [label, y.map(index) + (y.bandwidth ?? 0) / 2] as const)
        : y.ticks(5).map((tick) => [this.format(tick), y.map(tick)] as const);
    const xLabels =
      categorical && !horizontal
        ? categories.map(
            (label, index) => [label, (x.map(index) ?? 0) + (x.bandwidth ?? 0) / 2] as const,
          )
        : x
            .ticks(6)
            .map(
              (tick) =>
                [horizontal ? this.format(tick) : this.formatXNumber(tick), x.map(tick)] as const,
            );
    return html`
      ${yLabels.map(
        ([label, position]) =>
          html`<span
            part="axis"
            class="tick tick-y"
            style=${`top: ${(position / FRAME_HEIGHT) * 100}%`}
            >${label}</span
          >`,
      )}
      ${xLabels.map(
        ([label, position]) =>
          html`<span
            part="axis"
            class="tick tick-x"
            style=${`left: ${(position / FRAME_WIDTH) * 100}%`}
            >${label}</span
          >`,
      )}
      ${this.xLabel ? html`<span part="axis-title" class="axis-title axis-title-x">${this.xLabel}</span>` : nothing}
    `;
  }

  private renderLegend(context: ChartRenderContext): unknown {
    if (!this.legend) return nothing;
    const items = this.legendItems(context);
    if (items.length === 0) return nothing;
    return html`<ul
      part="legend"
      class="legend"
      aria-label=${msg('Legend', { id: 'chart.legend' })}
    >
      ${items.map(
        (item, index) =>
          html`<li part="legend-item" class="legend-item">
            <span
              class="legend-swatch"
              style=${`--lm-chart-swatch-color: ${item.color ?? `var(--lm-color-chart-${(index % PALETTE_SIZE) + 1})`}${item.opacity == null ? '' : `; opacity: ${item.opacity}`}`}
              data-pattern=${item.pattern ?? 'solid'}
              aria-hidden="true"
            ></span>
            <span class="legend-label">${item.label}</span>
          </li>`,
      )}
    </ul>`;
  }

  private labelText(context: ChartRenderContext, label: ChartLabel): string {
    const { spec } = context;
    if (label.kind === 'category') return spec.categories?.[label.category ?? -1] ?? '';
    if (label.kind === 'share') {
      return label.share == null ? '' : this.formatPercent(label.share);
    }
    if (label.value != null) return this.formatNumber(label.value);
    if (label.series == null || label.category == null) return '';
    const value = this.seriesValue(label.series, label.category, spec);
    return value == null ? '' : this.formatNumber(value);
  }

  private renderLabels(context: ChartRenderContext, geometry: ChartGeometry): unknown {
    const labels = geometry.labels;
    if (!labels || labels.length === 0) return nothing;
    return labels.map((label) => {
      const text = this.labelText(context, label);
      if (!text) return nothing;
      const { box } = label;
      const style = `left:${percent(box.x, FRAME_WIDTH)}%;top:${percent(
        box.y,
        FRAME_HEIGHT,
      )}%;width:${percent(box.width, FRAME_WIDTH)}%;height:${percent(
        box.height,
        FRAME_HEIGHT,
      )}%;justify-content:${
        label.align === 'center' ? 'center' : label.align === 'end' ? 'flex-end' : 'flex-start'
      };align-items:${
        label.baseline === 'middle'
          ? 'center'
          : label.baseline === 'bottom'
            ? 'flex-end'
            : 'flex-start'
      }`;
      return html`<span part="label" class="label" style=${style}>
        <span class="label-text">${text}</span>
      </span>`;
    });
  }

  private tableCellText(context: ChartRenderContext, cell: ChartTableCell): string {
    if (cell.kind === 'value') {
      const value = this.seriesValue(cell.series, cell.index, context.spec);
      return value == null ? '' : this.formatNumber(value);
    }
    if (cell.kind === 'share') return this.formatPercent(cell.share);
    if (cell.kind === 'total') return this.formatNumber(cell.value);
    if (cell.kind === 'text') return cell.text;
    return '';
  }

  private renderStructuredTable(context: ChartRenderContext, table: ChartTableModel): unknown {
    const caption = this.label || msg('Chart data', { id: 'chart.data' });
    return html`<table part="table" class="table">
      <caption>
        ${caption}
      </caption>
      <thead>
        <tr>
          <th scope="col">
            ${table.rowHeader?.label ?? msg('Category', { id: 'chart.category' })}
          </th>
          ${table.columns.map(
            (column) =>
              html`<th scope="col">
                ${
                  column.kind === 'share'
                    ? msg('Share', { id: 'chart.share' })
                    : column.kind === 'text'
                      ? (column.label ?? column.id)
                      : context.spec.series[column.series]?.label || msg('Value', { id: 'chart.x' })
                }
              </th>`,
          )}
        </tr>
      </thead>
      <tbody>
        ${table.rows.map(
          (row) =>
            html`<tr>
              <th scope="row">${row.header ?? context.spec.categories?.[row.category] ?? ''}</th>
              ${row.cells.map((cell) => html`<td>${this.tableCellText(context, cell)}</td>`)}
            </tr>`,
        )}
      </tbody>
      ${
        table.footer
          ? html`<tfoot>
              <tr>
                <th scope="row">
                  ${table.footerHeader?.label ?? msg('Total', { id: 'chart.total' })}
                </th>
                ${table.footer.map((cell) => html`<td>${this.tableCellText(context, cell)}</td>`)}
              </tr>
            </tfoot>`
          : nothing
      }
    </table>`;
  }

  private renderTable(
    context: ChartRenderContext,
    axes: ChartAxes,
    renderer?: ChartRenderer,
  ): unknown {
    const { spec } = context;
    const structured = renderer?.table?.(context);
    if (structured) return this.renderStructuredTable(context, structured);
    const categorical = isCategorical(spec);
    if (spec.series.length === 0) return nothing;
    const caption = this.label || msg('Chart data', { id: 'chart.data' });
    if (categorical || axes === 'polar') {
      const categories = spec.categories ?? [];
      const series = axes === 'polar' ? spec.series.slice(0, 1) : spec.series;
      return html`<table part="table" class="table">
        <caption>
          ${caption}
        </caption>
        <thead>
          <tr>
            <th scope="col">${msg('Category', { id: 'chart.category' })}</th>
            ${series.map((entry) => html`<th scope="col">${entry.label}</th>`)}
          </tr>
        </thead>
        <tbody>
          ${categories.map(
            (category, index) =>
              html`<tr>
                <th scope="row">${category}</th>
                ${series.map((entry) => {
                  const value = seriesPoints(entry, spec).find((point) => point.x === index)?.y;
                  const text = typeof value === 'number' ? this.formatNumber(value) : '';
                  return html`<td>${text}</td>`;
                })}
              </tr>`,
          )}
        </tbody>
      </table>`;
    }
    const xs = [
      ...new Set(spec.series.flatMap((entry) => seriesPoints(entry, spec).map((point) => point.x))),
    ].sort((a, b) => a - b);
    return html`<table part="table" class="table">
      <caption>
        ${caption}
      </caption>
      <thead>
        <tr>
          <th scope="col">${this.xLabel || msg('Value', { id: 'chart.x' })}</th>
          ${spec.series.map((entry) => html`<th scope="col">${entry.label}</th>`)}
        </tr>
      </thead>
      <tbody>
        ${xs.map((x) => {
          const points = spec.series.map((entry) =>
            seriesPoints(entry, spec).find((point) => point.x === x),
          );
          return html`<tr>
            <th scope="row">${this.formatNumber(x)}</th>
            ${points.map((point) => {
              const value = point?.y;
              return html`<td>${typeof value === 'number' ? this.formatNumber(value) : ''}</td>`;
            })}
          </tr>`;
        })}
      </tbody>
    </table>`;
  }

  private renderMessage(text: string): unknown {
    return html`<p part="message" class="message">${text}</p>`;
  }

  private tooltipText(hit: ChartHit): string {
    const spec = this.spec;
    const series = hit.series == null ? undefined : spec.series[hit.series];
    const parts: string[] = [];
    if (series?.label) parts.push(series.label);
    const category = spec.categories?.[hit.dataX ?? hit.index];
    if (category !== undefined) {
      parts.push(String(category));
    } else if (hit.dataX !== undefined) {
      parts.push(this.formatXNumber(hit.dataX));
    } else if (!hit.details?.length) {
      const point = series ? seriesPoints(series, spec)[hit.index] : undefined;
      if (point) parts.push(this.formatNumber(point.x));
    }
    if (hit.details && hit.details.length > 0) {
      if (hit.direction === 'up') parts.push('▲');
      else if (hit.direction === 'down') parts.push('▼');
      const title = parts.join(' · ');
      const details = hit.details.map((detail) => `${detail.label}: ${detail.value}`).join(' · ');
      return title ? `${title}\n${details}` : details;
    }
    const label = parts.join(' · ');
    const value = this.formatNumber(hit.value);
    const share = hit.share == null ? '' : ` (${this.formatPercent(hit.share)})`;
    return label ? `${label}: ${value}${share}` : `${value}${share}`;
  }

  private hideTooltip = (): void => {
    this.tooltipPinned = false;
    const tooltip = this.renderRoot.querySelector<HTMLElement>('[part~="tooltip"]');
    if (!tooltip) return;
    tooltip.hidden = true;
    delete tooltip.dataset.placement;
  };

  private handleDocumentPointerDown = (event: PointerEvent): void => {
    if (!this.tooltipPinned) return;
    if (event.composedPath().includes(this)) return;
    this.hideTooltip();
  };

  private showTooltip(event: PointerEvent): void {
    if (this.loading || this.error) {
      this.hideTooltip();
      return;
    }
    const spec = this.spec;
    const renderer = resolveChartRenderer(spec.type, spec, this.renderers);
    const plot = this.renderRoot.querySelector<HTMLElement>('.plot');
    const tooltip = this.renderRoot.querySelector<HTMLElement>('[part~="tooltip"]');
    if (!plot || !tooltip || !renderer?.hitTest || isEmptySpec(spec)) {
      this.hideTooltip();
      return;
    }
    const rect = plot.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      this.hideTooltip();
      return;
    }
    const frameX = ((event.clientX - rect.left) / rect.width) * FRAME_WIDTH;
    const frameY = ((event.clientY - rect.top) / rect.height) * FRAME_HEIGHT;
    const context = this.context(renderer);
    const geometry = renderer.layout(context);
    const hit = renderer.hitTest(context, geometry, frameX, frameY);
    if (!hit) {
      this.hideTooltip();
      return;
    }
    tooltip.textContent = this.tooltipText(hit);
    tooltip.hidden = false;
    const pointerX = event.clientX - rect.left;
    const pointerY = event.clientY - rect.top;
    const half = Math.max(24, tooltip.offsetWidth / 2);
    const left = Math.max(
      Math.min(half, rect.width / 2),
      Math.min(rect.width - Math.min(half, rect.width / 2), pointerX),
    );
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${pointerY}px`;
    tooltip.dataset.placement = pointerY < tooltip.offsetHeight + 12 ? 'bottom' : 'top';
  }

  private handlePointerMove = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') this.tooltipPinned = false;
    this.showTooltip(event);
  };

  private handlePointerDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') return;
    this.tooltipPinned = true;
    this.showTooltip(event);
  };

  private handlePointerLeave = (): void => {
    if (!this.tooltipPinned) this.hideTooltip();
  };

  private handlePointerCancel = (): void => {
    this.hideTooltip();
  };

  protected render() {
    const spec = this.spec;
    const renderer = resolveChartRenderer(spec.type, spec, this.renderers);
    const axes = renderer?.axes ?? 'none';
    const context = this.context(renderer);
    const isEmpty = isEmptySpec(spec);
    const geometry: ChartGeometry = renderer && !isEmpty ? renderer.layout(context) : { marks: [] };
    const description = this.description || renderer?.description?.(context) || '';
    this.targetGeometry = geometry;
    const interactive = Boolean(renderer) && !isEmpty && !this.loading && !this.error;

    return html`<figure
      part="base"
      class="base"
      aria-busy=${this.loading ? 'true' : nothing}
      aria-label=${this.label || nothing}
      aria-describedby=${description ? 'chart-description' : nothing}
    >
      ${description ? descriptionParagraph(description) : nothing}
      ${this.yLabel && interactive ? html`<span part="axis-title" class="axis-title axis-title-y">${this.yLabel}</span>` : nothing}
      <div
        part="plot"
        class="plot"
        aria-hidden="true"
        @pointerdown=${this.handlePointerDown}
        @pointermove=${this.handlePointerMove}
        @pointerleave=${this.handlePointerLeave}
        @pointercancel=${this.handlePointerCancel}
      >
        ${
          renderer
            ? svg`<svg class="surface" viewBox=${`0 0 ${FRAME_WIDTH} ${FRAME_HEIGHT}`} preserveAspectRatio="xMidYMid meet" focusable="false">
              ${this.renderPatterns()}
              ${this.renderAxes(context)}
              ${geometry.marks.map((mark) => this.renderMark(mark))}
            </svg>`
            : nothing
        }
        ${interactive ? this.renderLabels(context, geometry) : nothing}
        ${interactive ? this.renderAxisLabels(context) : nothing}
        <div part="tooltip" class="tooltip" hidden></div>
      </div>
      ${
        this.error
          ? this.renderMessage(msg('Unable to load chart data', { id: 'chart.error' }))
          : this.loading
            ? this.renderMessage(msg('Loading chart data', { id: 'chart.loading' }))
            : isEmpty
              ? this.renderMessage(this.emptyText || msg('No data', { id: 'chart.empty' }))
              : renderer
                ? nothing
                : this.renderMessage(
                    msg('Register a chart renderer to draw this chart.', {
                      id: 'chart.unsupported',
                    }),
                  )
      }
      ${!isEmpty && !this.error && this.legend ? this.renderLegend(context) : nothing}
      ${!isEmpty && !this.error ? this.renderTable(context, axes, renderer) : nothing}
    </figure>`;
  }
}

defineElement('lm-chart', LmChart);

declare global {
  interface HTMLElementTagNameMap {
    'lm-chart': LmChart;
  }
}
