/** A numeric point on the x/y plane. */
export interface ChartPoint {
  x: number;
  y: number;
}

/** One OHLC interval plotted by the financial renderers. */
export interface ChartOhlcPoint {
  /** Category index on a categorical x axis, or a numeric/temporal x value. */
  x: number;
  open: number;
  high: number;
  low: number;
  close: number;
  /** Optional interval volume; non-finite or negative values are ignored. */
  volume?: number;
}

/** OHLC array entry; `null`, `undefined` or an invalid point marks a gap. */
export type ChartOhlcEntry = ChartOhlcPoint | null | undefined;

/** A validated OHLC point plus its original array index. */
export interface ChartOhlcEntryPoint extends ChartOhlcPoint {
  /** Position inside `ChartSpec.ohlc`, used for stable table rows and hits. */
  index: number;
}

/** Non-color cue used to tell series apart. */
export type ChartPattern = 'solid' | 'lines' | 'dots';

/** One plotted series. */
export interface ChartSeries {
  /** Stable identifier; defaults to the index. */
  id?: string;
  /** Human readable name used by the legend and the data table. */
  label: string;
  /** Values for a categorical x axis, one per entry in `categories`. */
  values?: readonly number[];
  /** Points for a numeric or temporal x axis. */
  points?: readonly ChartPoint[];
  /** Series color; defaults to the chart palette. */
  color?: string;
  /** Pattern drawn over the series color. Defaults to `solid`. */
  pattern?: ChartPattern;
}

/** How bars orient categories and values. */
export type ChartOrientation = 'vertical' | 'horizontal';

/** Rectangle in frame coordinates. */
export interface ChartRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The area a renderer draws into. */
export interface ChartFrame {
  width: number;
  height: number;
  plot: ChartRect;
}

/** The normalized chart data handed to renderers and to the data table. */
export interface ChartSpec {
  /** Renderer id, for example `line` or `bar`. */
  type: string;
  series: readonly ChartSeries[];
  /** Labels of the categorical x axis. */
  categories?: readonly string[];
  /** Lower bound of the x domain; ignored when `categories` is set. */
  xMin?: number;
  /** Upper bound of the x domain; ignored when `categories` is set. */
  xMax?: number;
  /** Lower bound of the y domain. */
  yMin?: number;
  /** Upper bound of the y domain. */
  yMax?: number;
  /** Stacks series on the value axis. Defaults to `none`. */
  stack?: ChartStack;
  /** Category/value orientation for bar charts. Defaults to `vertical`. */
  orientation?: ChartOrientation;
  /** Geographic features and the projection used by the `choropleth` renderer. */
  geo?: ChartGeo;
  /** OHLC intervals for opt-in financial renderers; invalid entries are gaps. */
  ohlc?: readonly ChartOhlcEntry[];
}

/** A planar projection from longitude/latitude degrees to math coordinates. */
export interface ChartProjection {
  /** Stable projection id, for example `mercator`. */
  id: string;
  /** Projects `[lon, lat]`; x grows right and y grows up. */
  project(lon: number, lat: number): readonly [number, number];
}

/** A position as `[longitude, latitude, ...]`. */
export type ChartPosition = readonly number[];
/** A closed ring of positions. */
export type ChartLinearRing = readonly ChartPosition[];
/** A polygon as an exterior ring plus optional holes. */
export type ChartPolygon = readonly ChartLinearRing[];
/** A polygon list for multi-polygon features. */
export type ChartMultiPolygon = readonly ChartPolygon[];

/** One GeoJSON-like feature with a polygon or multi-polygon geometry. */
export interface ChartGeoFeature {
  /** Value matched against `ChartSpec.categories`; defaults to the index. */
  id?: string | number;
  properties?: Record<string, unknown>;
  geometry:
    | { type: 'Polygon'; coordinates: ChartPolygon }
    | { type: 'MultiPolygon'; coordinates: ChartMultiPolygon };
}

/** Geographic layer consumed by the `choropleth` renderer. */
export interface ChartGeo {
  features: readonly ChartGeoFeature[];
  projection: ChartProjection;
}

/** A plotted point plus its baseline, which is zero unless the series stacks. */
export interface StackedPoint extends ChartPoint {
  /** Previous cumulative value; zero when the series is not stacked. */
  y0: number;
}

/** How series share space on the value axis. */
export type ChartStack = 'none' | 'stacked' | 'percent';

/** Resolves the id of a series, falling back to its position. */
export function seriesId(series: ChartSeries, index: number): string {
  return series.id ?? `series-${index}`;
}

/**
 * Whether an OHLC entry is finite and internally consistent:
 * `high >= max(open, close)` and `low <= min(open, close)`.
 */
export function isValidOhlcPoint(point: ChartOhlcEntry): point is ChartOhlcPoint {
  if (!point || typeof point !== 'object') return false;
  const { x, open, high, low, close } = point;
  if (
    ![x, open, high, low, close].every(
      (value) => typeof value === 'number' && Number.isFinite(value),
    )
  ) {
    return false;
  }
  return high >= Math.max(open, close) && low <= Math.min(open, close);
}

