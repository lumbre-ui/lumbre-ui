import { msg } from '@lumbre-ui/core/i18n';
import {
  isCategorical,
  ohlcEntries,
  type ChartOhlcEntryPoint,
  type ChartSpec,
} from '../../chart-model.js';
import type {
  ChartDomain,
  ChartGeometry,
  ChartHit,
  ChartHitDetail,
  ChartLegendItem,
  ChartMark,
  ChartRenderContext,
  ChartRenderer,
  ChartTableModel,
} from '../../chart-renderer.js';
import { round } from '../scale.js';

const UP_COLOR = 'var(--lm-color-success, #1f9d74)';
const DOWN_COLOR = 'var(--lm-color-danger, #c92a3a)';
const MIN_CENTER_GAP = 3;
const MAX_BODY_WIDTH = 32;
const MIN_BODY_WIDTH = 1.5;

function formatX(context: ChartRenderContext, value: number): string {
  return (context.formatX ?? context.formatValue)(value);
}

function formatSignedPercent(context: ChartRenderContext, value: number): string {
  const text = (context.formatPercent ?? context.formatValue)(value);
  return value > 0 ? `+${text}` : text;
}

function formatVolumeValue(context: ChartRenderContext, value: number): string {
  return (context.formatVolume ?? context.formatValue)(value);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

interface PositionedPoint {
  point: ChartOhlcEntryPoint;
  px: number;
  pyOpen: number;
  pyHigh: number;
  pyLow: number;
  pyClose: number;
  width: number;
  effectiveSlot: number;
  up: boolean;
}

interface LayoutData {
  flat: PositionedPoint[];
  effectiveSlot: number;
}

function bodyRect(px: number, width: number, plot: ChartRenderContext['frame']['plot']) {
  let left = px - width / 2;
  let right = px + width / 2;
  if (left < plot.x) left = plot.x;
  if (right > plot.x + plot.width) right = plot.x + plot.width;
  return { left, width: Math.max(0, right - left) };
}

function layoutData(context: ChartRenderContext): LayoutData {
  const { scales, frame, spec } = context;
  const xScale = scales.x;
  const yScale = scales.y;
  if (!xScale || !yScale) return { flat: [], effectiveSlot: 0 };
  const { plot } = frame;
  const categorical = isCategorical(spec);
  const categories = spec.categories ?? [];
  const raw: Array<{ point: ChartOhlcEntryPoint; px: number }> = [];

  for (const point of ohlcEntries(spec)) {
    if (categorical) {
      if (!Number.isInteger(point.x) || point.x < 0 || point.x >= categories.length) continue;
    }
    const px = categorical
      ? xScale.map(point.x) + (xScale.bandwidth ?? 0) / 2
      : xScale.map(point.x);
    if (!Number.isFinite(px)) continue;
    if (px < plot.x - 0.001 || px > plot.x + plot.width + 0.001) continue;
    raw.push({ point, px });
  }
  if (raw.length === 0) return { flat: [], effectiveSlot: 0 };
  raw.sort((a, b) => a.px - b.px);

  let slot: number;
  if (categorical) {
    slot = xScale.step ?? xScale.bandwidth ?? plot.width / Math.max(1, categories.length);
  } else {
    const centers = [...new Set(raw.map((entry) => entry.px))];
    let minGap = Number.POSITIVE_INFINITY;
    for (let index = 1; index < centers.length; index += 1) {
      const gap = (centers[index] ?? 0) - (centers[index - 1] ?? 0);
      if (gap > 0) minGap = Math.min(minGap, gap);
    }
    slot = Number.isFinite(minGap) ? minGap : Math.min(MAX_BODY_WIDTH, plot.width * 0.25);
  }
  const stride =
    Number.isFinite(slot) && slot > 0 ? Math.max(1, Math.ceil(MIN_CENTER_GAP / slot)) : 1;
  const effectiveSlot = Number.isFinite(slot) && slot > 0 ? slot * stride : MAX_BODY_WIDTH;
  const width = Math.max(MIN_BODY_WIDTH, Math.min(MAX_BODY_WIDTH, effectiveSlot * 0.66));
  const clampY = (value: number): number => clamp(yScale.map(value), plot.y, plot.y + plot.height);

  const sampled =
    stride > 1 ? raw.filter((_, index) => index % stride === 0 || index === raw.length - 1) : raw;
  const flat = sampled.map(({ point, px }) => ({
    point,
    px,
    pyOpen: clampY(point.open),
    pyHigh: clampY(point.high),
    pyLow: clampY(point.low),
    pyClose: clampY(point.close),
    width,
    effectiveSlot,
    up: point.close >= point.open,
  }));
  return { flat, effectiveSlot };
}

function hitDetails(context: ChartRenderContext, point: ChartOhlcEntryPoint): ChartHitDetail[] {
  const formatValue = (value: number): string => context.formatValue(value);
  const details: ChartHitDetail[] = [
    {
      id: 'open',
      label: msg('Open', { id: 'chart.finance.open' }),
      value: formatValue(point.open),
    },
    {
      id: 'high',
      label: msg('High', { id: 'chart.finance.high' }),
      value: formatValue(point.high),
    },
    {
      id: 'low',
      label: msg('Low', { id: 'chart.finance.low' }),
      value: formatValue(point.low),
    },
    {
      id: 'close',
      label: msg('Close', { id: 'chart.finance.close' }),
      value: formatValue(point.close),
    },
    {
      id: 'change',
      label: msg('Change', { id: 'chart.finance.change' }),
      value: formatSignedPercent(
        context,
        point.open === 0 ? 0 : ((point.close - point.open) / Math.abs(point.open)) * 100,
      ),
    },
  ];
  if (typeof point.volume === 'number') {
    details.push({
      id: 'volume',
      label: msg('Volume', { id: 'chart.finance.volume' }),
      value: formatVolumeValue(context, point.volume),
    });
  }
  return details;
}

function hitTestFor(context: ChartRenderContext, x: number, y: number): ChartHit | null {
  const { plot } = context.frame;
  if (x < plot.x || x > plot.x + plot.width || y < plot.y || y > plot.y + plot.height) {
    return null;
  }
  const data = layoutData(context);
  if (data.flat.length === 0) return null;
  let nearest: PositionedPoint | undefined;
  let best = Number.POSITIVE_INFINITY;
  for (const item of data.flat) {
    const distance = Math.abs(item.px - x);
    if (distance < best) {
      best = distance;
      nearest = item;
    }
  }
  if (!nearest) return null;
  const tolerance = Math.min(32, Math.max(6, data.effectiveSlot * 0.6));
  if (best > tolerance) return null;
  const yScale = context.scales.y;
  return {
    series: 0,
    index: nearest.point.index,
    dataX: nearest.point.x,
    value: nearest.point.close,
    x: nearest.px,
    y: yScale ? yScale.map(nearest.point.close) : nearest.pyClose,
    details: hitDetails(context, nearest.point),
    direction: nearest.up ? 'up' : 'down',
  };
}

function financeTable(context: ChartRenderContext): ChartTableModel | undefined {
  const { spec } = context;
  const points = ohlcEntries(spec);
  if (points.length === 0) return undefined;
  const categorical = isCategorical(spec);
  const categories = spec.categories ?? [];
  const hasVolume = points.some((point) => typeof point.volume === 'number');
  const columns: ChartTableModel['columns'] = [
    { kind: 'text', id: 'open', label: msg('Open', { id: 'chart.finance.open' }) },
    { kind: 'text', id: 'high', label: msg('High', { id: 'chart.finance.high' }) },
    { kind: 'text', id: 'low', label: msg('Low', { id: 'chart.finance.low' }) },
    { kind: 'text', id: 'close', label: msg('Close', { id: 'chart.finance.close' }) },
    { kind: 'text', id: 'change', label: msg('Change', { id: 'chart.finance.change' }) },
    ...(hasVolume
      ? [
          {
            kind: 'text' as const,
            id: 'volume',
            label: msg('Volume', { id: 'chart.finance.volume' }),
          },
        ]
      : []),
  ];
  const formatValue = (value: number): string => context.formatValue(value);
  const rows = points
    .filter((point) =>
      categorical ? Number.isInteger(point.x) && point.x >= 0 && point.x < categories.length : true,
    )
    .map((point, index) => {
      const header = categorical
        ? (categories[point.x] ?? String(point.x))
        : formatX(context, point.x);
      const change =
        point.open === 0 ? null : ((point.close - point.open) / Math.abs(point.open)) * 100;
      return {
        category: index,
        header,
        cells: [
          { kind: 'text' as const, text: formatValue(point.open) },
          { kind: 'text' as const, text: formatValue(point.high) },
          { kind: 'text' as const, text: formatValue(point.low) },
          { kind: 'text' as const, text: formatValue(point.close) },
          {
            kind: 'text' as const,
            text: change === null ? '' : formatSignedPercent(context, change),
          },
          ...(hasVolume
            ? [
                {
                  kind: 'text' as const,
                  text:
                    typeof point.volume === 'number'
                      ? formatVolumeValue(context, point.volume)
                      : '',
                },
              ]
            : []),
        ],
      };
    });
  if (rows.length === 0) return undefined;
  return {
    columns,
    rows,
    rowHeader: { id: 'interval', label: msg('Interval', { id: 'chart.finance.interval' }) },
  };
}

function priceDomain(spec: ChartSpec): ChartDomain | undefined {
  const points = ohlcEntries(spec);
  if (points.length === 0) return undefined;
  const lows = points.map((point) => point.low);
  const highs = points.map((point) => point.high);
  return { min: Math.min(...lows), max: Math.max(...highs), includeZero: false };
}

function xDomain(spec: ChartSpec): ChartDomain | undefined {
  const points = ohlcEntries(spec);
  if (points.length === 0) return undefined;
  const xs = points.map((point) => point.x);
  return { min: Math.min(...xs), max: Math.max(...xs), includeZero: false };
}

function upDownLegend(): ChartLegendItem[] {
  return [
    {
      id: 'up',
      label: msg('Up', { id: 'chart.finance.up' }),
      color: UP_COLOR,
    },
    {
      id: 'down',
      label: msg('Down', { id: 'chart.finance.down' }),
      color: DOWN_COLOR,
    },
  ];
}

function candlestickLayout(context: ChartRenderContext): ChartGeometry {
  const { plot } = context.frame;
  const data = layoutData(context);
  const marks: ChartMark[] = [];
  for (const item of data.flat) {
    const color = item.up ? UP_COLOR : DOWN_COLOR;
    const cx = round(item.px);
    marks.push({
      kind: 'path',
      d: `M${cx} ${round(item.pyHigh)} L${cx} ${round(item.pyLow)}`,
      series: 0,
      stroke: color,
    });
    const rect = bodyRect(item.px, item.width, plot);
    if (rect.width <= 0) continue;
    const highY = Math.min(item.pyOpen, item.pyClose);
    const lowY = Math.max(item.pyOpen, item.pyClose);
    let top = highY;
    let bottom = lowY;
    if (bottom - top < 1) {
      const middle = (highY + lowY) / 2;
      top = middle - 0.5;
      bottom = middle + 0.5;
    }
    top = clamp(top, plot.y, plot.y + plot.height);
    bottom = clamp(bottom, plot.y, plot.y + plot.height);
    if (bottom <= top) bottom = Math.min(plot.y + plot.height, top + 0.01);
    const d = `M${round(rect.left)} ${round(top)} H${round(rect.left + rect.width)} V${round(bottom)} H${round(rect.left)} Z`;
    if (item.up) {
      marks.push({
        kind: 'path',
        d,
        series: 0,
        closed: true,
        fill: color,
      });
    } else {
      marks.push({
        kind: 'path',
        d,
        series: 0,
        stroke: color,
      });
    }
  }
  return { marks };
}

function ohlcLayout(context: ChartRenderContext): ChartGeometry {
  const { plot } = context.frame;
  const data = layoutData(context);
  const marks: ChartMark[] = [];
  for (const item of data.flat) {
    const color = item.up ? UP_COLOR : DOWN_COLOR;
    const cx = round(item.px);
    const tick = Math.max(1, item.width / 2);
    const left = round(clamp(item.px - tick, plot.x, plot.x + plot.width));
    const right = round(clamp(item.px + tick, plot.x, plot.x + plot.width));
    const d = [
      `M${cx} ${round(item.pyHigh)} L${cx} ${round(item.pyLow)}`,
      `M${left} ${round(item.pyOpen)} L${cx} ${round(item.pyOpen)}`,
      `M${cx} ${round(item.pyClose)} L${right} ${round(item.pyClose)}`,
    ].join(' ');
    marks.push({
      kind: 'path',
      d,
      series: 0,
      stroke: color,
      dash: item.up ? '' : '3 2',
    });
  }
  return { marks };
}

const hasOhlc = (spec: ChartSpec): boolean => ohlcEntries(spec).length > 0;

/** Candlestick renderer: filled up candles and outlined down candles. */
export const candlestickChartRenderer: ChartRenderer = {
  id: 'candlestick',
  axes: 'xy',
  test: hasOhlc,
  valueDomain: priceDomain,
  xDomain,
  layout: candlestickLayout,
  hitTest: (context, _geometry, x, y) => hitTestFor(context, x, y),
  legend: upDownLegend,
  description: () => msg('Candlestick OHLC chart', { id: 'chart.finance.candlestick' }),
  table: financeTable,
};

/** Classic OHLC bar renderer with solid up and dashed down bars. */
export const ohlcChartRenderer: ChartRenderer = {
  id: 'ohlc',
  axes: 'xy',
  test: hasOhlc,
  valueDomain: priceDomain,
  xDomain,
  layout: ohlcLayout,
  hitTest: (context, _geometry, x, y) => hitTestFor(context, x, y),
  legend: upDownLegend,
  description: () => msg('OHLC price chart', { id: 'chart.finance.ohlc' }),
  table: financeTable,
};
