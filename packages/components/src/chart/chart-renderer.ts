import type { ChartFrame, ChartPattern, ChartRect, ChartSpec } from './chart-model.js';
import type { ChartScale } from './chart-scale.js';

/** Inset applied around the plot area, in frame coordinates. */
export interface ChartPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** One drawable mark, in frame coordinates. */
export type ChartMark =
  | {
      kind: 'path';
      d: string;
      series: number;
      closed?: boolean;
      /** Fill opacity in the 0–1 range for closed paths. */
      opacity?: number;
      /** Overrides the series fill for closed paths; used by sequential scales. */
      fill?: string;
      /** Overrides the series stroke for open or outlined paths. */
      stroke?: string;
      /** Overrides the series stroke dash pattern for open paths. */
      dash?: string;
    }
  | {
      kind: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      /** Corner radius in frame coordinates. Defaults to square corners. */
      radius?: number;
      series: number;
      /** Fill opacity in the 0–1 range; defaults to fully opaque. */
      opacity?: number;
      /** Overrides the series fill; used by sequential scales. */
      fill?: string;
    }
  | { kind: 'circle'; cx: number; cy: number; r: number; series: number }
  | {
      kind: 'arc';
      cx: number;
      cy: number;
      innerRadius: number;
      outerRadius: number;
      startAngle: number;
      endAngle: number;
      series: number;
      /** Overrides the series fill; used by polar slices. */
      fill?: string;
    };

/** Kind of data label drawn inside the plot. */
export type ChartLabelKind = 'category' | 'value' | 'share';

/**
 * One text label positioned by a renderer, without containing text.
 *
 * The host resolves the referenced category, series value or share and renders
 * it as accessible-hidden HTML on top of the plot. The data table remains the
 * accessible source of truth.
 */
export interface ChartLabel {
  kind: ChartLabelKind;
  /** Category index; required for `category` and data `value` labels. */
  category?: number;
  /** Series index for data `value` labels. */
  series?: number;
  /** Literal numeric value for grid ticks or threshold `value` labels. */
  value?: number;
  /** Share in the 0–1 range; required when `kind` is `share`. */
  share?: number;
  /** Box in frame coordinates available to the label. */
  box: ChartRect;
  /** Horizontal alignment inside the box. Defaults to `start`. */
  align?: 'start' | 'center' | 'end';
  /** Vertical alignment inside the box. Defaults to `top`. */
  baseline?: 'top' | 'middle' | 'bottom';
}

/** Deterministic output of a renderer. Never contains markup or user text. */
export interface ChartGeometry {
  marks: ChartMark[];
  /** Optional labels; the host resolves their text and locale formatting. */
  labels?: readonly ChartLabel[];
}

/** Resolved scales for the current spec. */
export interface ChartScales {
  x?: ChartScale;
  y?: ChartScale;
}

/** An axis domain override supplied by a renderer. */
export interface ChartDomain {
  min: number;
  max: number;
  /** Include zero in the automatic bounds. Defaults to `false` when overridden. */
  includeZero?: boolean;
}

/** Colors and helpers shared by every renderer. */
export interface ChartRenderContext {
  spec: ChartSpec;
  frame: ChartFrame;
  scales: ChartScales;
  /** Resolved color of each series, in spec order. */
  colors: readonly string[];
  /** Formats a value with the active locale. */
  formatValue(value: number): string;
  /** Formats numeric x values (for example dates); defaults to `formatValue`. */
  formatX?(value: number): string;
  /** Formats volume values; defaults to the locale number formatter. */
  formatVolume?(value: number): string;
  /** Formats percentage values already expressed in percentage points. */
  formatPercent?(value: number): string;
}

/** One formatted field in a renderer-provided tooltip. */
export interface ChartHitDetail {
  /** Semantic id such as `open`, `high`, `low`, `close`, `change` or `volume`. */
  id: string;
  /** Localized label supplied by the renderer. */
  label: string;
  /** Value formatted with the active locale formatters. */
  value: string;
}

/** A datum under the pointer. */
export interface ChartHit {
  /** Series index in the spec when the datum belongs to a series. */
  series?: number;
  /** Point or category index inside the series. */
  index: number;
  /** Data-space x value of the hit point. */
  dataX?: number;
  value: number;
  /** Share of the relevant total, in the 0–1 range, when meaningful. */
  share?: number;
  /** Position in frame coordinates. */
  x: number;
  y: number;
  /** Structured fields for a multi-field tooltip, localized by the host. */
  details?: readonly ChartHitDetail[];
  /** Non-color direction cue shown as a glyph in the tooltip. */
  direction?: 'up' | 'down' | 'neutral';
}

/** One legend entry. */
export interface ChartLegendItem {
  id: string;
  label: string;
  /** Overrides the palette color when the renderer needs it. */
  color?: string;
  /** Swatch opacity in the 0–1 range; used by sequential scales. */
  opacity?: number;
  pattern?: ChartPattern;
}

