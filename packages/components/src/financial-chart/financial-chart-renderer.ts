import { msg } from '@lumbre-ui/core/i18n';
import {
  isCategorical,
  isValidOhlcPoint,
  ohlcEntries,
  type ChartOhlcEntryPoint,
} from '../chart/chart-model.js';
import type {
  ChartGeometry,
  ChartLegendItem,
  ChartMark,
  ChartRenderContext,
  ChartRenderer,
} from '../chart/chart-renderer.js';
import { candlestickChartRenderer, ohlcChartRenderer } from '../chart/renderers/finance/index.js';
import { round } from '../chart/renderers/scale.js';

/** Financial mark variant rendered by `lm-financial-chart`. */
export type FinancialChartType = 'candlestick' | 'ohlc';

/** Toggleable overlays drawn on top of the financial mark variant. */
export interface FinancialChartOverlayOptions {
  type: FinancialChartType;
  showVolume: boolean;
  showCloseLine: boolean;
  showCloseArea: boolean;
  showHlc: boolean;
  showBaseline: boolean;
  baseline: number;
}

const CLOSE_COLOR = 'var(--lm-financial-chart-close, var(--lm-color-chart-1, #3b56c4))';
const HIGH_COLOR = 'var(--lm-financial-chart-high, var(--lm-color-chart-2, #b45309))';
const LOW_COLOR = 'var(--lm-financial-chart-low, var(--lm-color-chart-4, #7c3aed))';
const VOLUME_COLOR = 'var(--lm-financial-chart-volume, var(--lm-color-chart-5, #be123c))';
const BASELINE_COLOR =
  'var(--lm-financial-chart-baseline, var(--lm-chart-axis, var(--lm-color-text-muted, #5b6472)))';
const UP_COLOR = 'var(--lm-color-success, #1f9d74)';
const DOWN_COLOR = 'var(--lm-color-danger, #c92a3a)';

