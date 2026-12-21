import { msg } from '@lumbre-ui/core/i18n';
import { isCategorical, seriesPoints, type ChartSeries } from '../../chart-model.js';
import type {
  ChartGeometry,
  ChartHit,
  ChartLabel,
  ChartMark,
  ChartRenderContext,
  ChartRenderer,
  ChartTableModel,
} from '../../chart-renderer.js';

const START_ANGLE = -Math.PI / 2;
const TAU = Math.PI * 2;
const VERTEX_RADIUS = 3.5;
const CATEGORY_LABEL_HEIGHT = 22;
const CATEGORY_LABEL_GAP = 12;
const GRID_LABEL_WIDTH = 46;
const GRID_LABEL_HEIGHT = 18;
const DEFAULT_GRID_LEVELS = 4;
const DEFAULT_FILL_OPACITY = 0.18;
const RADAR_PADDING = { top: 34, right: 88, bottom: 34, left: 88 };

/** Options for a configured radar renderer instance. */
export interface RadarRendererOptions {
  /** Draw the concentric rings and radial spokes. Defaults to `true`. */
  grid?: boolean;
  /** Number of concentric grid rings (2–8). Defaults to `4`. */
  gridLevels?: number;
  /** Draw numeric tick labels on the grid. Defaults to `true`. */
  gridLabels?: boolean;
  /** Draw category labels at the radial axes. Defaults to `true`. */
  axisLabels?: boolean;
  /** Polygon fill opacity in the 0–1 range. `0` disables the fill. Defaults to `0.18`. */
  fillOpacity?: number;
  /** Draw circular vertices over each data point. Defaults to `true`. */
  vertices?: boolean;
}

interface RadarSettings {
  grid: boolean;
  gridLevels: number;
  gridLabels: boolean;
  axisLabels: boolean;
  fillOpacity: number;
  vertices: boolean;
}

interface Point {
  x: number;
  y: number;
}

interface RadarPoint extends Point {
  category: number;
  value: number;
}

interface RadarSeriesGeometry {
  series: number;
  points: RadarPoint[];
}

