import {
  isCategorical,
  seriesPoints,
  stackPoints,
  type ChartSpec,
  type StackedPoint,
} from '../../chart-model.js';
import type {
  ChartGeometry,
  ChartHit,
  ChartMark,
  ChartRenderContext,
  ChartRenderer,
} from '../../chart-renderer.js';

interface Positioned {
  point: StackedPoint;
  x: number;
  y: number;
  base: number;
}

/** Original datum value; stacking and percent shares never change the tooltip. */
function rawValue(spec: ChartSpec, seriesIndex: number, index: number): number {
  const series = spec.series[seriesIndex];
  if (!series) return 0;
  return seriesPoints(series, spec)[index]?.y ?? 0;
}

function positionSeries(context: ChartRenderContext): Positioned[][] {
  const { scales, spec } = context;
  const x = scales.x;
  const y = scales.y;
  if (!x || !y) return [];
  return spec.series.map((_, seriesIndex) =>
    stackPoints(spec, seriesIndex).map((point) => ({
      point,
      x: x.map(point.x),
      y: y.map(point.y),
      base: y.map(point.y0),
    })),
  );
}

/** Rounds a coordinate so server and client produce identical markup. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function linePath(points: Positioned[], key: 'y' | 'base' = 'y'): string {
  if (points.length === 0) return '';
  return points
    .map((entry, index) => `${index === 0 ? 'M' : 'L'}${round(entry.x)} ${round(entry[key])}`)
    .join(' ');
}

function nearestIndex(series: Positioned[], x: number, y: number): number {
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < series.length; index += 1) {
    const entry = series[index];
    if (!entry) continue;
    const distance = Math.hypot(entry.x - x, entry.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  }
  return best;
}

function hitFor(
  context: ChartRenderContext,
  positioned: Positioned[][],
  x: number,
  y: number,
): ChartHit | null {
  let best: ChartHit | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  positioned.forEach((series, seriesIndex) => {
    const index = nearestIndex(series, x, y);
    if (index < 0) return;
    const entry = series[index];
    if (!entry) return;
    const distance = Math.hypot(entry.x - x, entry.y - y);
    if (distance >= bestDistance) return;
    bestDistance = distance;
    best = {
      series: seriesIndex,
      index,
      dataX: entry.point.x,
      value: rawValue(context.spec, seriesIndex, index),
      x: entry.x,
      y: entry.y,
    };
  });
  const tolerance = Math.max(24, context.frame.plot.width / 12);
  return bestDistance <= tolerance ? best : null;
}

function areaPath(points: Positioned[]): string {
  if (points.length === 0) return '';
  const top = linePath(points, 'y');
  const base = [...points]
    .reverse()
    .map((entry) => `L${round(entry.x)} ${round(entry.base)}`)
    .join(' ');
  return `${top} ${base} Z`;
}

function lineLayout(context: ChartRenderContext, closed: boolean): ChartGeometry {
  const bases = positionSeries(context);
  const marks: ChartMark[] = [];
  bases.forEach((points, series) => {
    if (points.length === 0) return;
    if (closed) {
      marks.push({ kind: 'path', d: areaPath(points), series, closed: true });
      return;
    }
    marks.push({ kind: 'path', d: linePath(points), series });
  });
  return { marks };
}

/** Line chart renderer. With stacking it draws the cumulative top. */
export const lineChartRenderer: ChartRenderer = {
  id: 'line',
  axes: 'xy',
  layout: (context) => lineLayout(context, false),
  hitTest(context, _geometry, x, y) {
    return hitFor(context, positionSeries(context), x, y);
  },
};

/** Area chart renderer: the band between the series and its baseline. */
export const areaChartRenderer: ChartRenderer = {
  id: 'area',
  axes: 'xy',
  layout: (context) => lineLayout(context, true),
  hitTest(context, _geometry, x, y) {
    return hitFor(context, positionSeries(context), x, y);
  },
};

function barGeometry(context: ChartRenderContext): {
  marks: ChartMark[];
  boxes: Array<ChartHit & { width: number; height: number }>;
} {
  const { scales, spec } = context;
  const x = scales.x;
  const y = scales.y;
  const marks: ChartMark[] = [];
  const boxes: Array<ChartHit & { width: number; height: number }> = [];
  if (!x || !y) return { marks, boxes };
  const categorical = isCategorical(spec);
  const horizontal = categorical && spec.orientation === 'horizontal';
  const stacked = (spec.stack ?? 'none') !== 'none';
  const seriesCount = spec.series.length;
  let slot = horizontal ? (y.bandwidth ?? 0) : (x.bandwidth ?? 0);
  if (!categorical) {
    const positions = [
      ...new Set(
        spec.series.flatMap((series) => seriesPoints(series, spec).map((point) => x.map(point.x))),
      ),
    ].sort((a, b) => a - b);
    let minGap = Number.POSITIVE_INFINITY;
    for (let index = 1; index < positions.length; index += 1) {
      const gap = (positions[index] ?? 0) - (positions[index - 1] ?? 0);
      if (gap > 0) minGap = Math.min(minGap, gap);
    }
    slot = Number.isFinite(minGap) ? minGap * 0.8 : Math.max(1, context.frame.plot.width * 0.2);
  }
  const groupWidth = slot;
  const barWidth = stacked
    ? Math.max(1, groupWidth)
    : Math.max(1, groupWidth / Math.max(1, seriesCount));

  spec.series.forEach((_, seriesIndex) => {
    stackPoints(spec, seriesIndex).forEach((point, index) => {
      if (horizontal) {
        const center = y.map(point.x) + (y.bandwidth ?? 0) / 2;
        const start = stacked
          ? center - barWidth / 2
          : center - groupWidth / 2 + seriesIndex * barWidth;
        const valueX = x.map(point.y);
        const baseX = x.map(point.y0);
        const left = Math.min(valueX, baseX);
        const width = Math.abs(valueX - baseX);
        boxes.push({
          series: seriesIndex,
          index,
          dataX: point.x,
          value: rawValue(spec, seriesIndex, index),
          x: left,
          y: start,
          width,
          height: barWidth,
        });
        marks.push({
          kind: 'rect',
          x: round(left),
          y: round(start),
          width: round(width),
          height: round(barWidth),
          series: seriesIndex,
        });
        return;
      }
      const center = categorical ? x.map(point.x) + (x.bandwidth ?? 0) / 2 : x.map(point.x);
      const start = stacked
        ? center - barWidth / 2
        : center - groupWidth / 2 + seriesIndex * barWidth;
      const top = Math.min(y.map(point.y), y.map(point.y0));
      const height = Math.abs(y.map(point.y) - y.map(point.y0));
      boxes.push({
        series: seriesIndex,
        index,
        dataX: point.x,
        value: rawValue(spec, seriesIndex, index),
        x: start,
        y: top,
        width: barWidth,
        height,
      });
      marks.push({
        kind: 'rect',
        x: round(start),
        y: round(top),
        width: round(barWidth),
        height: round(height),
        series: seriesIndex,
      });
    });
  });
  return { marks, boxes };
}

/** Bar chart renderer: grouped by default, stacked when the spec asks for it. */
export const barChartRenderer: ChartRenderer = {
  id: 'bar',
  axes: 'xy',
  layout: (context) => ({ marks: barGeometry(context).marks }),
  hitTest(context, _geometry, x, y) {
    const { boxes } = barGeometry(context);
    const match = boxes.find(
      (box) => x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height,
    );
    return match ?? null;
  },
};