/** Header of a structured accessible table column. */
export type ChartTableColumn =
  | { kind: 'value'; series: number }
  | { kind: 'share' }
  | { kind: 'text'; id: string; label?: string };

/** Cell of a structured accessible table. Contains data references, not text. */
export type ChartTableCell =
  | { kind: 'value'; series: number; index: number }
  | { kind: 'share'; share: number }
  | { kind: 'total'; value: number }
  | { kind: 'text'; text: string }
  | { kind: 'blank' };

/** One category row of a structured accessible table. */
export interface ChartTableRow {
  category: number;
  /** Optional explicit row header; overrides the category lookup. */
  header?: string;
  cells: readonly ChartTableCell[];
}

/**
 * Structured table model returned by a renderer.
 *
 * Labels and numbers are resolved by the host with the active locale and the
 * data table stays the accessible source of truth.
 */
export interface ChartTableModel {
  columns: readonly ChartTableColumn[];
  rows: readonly ChartTableRow[];
  /** Optional total row, one cell per column. */
  footer?: readonly ChartTableCell[];
  /** Optional row-header column; defaults to the localized Category header. */
  rowHeader?: { id: string; label?: string };
  /** Optional footer row header; defaults to the localized Total label. */
  footerHeader?: { id: string; label?: string };
}

/**
 * A chart type. Renderers are pure: `layout` must depend only on its arguments
 * so the server render and the client render produce the same geometry.
 */
export interface ChartRenderer {
  /** Renderer id used by the `type` attribute. */
  id: string;
  /** Higher values win when several renderers share an id. */
  priority?: number;
  /** Axis model: default `xy`. `matrix` is a categorical grid of series rows. */
  axes?: 'xy' | 'polar' | 'matrix' | 'none';
  /** Optional plot inset; overrides the default padding of the axis model. */
  padding?: ChartPadding;
  /** Whether this renderer can plot the spec. Defaults to `true`. */
  test?(spec: ChartSpec): boolean;
  /** Optional value-axis domain override, including zero-inclusion policy. */
  valueDomain?(spec: ChartSpec): ChartDomain | undefined;
  /** Optional numeric x-axis domain override. */
  xDomain?(spec: ChartSpec): ChartDomain | undefined;
  /** Pure geometry for the given spec. */
  layout(context: ChartRenderContext): ChartGeometry;
  /** Optional pointer probe used by the tooltip. */
  hitTest?(
    context: ChartRenderContext,
    geometry: ChartGeometry,
    x: number,
    y: number,
  ): ChartHit | null;
  /** Optional legend model; defaults to one entry per series. */
  legend?(context: ChartRenderContext): readonly ChartLegendItem[];
  /** Optional default accessible description, already localized with `msg()`. */
  description?(context: ChartRenderContext): string | undefined;
  /** Optional structured accessible table; falls back to the generic table. */
  table?(context: ChartRenderContext): ChartTableModel | undefined;
}

const globalRenderers = new Map<string, ChartRenderer>();
const rendererListeners = new Set<() => void>();

function notifyRendererListeners(): void {
  for (const listener of rendererListeners) listener();
}

/**
 * Subscribes to registry changes so an element can re-render when a renderer is
 * registered or removed after it has rendered. Returns a disposer.
 */
export function subscribeChartRenderers(listener: () => void): () => void {
  rendererListeners.add(listener);
  return () => {
    rendererListeners.delete(listener);
  };
}

/**
 * Registers a chart renderer for every `lm-chart` instance.
 *
 * Importing a renderer module never registers it: the application calls this
 * function during startup. A later registration with the same id replaces the
 * previous one. Returns a disposer that removes this exact renderer.
 */
export function registerChartRenderer(renderer: ChartRenderer): () => void {
  globalRenderers.set(renderer.id, renderer);
  notifyRendererListeners();
  return () => {
    if (globalRenderers.get(renderer.id) === renderer) {
      globalRenderers.delete(renderer.id);
      notifyRendererListeners();
    }
  };
}

/** Removes a globally registered renderer by id. */
export function unregisterChartRenderer(id: string): boolean {
  const removed = globalRenderers.delete(id);
  if (removed) notifyRendererListeners();
  return removed;
}

/** Globally registered renderers sorted by priority, highest first. */
export function getChartRenderers(): readonly ChartRenderer[] {
  return [...globalRenderers.values()].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
}

/** Finds the renderer for a type, preferring instance renderers. */
export function resolveChartRenderer(
  type: string,
  spec: ChartSpec,
  instanceRenderers: readonly ChartRenderer[] = [],
): ChartRenderer | undefined {
  const candidates = [...instanceRenderers, ...getChartRenderers()].sort(
    (a, b) => (b.priority ?? 0) - (a.priority ?? 0),
  );
  return candidates.find(
    (renderer) => renderer.id === type && (renderer.test ? renderer.test(spec) : true),
  );
}
