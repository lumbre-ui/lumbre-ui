import { msg } from '@lumbre-ui/core/i18n';
import {
  isCategorical,
  seriesPoints,
  type ChartRect,
  type ChartSeries,
} from '../../chart-model.js';
import type {
  ChartGeometry,
  ChartHit,
  ChartLabel,
  ChartLegendItem,
  ChartMark,
  ChartRenderContext,
  ChartRenderer,
  ChartTableCell,
  ChartTableModel,
} from '../../chart-renderer.js';

const TILE_GAP = 3;
const TILE_RADIUS = 4;
const CATEGORY_LABEL_MIN_WIDTH = 56;
const CATEGORY_LABEL_MIN_HEIGHT = 24;
const SHARE_LABEL_MIN_WIDTH = 64;
const SHARE_LABEL_MIN_HEIGHT = 44;

interface BentoDatum {
  index: number;
  value: number;
  share: number;
  color: string;
}

interface SquarifyItem {
  datum: BentoDatum;
  area: number;
}

interface BentoCell extends BentoDatum {
  /** Logical cell in frame coordinates; used by the hit test. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Inset cell used by the visible mark and labels. */
  visual: ChartRect;
  radius: number;
}

interface BentoData {
  /** Finite in-range values keyed by category index; duplicates keep the last. */
  raw: Map<number, number>;
  /** Positive finite values keyed by category index; the tiles to draw. */
  positive: Map<number, number>;
  total: number;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function firstSeries(context: ChartRenderContext): ChartSeries | undefined {
  return context.spec.series[0];
}

function bentoData(context: ChartRenderContext): BentoData {
  const { spec } = context;
  const categories = spec.categories ?? [];
  const series = firstSeries(context);
  const raw = new Map<number, number>();
  if (series) {
    for (const point of seriesPoints(series, spec)) {
      if (point.x < 0 || point.x >= categories.length) continue;
      if (!Number.isFinite(point.y)) continue;
      raw.set(point.x, point.y);
    }
  }
  const positive = new Map<number, number>();
  let total = 0;
  for (const [index, value] of raw) {
    if (value <= 0) continue;
    positive.set(index, value);
    total += value;
  }
  return { raw, positive, total };
}

function tileColor(context: ChartRenderContext, index: number): string {
  const colors = context.colors;
  return colors[index % Math.max(1, colors.length)] ?? 'var(--lm-color-chart-1)';
}

/** Positive data points in category order; used by legend and table. */
function dataCells(
  context: ChartRenderContext,
  data: BentoData = bentoData(context),
): BentoDatum[] {
  const { positive, total } = data;
  if (total <= 0) return [];
  const result: BentoDatum[] = [];
  for (const [index, value] of positive) {
    result.push({
      index,
      value,
      share: value / total,
      color: tileColor(context, index),
    });
  }
  return result;
}

/** Worst aspect ratio of a row laid along `side`. */
function worstRatio(row: readonly SquarifyItem[], side: number): number {
  if (row.length === 0 || side <= 0) return Number.POSITIVE_INFINITY;
  let sum = 0;
  let max = 0;
  let min = Number.POSITIVE_INFINITY;
  for (const item of row) {
    sum += item.area;
    max = Math.max(max, item.area);
    min = Math.min(min, item.area);
  }
  if (sum <= 0 || min <= 0) return Number.POSITIVE_INFINITY;
  const sideSquared = side * side;
  const sumSquared = sum * sum;
  return Math.max((sideSquared * max) / sumSquared, sumSquared / (sideSquared * min));
}

function placeRow(
  row: readonly SquarifyItem[],
  bounds: ChartRect,
  result: Map<number, ChartRect>,
): void {
  const area = row.reduce((sum, item) => sum + item.area, 0);
  if (area <= 0) return;
  if (bounds.width >= bounds.height) {
    const width = area / bounds.height;
    let y = bounds.y;
    for (const item of row) {
      const height = width > 0 ? item.area / width : 0;
      result.set(item.datum.index, { x: bounds.x, y, width, height });
      y += height;
    }
  } else {
    const height = area / bounds.width;
    let x = bounds.x;
    for (const item of row) {
      const width = height > 0 ? item.area / height : 0;
      result.set(item.datum.index, { x, y: bounds.y, width, height });
      x += width;
    }
  }
}

function trimBounds(row: readonly SquarifyItem[], bounds: ChartRect): ChartRect {
  const area = row.reduce((sum, item) => sum + item.area, 0);
  if (bounds.width >= bounds.height) {
    const width = bounds.height > 0 ? area / bounds.height : 0;
    return {
      x: bounds.x + width,
      y: bounds.y,
      width: Math.max(0, bounds.width - width),
      height: bounds.height,
    };
  }
  const height = bounds.width > 0 ? area / bounds.width : 0;
  return {
    x: bounds.x,
    y: bounds.y + height,
    width: bounds.width,
    height: Math.max(0, bounds.height - height),
  };
}

function squarify(items: readonly BentoDatum[], bounds: ChartRect): Map<number, ChartRect> {
  const result = new Map<number, ChartRect>();
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const area = bounds.width * bounds.height;
  if (total <= 0 || area <= 0 || items.length === 0) return result;

  const sorted = [...items].sort((a, b) => b.value - a.value || a.index - b.index);
  const remaining: SquarifyItem[] = sorted.map((datum) => ({
    datum,
    area: (datum.value / total) * area,
  }));

  let current = { ...bounds };
  let row: SquarifyItem[] = [];
  let cursor = 0;
  while (cursor < remaining.length) {
    const item = remaining[cursor];
    if (!item) break;
    const side = Math.min(current.width, current.height);
    const next = [...row, item];
    if (row.length === 0 || worstRatio(next, side) <= worstRatio(row, side)) {
      row = next;
      cursor += 1;
      continue;
    }
    placeRow(row, current, result);
    current = trimBounds(row, current);
    row = [];
  }
  if (row.length > 0) placeRow(row, current, result);
  return result;
}

function insetCell(bounds: ChartRect): { visual: ChartRect; radius: number } {
  const insetX = Math.min(TILE_GAP / 2, bounds.width / 4);
  const insetY = Math.min(TILE_GAP / 2, bounds.height / 4);
  const visual = {
    x: bounds.x + insetX,
    y: bounds.y + insetY,
    width: Math.max(0, bounds.width - insetX * 2),
    height: Math.max(0, bounds.height - insetY * 2),
  };
  return {
    visual,
    radius: Math.min(TILE_RADIUS, visual.width / 2, visual.height / 2),
  };
}

/** Positive cells packed into the plot, in visual (descending value) order. */
function packedCells(context: ChartRenderContext): BentoCell[] {
  const items = dataCells(context);
  if (items.length === 0) return [];
  const bounds = context.frame.plot;
  if (bounds.width <= 0 || bounds.height <= 0) return [];
  const packed = squarify(items, bounds);
  const cells: BentoCell[] = [];
  const sorted = [...items].sort((a, b) => b.value - a.value || a.index - b.index);
  for (const datum of sorted) {
    const box = packed.get(datum.index);
    if (!box) continue;
    const { visual, radius } = insetCell(box);
    cells.push({
      ...datum,
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      visual,
      radius,
    });
  }
  return cells;
}

function cellLabels(cell: BentoCell): ChartLabel[] {
  const labels: ChartLabel[] = [];
  if (
    cell.visual.width >= CATEGORY_LABEL_MIN_WIDTH &&
    cell.visual.height >= CATEGORY_LABEL_MIN_HEIGHT
  ) {
    labels.push({
      kind: 'category',
      category: cell.index,
      box: cell.visual,
      align: 'start',
      baseline: 'top',
    });
  }
  if (cell.visual.width >= SHARE_LABEL_MIN_WIDTH && cell.visual.height >= SHARE_LABEL_MIN_HEIGHT) {
    labels.push({
      kind: 'share',
      category: cell.index,
      share: cell.share,
      box: cell.visual,
      align: 'start',
      baseline: 'bottom',
    });
  }
  return labels;
}

function cellMark(cell: BentoCell): ChartMark {
  return {
    kind: 'rect',
    x: round(cell.visual.x),
    y: round(cell.visual.y),
    width: round(cell.visual.width),
    height: round(cell.visual.height),
    radius: round(cell.radius),
    series: 0,
    fill: cell.color,
  };
}

function bentoLegend(context: ChartRenderContext): ChartLegendItem[] {
  return dataCells(context).map((datum) => ({
    id: `bento-${datum.index}`,
    label: context.spec.categories?.[datum.index] ?? String(datum.index + 1),
    color: datum.color,
  }));
}

function bentoTable(context: ChartRenderContext): ChartTableModel {
  const { spec } = context;
  const categories = spec.categories ?? [];
  const data = bentoData(context);
  const byIndex = new Map(dataCells(context, data).map((datum) => [datum.index, datum]));
  const rows = categories.map((_, index) => {
    const datum = byIndex.get(index);
    const cells: ChartTableCell[] = [
      data.raw.has(index) ? { kind: 'value', series: 0, index } : { kind: 'blank' },
      datum ? { kind: 'share', share: datum.share } : { kind: 'blank' },
    ];
    return { category: index, cells };
  });
  const shareCell: ChartTableCell =
    data.total > 0 ? { kind: 'share', share: 1 } : { kind: 'blank' };
  return {
    columns: [{ kind: 'value', series: 0 }, { kind: 'share' }],
    rows,
    footer: [{ kind: 'total', value: data.total }, shareCell],
  };
}

/**
 * Bento renderer: weighted tiles packed as a squarified treemap.
 *
 * `categories` label each tile and the first series supplies its weight, so
 * the tile area stays proportional to the value. Non-positive values do not
 * draw a tile but remain in the accessible table. The host itself handles
 * labels, legend, tooltip and table through the generic renderer contract.
 */
export const bentoChartRenderer: ChartRenderer = {
  id: 'bento',
  axes: 'none',
  padding: { top: 8, right: 8, bottom: 8, left: 8 },
  test: (spec) => isCategorical(spec) && spec.series.length > 0,
  layout(context: ChartRenderContext): ChartGeometry {
    const cells = packedCells(context);
    if (cells.length === 0) return { marks: [] };
    return {
      marks: cells.map(cellMark),
      labels: cells.flatMap(cellLabels),
    };
  },
  hitTest(context: ChartRenderContext, _geometry, x, y): ChartHit | null {
    for (const cell of packedCells(context)) {
      if (x >= cell.x && x <= cell.x + cell.width && y >= cell.y && y <= cell.y + cell.height) {
        return {
          index: cell.index,
          dataX: cell.index,
          value: cell.value,
          share: cell.share,
          x,
          y,
        };
      }
    }
    return null;
  },
  legend: bentoLegend,
  table: bentoTable,
  description: () =>
    msg(
      "Each tile's area represents its value; the table lists each value and its share of the total.",
      {
        id: 'chart.bento.description',
      },
    ),
};