interface RadarGeometry {
  cx: number;
  cy: number;
  radius: number;
  min: number;
  max: number;
  series: RadarSeriesGeometry[];
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function resolveSettings(options: RadarRendererOptions): RadarSettings {
  const requestedLevels = Math.round(options.gridLevels ?? DEFAULT_GRID_LEVELS);
  const levels = Number.isFinite(requestedLevels)
    ? clamp(requestedLevels, 2, 8)
    : DEFAULT_GRID_LEVELS;
  const fillOpacity = options.fillOpacity ?? DEFAULT_FILL_OPACITY;
  return {
    grid: options.grid ?? true,
    gridLevels: levels,
    gridLabels: options.gridLabels ?? true,
    axisLabels: options.axisLabels ?? true,
    fillOpacity: clamp(Number.isFinite(fillOpacity) ? fillOpacity : DEFAULT_FILL_OPACITY, 0, 1),
    vertices: options.vertices ?? true,
  };
}

function radarDomain(context: ChartRenderContext): { min: number; max: number } {
  const spec = context.spec;
  const categories = spec.categories ?? [];
  let maxValue = Number.NEGATIVE_INFINITY;
  for (const series of spec.series) {
    for (const point of seriesPoints(series, spec)) {
      if (point.x < 0 || point.x >= categories.length) continue;
      if (!Number.isFinite(point.y)) continue;
      maxValue = Math.max(maxValue, point.y);
    }
  }
  const min = typeof spec.yMin === 'number' && Number.isFinite(spec.yMin) ? spec.yMin : 0;
  const requestedMax =
    typeof spec.yMax === 'number' && Number.isFinite(spec.yMax)
      ? spec.yMax
      : Number.isFinite(maxValue)
        ? maxValue
        : min + 1;
  const max = Math.max(min + 1, requestedMax);
  return { min, max };
}

function pointsForSeries(
  series: ChartSeries,
  seriesIndex: number,
  context: ChartRenderContext,
  cx: number,
  cy: number,
  radius: number,
  min: number,
  max: number,
): RadarSeriesGeometry | null {
  const categories = context.spec.categories ?? [];
  const count = categories.length;
  if (count < 3) return null;
  const values = new Map<number, number>();
  for (const point of seriesPoints(series, context.spec)) {
    if (point.x < 0 || point.x >= count) continue;
    if (!Number.isFinite(point.y)) continue;
    values.set(point.x, point.y);
  }
  const points: RadarPoint[] = [];
  for (let category = 0; category < count; category += 1) {
    const value = values.get(category);
    if (value === undefined) continue;
    const fraction = clamp((value - min) / (max - min), 0, 1);
    const angle = START_ANGLE + (category * TAU) / count;
    const distance = fraction * radius;
    points.push({
      category,
      value,
      x: cx + Math.cos(angle) * distance,
      y: cy + Math.sin(angle) * distance,
    });
  }
  if (points.length < 3) return null;
  return { series: seriesIndex, points };
}

function buildGeometry(context: ChartRenderContext): RadarGeometry | null {
  const categories = context.spec.categories ?? [];
  if (categories.length < 3) return null;
  const { plot } = context.frame;
  const radius = Math.max(1, Math.min(plot.width, plot.height) / 2);
  const cx = plot.x + plot.width / 2;
  const cy = plot.y + plot.height / 2;
  const { min, max } = radarDomain(context);
  const series: RadarSeriesGeometry[] = [];
  context.spec.series.forEach((entry, index) => {
    const points = pointsForSeries(entry, index, context, cx, cy, radius, min, max);
    if (points) series.push(points);
  });
  return { cx, cy, radius, min, max, series };
}

function polygonPath(points: readonly Point[]): string {
  if (points.length === 0) return '';
  return `${points.map((point, index) => `${index === 0 ? 'M' : 'L'}${round(point.x)} ${round(point.y)}`).join(' ')} Z`;
}

function ringPath(cx: number, cy: number, radius: number, count: number): string {
  const points: Point[] = [];
  for (let index = 0; index < count; index += 1) {
    const angle = START_ANGLE + (index * TAU) / count;
    points.push({ x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius });
  }
  return polygonPath(points);
}

function spokePath(cx: number, cy: number, angle: number, radius: number): string {
  const endX = cx + Math.cos(angle) * radius;
  const endY = cy + Math.sin(angle) * radius;
  return `M${round(cx)} ${round(cy)} L${round(endX)} ${round(endY)}`;
}

function gridMarks(geometry: RadarGeometry, count: number, settings: RadarSettings): ChartMark[] {
  if (!settings.grid) return [];
  const stroke = 'var(--lm-chart-grid, #dfe3ea)';
  const marks: ChartMark[] = [];
  for (let level = 1; level <= settings.gridLevels; level += 1) {
    const ringRadius = (geometry.radius * level) / settings.gridLevels;
    marks.push({
      kind: 'path',
      d: ringPath(geometry.cx, geometry.cy, ringRadius, count),
      series: 0,
      stroke,
    });
  }
  for (let index = 0; index < count; index += 1) {
    const angle = START_ANGLE + (index * TAU) / count;
    marks.push({
      kind: 'path',
      d: spokePath(geometry.cx, geometry.cy, angle, geometry.radius),
      series: 0,
      stroke,
    });
  }
  return marks;
}

function seriesMarks(geometry: RadarGeometry, settings: RadarSettings): ChartMark[] {
  const marks: ChartMark[] = [];
  const paths = geometry.series.map((entry) => ({
    series: entry.series,
    d: polygonPath(entry.points),
  }));
  if (settings.fillOpacity > 0) {
    for (const path of paths) {
      marks.push({
        kind: 'path',
        d: path.d,
        series: path.series,
        closed: true,
        opacity: settings.fillOpacity,
      });
    }
  }
  for (const path of paths) {
    marks.push({ kind: 'path', d: path.d, series: path.series });
  }
  if (settings.vertices) {
    for (const entry of geometry.series) {
      for (const point of entry.points) {
        marks.push({
          kind: 'circle',
          cx: round(point.x),
          cy: round(point.y),
          r: VERTEX_RADIUS,
          series: entry.series,
        });
      }
    }
  }
  return marks;
}

function labelBox(
  frame: { width: number; height: number },
  centerX: number,
  centerY: number,
  width: number,
  height: number,
) {
  return {
    x: clamp(centerX - width / 2, 0, Math.max(0, frame.width - width)),
    y: clamp(centerY - height / 2, 0, Math.max(0, frame.height - height)),
    width,
    height,
  };
}

function radarLabels(
  context: ChartRenderContext,
  geometry: RadarGeometry,
  settings: RadarSettings,
): ChartLabel[] {
  const labels: ChartLabel[] = [];
  const categories = context.spec.categories ?? [];
  const count = categories.length;
  if (settings.grid && settings.gridLabels) {
    const angle = START_ANGLE + Math.PI / count;
    for (let level = 1; level <= settings.gridLevels; level += 1) {
      const fraction = level / settings.gridLevels;
      const value = geometry.min + (geometry.max - geometry.min) * fraction;
      const anchorX = geometry.cx + Math.cos(angle) * geometry.radius * fraction;
      const anchorY = geometry.cy + Math.sin(angle) * geometry.radius * fraction;
      labels.push({
        kind: 'value',
        value,
        box: labelBox(context.frame, anchorX, anchorY, GRID_LABEL_WIDTH, GRID_LABEL_HEIGHT),
        align: 'center',
        baseline: 'middle',
      });
    }
  }
  if (settings.axisLabels) {
    const labelRadius = geometry.radius + CATEGORY_LABEL_GAP;
    const spacing = (TAU * labelRadius) / count;
    const width = Math.min(128, spacing - 8);
    if (width >= 36) {
      for (let index = 0; index < count; index += 1) {
        const angle = START_ANGLE + (index * TAU) / count;
        const anchorX = geometry.cx + Math.cos(angle) * labelRadius;
        const anchorY = geometry.cy + Math.sin(angle) * labelRadius;
        labels.push({
          kind: 'category',
          category: index,
          box: labelBox(context.frame, anchorX, anchorY, width, CATEGORY_LABEL_HEIGHT),
          align: 'center',
          baseline: 'middle',
        });
      }
    }
  }
  return labels;
}

function distanceToSegment(
  x: number,
  y: number,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
): number {
  const dx = endX - startX;
  const dy = endY - startY;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(x - startX, y - startY);
  const t = clamp(((x - startX) * dx + (y - startY) * dy) / lengthSquared, 0, 1);
  return Math.hypot(x - (startX + t * dx), y - (startY + t * dy));
}

function radarHit(context: ChartRenderContext, x: number, y: number): ChartHit | null {
  const geometry = buildGeometry(context);
  if (!geometry) return null;
  const tolerance = Math.max(8, geometry.radius * 0.08);
  let best: { distance: number; hit: ChartHit } | null = null;
  for (const entry of geometry.series) {
    const points = entry.points;
    for (let index = 0; index < points.length; index += 1) {
      const current = points[index];
      const next = points[(index + 1) % points.length];
      if (!current || !next) continue;
      const distance = Math.min(
        Math.hypot(x - current.x, y - current.y),
        Math.hypot(x - next.x, y - next.y),
        distanceToSegment(x, y, current.x, current.y, next.x, next.y),
      );
      if (distance > tolerance) continue;
      if (best && distance >= best.distance) continue;
      const endpoint =
        Math.hypot(x - current.x, y - current.y) <= Math.hypot(x - next.x, y - next.y)
          ? current
          : next;
      best = {
        distance,
        hit: {
          series: entry.series,
          index: endpoint.category,
          dataX: endpoint.category,
          value: endpoint.value,
          x,
          y,
        },
      };
    }
  }
  return best?.hit ?? null;
}

function radarTable(context: ChartRenderContext): ChartTableModel {
  const spec = context.spec;
  const categories = spec.categories ?? [];
  return {
    columns: spec.series.map((_, index) => ({ kind: 'value', series: index })),
    rows: categories.map((_, category) => ({
      category,
      cells: spec.series.map((_, series) => ({
        kind: 'value',
        series,
        index: category,
      })),
    })),
  };
}

/**
 * Creates a radar renderer that draws one polygon per series across radial
 * category axes.
 *
 * `categories` are spread clockwise starting at the top; the first series
 * value sets each vertex radius. `yMin`/`yMax` configure the radial domain
 * (`0` and the largest finite value by default). Values below the minimum
 * clamp to the center. Missing or non-finite values omit that vertex and the
 * series polygon requires at least three valid vertices. The table lists every
 * raw value by category and series.
 */
export function createRadarChartRenderer(options: RadarRendererOptions = {}): ChartRenderer {
  const settings = resolveSettings(options);
  return {
    id: 'radar',
    axes: 'polar',
    padding: RADAR_PADDING,
    test: (spec) =>
      isCategorical(spec) && (spec.categories?.length ?? 0) >= 3 && spec.series.length > 0,
    layout(context: ChartRenderContext): ChartGeometry {
      const geometry = buildGeometry(context);
      if (!geometry) return { marks: [] };
      const count = context.spec.categories?.length ?? 0;
      return {
        marks: [...gridMarks(geometry, count, settings), ...seriesMarks(geometry, settings)],
        labels: radarLabels(context, geometry, settings),
      };
    },
    hitTest(context: ChartRenderContext, _geometry, x, y): ChartHit | null {
      return radarHit(context, x, y);
    },
    table: radarTable,
    description: () =>
      msg(
        'Radar chart with one axis per category and one polygon per series; the table lists each value by category and series.',
        { id: 'chart.radar.description' },
      ),
  };
}

/** Radar renderer: closed polygons over radial category axes. */
export const radarChartRenderer: ChartRenderer = createRadarChartRenderer();