function normalizeOhlcPoint(point: ChartOhlcPoint, index: number): ChartOhlcEntryPoint {
  const volume =
    typeof point.volume === 'number' && Number.isFinite(point.volume) && point.volume >= 0
      ? point.volume
      : undefined;
  return {
    x: point.x,
    open: point.open,
    high: point.high,
    low: point.low,
    close: point.close,
    ...(volume === undefined ? {} : { volume }),
    index,
  };
}

/** Valid OHLC entries in source order, with normalized volume and source index. */
export function ohlcEntries(spec: ChartSpec): ChartOhlcEntryPoint[] {
  const entries = spec.ohlc;
  if (!entries) return [];
  const result: ChartOhlcEntryPoint[] = [];
  for (let index = 0; index < entries.length; index += 1) {
    const point = entries[index];
    if (isValidOhlcPoint(point)) result.push(normalizeOhlcPoint(point, index));
  }
  return result;
}

/** Whether the chart plots categories instead of numeric x values. */
export function isCategorical(spec: ChartSpec): boolean {
  return Array.isArray(spec.categories) && spec.categories.length > 0;
}

/** Converts a series to points, using the category index as x. */
export function seriesPoints(series: ChartSeries, spec: ChartSpec): ChartPoint[] {
  if (series.points && series.points.length > 0) {
    return series.points.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
  }
  if (!series.values) return [];
  const points: ChartPoint[] = [];
  for (let index = 0; index < series.values.length; index += 1) {
    const value = series.values[index];
    if (typeof value === 'number' && Number.isFinite(value)) points.push({ x: index, y: value });
  }
  if (!isCategorical(spec)) return points;
  return points;
}

/** Whether the spec has nothing to plot. */
export function isEmptySpec(spec: ChartSpec): boolean {
  return (
    !spec.series.some((series) => seriesPoints(series, spec).length > 0) &&
    ohlcEntries(spec).length === 0
  );
}

/** Extracts the finite y values of every series. */
export function collectValues(spec: ChartSpec): number[] {
  const values: number[] = [];
  for (const series of spec.series) {
    for (const point of seriesPoints(series, spec)) values.push(point.y);
  }
  return values;
}

/** Number of x positions, taken from categories, the longest series or OHLC. */
export function positionCount(spec: ChartSpec): number {
  if (isCategorical(spec)) return spec.categories?.length ?? 0;
  let count = ohlcEntries(spec).length;
  for (const series of spec.series) count = Math.max(count, seriesPoints(series, spec).length);
  return count;
}

/** Sum of absolute values per x position, used by percent stacking. */
function absoluteTotals(spec: ChartSpec): Map<number, number> {
  const totals = new Map<number, number>();
  for (const series of spec.series) {
    for (const point of seriesPoints(series, spec)) {
      totals.set(point.x, (totals.get(point.x) ?? 0) + Math.abs(point.y));
    }
  }
  return totals;
}

function stackValue(
  value: number,
  x: number,
  totals: Map<number, number>,
  percent: boolean,
): number {
  if (!percent) return value;
  const total = totals.get(x) ?? 0;
  return total === 0 ? 0 : (value / total) * 100;
}

/**
 * Points of one series with their baseline.
 *
 * Positive values stack upwards from zero and negative values stack downwards,
 * so a series with mixed signs stays readable. With `stack: 'percent'` each
 * value becomes its share of the absolute total of its category.
 */
export function stackPoints(spec: ChartSpec, seriesIndex: number): StackedPoint[] {
  const series = spec.series[seriesIndex];
  if (!series) return [];
  const raw = seriesPoints(series, spec);
  const stack = spec.stack ?? 'none';
  if (stack === 'none') return raw.map((point) => ({ ...point, y0: 0 }));

  const percent = stack === 'percent';
  const totals = percent ? absoluteTotals(spec) : new Map<number, number>();
  const positive = new Map<number, number>();
  const negative = new Map<number, number>();
  for (let index = 0; index < seriesIndex; index += 1) {
    for (const point of seriesPoints(spec.series[index] ?? { label: '' }, spec)) {
      const value = stackValue(point.y, point.x, totals, percent);
      if (value >= 0) positive.set(point.x, (positive.get(point.x) ?? 0) + value);
      else negative.set(point.x, (negative.get(point.x) ?? 0) + value);
    }
  }

  return raw.map((point) => {
    const value = stackValue(point.y, point.x, totals, percent);
    const y0 = value >= 0 ? (positive.get(point.x) ?? 0) : (negative.get(point.x) ?? 0);
    return { x: point.x, y: y0 + value, y0 };
  });
}

/**
 * Value-axis extent of the whole spec, including stacking and percent shares.
 */
export function valueDomain(spec: ChartSpec): {
  min: number;
  max: number;
  percent: boolean;
} {
  const stack = spec.stack ?? 'none';
  const percent = stack === 'percent';
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < spec.series.length; index += 1) {
    for (const point of stackPoints(spec, index)) {
      min = Math.min(min, point.y, point.y0);
      max = Math.max(max, point.y, point.y0);
    }
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1, percent };
  return { min, max, percent };
}