interface OverlayPoint {
  point: ChartOhlcEntryPoint;
  px: number;
  pyHigh: number;
  pyLow: number;
  pyClose: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function overlaySegments(context: ChartRenderContext): OverlayPoint[][] {
  const xScale = context.scales.x;
  const yScale = context.scales.y;
  if (!xScale || !yScale) return [];
  const { plot } = context.frame;
  const { spec } = context;
  const categorical = isCategorical(spec);
  const categories = spec.categories ?? [];
  const entries = spec.ohlc ?? [];
  const segments: OverlayPoint[][] = [];
  let current: OverlayPoint[] = [];
  const flush = (): void => {
    if (current.length > 0) segments.push(current);
    current = [];
  };
  for (let index = 0; index < entries.length; index += 1) {
    const raw = entries[index];
    if (!isValidOhlcPoint(raw)) {
      flush();
      continue;
    }
    if (categorical && (!Number.isInteger(raw.x) || raw.x < 0 || raw.x >= categories.length)) {
      flush();
      continue;
    }
    const px = categorical ? xScale.map(raw.x) + (xScale.bandwidth ?? 0) / 2 : xScale.map(raw.x);
    if (!Number.isFinite(px) || px < plot.x - 0.001 || px > plot.x + plot.width + 0.001) continue;
    const point: ChartOhlcEntryPoint = { ...raw, index };
    current.push({
      point,
      px,
      pyHigh: clamp(yScale.map(point.high), plot.y, plot.y + plot.height),
      pyLow: clamp(yScale.map(point.low), plot.y, plot.y + plot.height),
      pyClose: clamp(yScale.map(point.close), plot.y, plot.y + plot.height),
    });
  }
  flush();
  return segments;
}

function linePath(points: readonly OverlayPoint[], pick: (point: OverlayPoint) => number): string {
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${round(point.px)} ${round(pick(point))}`)
    .join(' ');
}

function closeAreaMarks(context: ChartRenderContext): ChartMark[] {
  const { plot } = context.frame;
  const bottom = plot.y + plot.height;
  const marks: ChartMark[] = [];
  for (const segment of overlaySegments(context)) {
    if (segment.length < 2) continue;
    const first = segment[0];
    const last = segment[segment.length - 1];
    if (!first || !last) continue;
    const d = `${linePath(segment, (point) => point.pyClose)} L${round(last.px)} ${round(bottom)} L${round(first.px)} ${round(bottom)} Z`;
    marks.push({
      kind: 'path',
      d,
      series: 0,
      closed: true,
      fill: CLOSE_COLOR,
      opacity: 0.16,
    });
  }
  return marks;
}

function closeLineMarks(context: ChartRenderContext): ChartMark[] {
  const marks: ChartMark[] = [];
  for (const segment of overlaySegments(context)) {
    if (segment.length < 2) continue;
    marks.push({
      kind: 'path',
      d: linePath(segment, (point) => point.pyClose),
      series: 0,
      stroke: CLOSE_COLOR,
    });
  }
  return marks;
}

function hlcMarks(context: ChartRenderContext): ChartMark[] {
  const marks: ChartMark[] = [];
  for (const segment of overlaySegments(context)) {
    if (segment.length < 2) continue;
    marks.push({
      kind: 'path',
      d: linePath(segment, (point) => point.pyHigh),
      series: 0,
      stroke: HIGH_COLOR,
    });
    marks.push({
      kind: 'path',
      d: linePath(segment, (point) => point.pyLow),
      series: 0,
      stroke: LOW_COLOR,
    });
    marks.push({
      kind: 'path',
      d: linePath(segment, (point) => point.pyClose),
      series: 0,
      stroke: CLOSE_COLOR,
    });
  }
  return marks;
}

function volumeMarks(context: ChartRenderContext): ChartMark[] {
  const xScale = context.scales.x;
  if (!xScale) return [];
  const { plot } = context.frame;
  const { spec } = context;
  const categorical = isCategorical(spec);
  const categories = spec.categories ?? [];
  const points = ohlcEntries(spec);
  const maxVolume = Math.max(
    0,
    ...points.map((point) => (typeof point.volume === 'number' ? point.volume : 0)),
  );
  if (maxVolume <= 0) return [];
  const visible = points
    .filter((point) =>
      categorical ? Number.isInteger(point.x) && point.x >= 0 && point.x < categories.length : true,
    )
    .map((point) => ({
      point,
      px: categorical ? xScale.map(point.x) + (xScale.bandwidth ?? 0) / 2 : xScale.map(point.x),
    }))
    .filter(({ px }) => Number.isFinite(px) && px >= plot.x && px <= plot.x + plot.width);
  if (visible.length === 0) return [];

  let slot = categorical
    ? (xScale.step ?? xScale.bandwidth ?? plot.width / Math.max(1, categories.length))
    : Number.POSITIVE_INFINITY;
  if (!categorical) {
    const centers = [...new Set(visible.map((entry) => entry.px))].sort((a, b) => a - b);
    for (let index = 1; index < centers.length; index += 1) {
      const gap = (centers[index] ?? 0) - (centers[index - 1] ?? 0);
      if (gap > 0) slot = Math.min(slot, gap);
    }
    if (!Number.isFinite(slot)) slot = Math.min(24, plot.width * 0.25);
  }
  const rectWidth = Math.min(plot.width, Math.max(1, Math.min(24, slot * 0.66)));
  const band = plot.height * 0.24;
  const baseY = plot.y + plot.height;
  const marks: ChartMark[] = [];
  for (const { point, px } of visible) {
    const volume = point.volume;
    if (typeof volume !== 'number' || volume <= 0) continue;
    const height = Math.max(1, (volume / maxVolume) * band);
    const x = clamp(px - rectWidth / 2, plot.x, plot.x + plot.width - rectWidth);
    marks.push({
      kind: 'rect',
      x: round(x),
      y: round(baseY - height),
      width: round(rectWidth),
      height: round(height),
      series: 0,
      fill: VOLUME_COLOR,
      opacity: 0.35,
    });
  }
  return marks;
}

interface BaselineRun {
  up: boolean;
  points: Array<{ px: number; y: number }>;
}

function baselineRuns(
  segment: readonly OverlayPoint[],
  baseline: number,
  baselineY: number,
): BaselineRun[] {
  const runs: BaselineRun[] = [];
  let current: Array<{ px: number; y: number }> = [];
  let currentUp = true;
  let previousValue = 0;
  for (const item of segment) {
    const value = item.point.close;
    const up = value >= baseline;
    const point = { px: item.px, y: item.pyClose };
    if (current.length === 0) {
      current = [point];
      currentUp = up;
      previousValue = value;
      continue;
    }
    if (up === currentUp) {
      current.push(point);
      previousValue = value;
      continue;
    }
    const previousPx = current[current.length - 1]?.px ?? item.px;
    const denominator = value - previousValue;
    const t = denominator === 0 ? 0 : clamp((baseline - previousValue) / denominator, 0, 1);
    const crossing = {
      px: previousPx + (item.px - previousPx) * t,
      y: baselineY,
    };
    current.push(crossing);
    if (current.length >= 2) runs.push({ up: currentUp, points: current });
    current = [crossing, point];
    currentUp = up;
    previousValue = value;
  }
  if (current.length >= 2) runs.push({ up: currentUp, points: current });
  return runs;
}

function baselineMarks(context: ChartRenderContext, rawBaseline: number): ChartMark[] {
  const yScale = context.scales.y;
  if (!yScale) return [];
  const { plot } = context.frame;
  const baseline = Number.isFinite(rawBaseline) ? rawBaseline : 0;
  const baselineY = clamp(yScale.map(baseline), plot.y, plot.y + plot.height);
  const marks: ChartMark[] = [];
  for (const segment of overlaySegments(context)) {
    for (const run of baselineRuns(segment, baseline, baselineY)) {
      const first = run.points[0];
      const last = run.points[run.points.length - 1];
      if (!first || !last) continue;
      const d = `${run.points
        .map((point, index) => `${index === 0 ? 'M' : 'L'}${round(point.px)} ${round(point.y)}`)
        .join(
          ' ',
        )} L${round(last.px)} ${round(baselineY)} L${round(first.px)} ${round(baselineY)} Z`;
      marks.push({
        kind: 'path',
        d,
        series: 0,
        closed: true,
        fill: run.up ? UP_COLOR : DOWN_COLOR,
        opacity: 0.12,
      });
    }
  }
  marks.push({
    kind: 'path',
    d: `M${round(plot.x)} ${round(baselineY)} L${round(plot.x + plot.width)} ${round(baselineY)}`,
    series: 0,
    stroke: BASELINE_COLOR,
    dash: '4 4',
  });
  return marks;
}

/**
 * Builds a composite renderer that keeps the financial mark renderer contract
 * and layers the optional close, HLC, volume and baseline overlays.
 */
export function createFinancialChartRenderer(options: FinancialChartOverlayOptions): ChartRenderer {
  const base = options.type === 'ohlc' ? ohlcChartRenderer : candlestickChartRenderer;
  return {
    id: base.id,
    axes: base.axes,
    test: base.test,
    valueDomain: base.valueDomain,
    xDomain: base.xDomain,
    layout(context: ChartRenderContext): ChartGeometry {
      const baseGeometry = base.layout(context);
      const marks: ChartMark[] = [];
      if (options.showCloseArea) marks.push(...closeAreaMarks(context));
      if (options.showBaseline) marks.push(...baselineMarks(context, options.baseline));
      if (options.showVolume) marks.push(...volumeMarks(context));
      marks.push(...baseGeometry.marks);
      if (options.showHlc) marks.push(...hlcMarks(context));
      if (options.showCloseLine) marks.push(...closeLineMarks(context));
      return { marks };
    },
    hitTest: base.hitTest,
    legend(context: ChartRenderContext): readonly ChartLegendItem[] {
      const items: ChartLegendItem[] = [...(base.legend?.(context) ?? [])];
      if (options.showHlc) {
        items.push({
          id: 'high',
          label: msg('High', { id: 'chart.finance.high' }),
          color: HIGH_COLOR,
        });
        items.push({
          id: 'low',
          label: msg('Low', { id: 'chart.finance.low' }),
          color: LOW_COLOR,
        });
        items.push({
          id: 'close',
          label: msg('Close', { id: 'chart.finance.close' }),
          color: CLOSE_COLOR,
        });
      } else if (options.showCloseLine || options.showCloseArea) {
        items.push({
          id: 'close',
          label: msg('Close', { id: 'chart.finance.close' }),
          color: CLOSE_COLOR,
        });
      }
      if (options.showBaseline) {
        items.push({
          id: 'baseline',
          label: msg('Baseline', { id: 'chart.finance.baseline' }),
          color: BASELINE_COLOR,
        });
      }
      if (options.showVolume) {
        items.push({
          id: 'volume',
          label: msg('Volume', { id: 'chart.finance.volume' }),
          color: VOLUME_COLOR,
        });
      }
      return items;
    },
    description: base.description,
    table: base.table,
  };
}
