import { describe, expect, it } from 'vitest';
import { bandScaleFactory, linearScaleFactory, niceDomain } from './chart-scale.js';
import type {
  ChartGeometry,
  ChartMark,
  ChartRenderContext,
  ChartRenderer,
} from './chart-renderer.js';
import type { ChartFrame, ChartSpec } from './chart-model.js';
import { areaChartRenderer, barChartRenderer, lineChartRenderer } from './renderers/xy/index.js';
import { donutChartRenderer, pieChartRenderer } from './renderers/polar/index.js';
import { heatmapChartRenderer } from './renderers/heatmap/index.js';
import { choroplethChartRenderer } from './renderers/choropleth/index.js';
import { bentoChartRenderer } from './renderers/bento/index.js';
import { radarChartRenderer } from './renderers/radar/index.js';
import { equirectangularProjection, mercatorProjection } from './projections/index.js';

const FRAME: ChartFrame = {
  width: 720,
  height: 360,
  plot: { x: 56, y: 16, width: 644, height: 300 },
};

const RENDERERS: ChartRenderer[] = [
  lineChartRenderer,
  areaChartRenderer,
  barChartRenderer,
  pieChartRenderer,
  donutChartRenderer,
  heatmapChartRenderer,
  choroplethChartRenderer,
  bentoChartRenderer,
  radarChartRenderer,
];

function context(spec: ChartSpec, renderer: ChartRenderer): ChartRenderContext {
  const values = spec.series.flatMap((series) =>
    (series.points ?? []).map((point) => point.y).concat(series.values ?? []),
  );
  const max = Math.max(0, ...values);
  const [domainMin, domainMax] = niceDomain(0, max || 1);
  return {
    spec,
    frame: FRAME,
    scales:
      renderer.axes === 'polar'
        ? {}
        : {
            x: bandScaleFactory({
              count: spec.categories?.length ?? 1,
              range: [FRAME.plot.x, FRAME.plot.x + FRAME.plot.width],
            }),
            y: linearScaleFactory({
              domain: [domainMin, domainMax],
              range: [FRAME.plot.y + FRAME.plot.height, FRAME.plot.y],
            }),
          },
    colors: ['var(--lm-color-chart-1)', 'var(--lm-color-chart-2)'],
    formatValue: (value) => String(value),
  };
}

const CATEGORICAL: ChartSpec = {
  type: 'bar',
  categories: ['Q1', 'Q2', 'Q3', 'Q4'],
  series: [
    { id: 'a', label: 'Alpha', values: [12, 18, 9, 24] },
    { id: 'b', label: 'Beta', values: [7, 14, 21, 11] },
  ],
};

const NUMERIC: ChartSpec = {
  type: 'line',
  series: [
    {
      id: 'a',
      label: 'Alpha',
      points: [
        { x: 0, y: 3 },
        { x: 2, y: -4 },
        { x: 5, y: 8 },
      ],
    },
  ],
};

function specFor(renderer: ChartRenderer, base: ChartSpec): ChartSpec {
  return { ...base, type: renderer.id };
}

function numbers(value: unknown, found: number[] = []): number[] {
  if (typeof value === 'number') found.push(value);
  else if (Array.isArray(value)) for (const entry of value) numbers(entry, found);
  else if (value && typeof value === 'object') {
    for (const entry of Object.values(value)) numbers(entry, found);
  }
  return found;
}

function coordinates(mark: ChartMark): number[] {
  if (mark.kind === 'path') {
    return (mark.d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  }
  return numbers(mark);
}

describe.each(RENDERERS)('$id renderer contract', (renderer) => {
  const spec = specFor(renderer, renderer.axes === 'polar' ? CATEGORICAL : CATEGORICAL);

  it('is deterministic', () => {
    const ctx = context(spec, renderer);
    expect(renderer.layout(ctx)).toEqual(renderer.layout(ctx));
  });

  it('never emits non-finite numbers', () => {
    for (const input of [spec, NUMERIC, { ...spec, series: [] }]) {
      const geometry = renderer.layout(context(specFor(renderer, input), renderer));
      for (const value of numbers(geometry)) expect(Number.isFinite(value)).toBe(true);
    }
  });

  it('keeps marks inside the plot', () => {
    const geometry = renderer.layout(context(spec, renderer));
    const { plot } = FRAME;
    const inside = (value: number, from: number, size: number): void => {
      expect(value).toBeGreaterThanOrEqual(from - 1);
      expect(value).toBeLessThanOrEqual(from + size + 1);
    };
    for (const mark of geometry.marks) {
      if (mark.kind === 'arc') {
        expect(mark.outerRadius).toBeLessThanOrEqual(Math.min(plot.width, plot.height) / 2 + 0.01);
        expect(mark.innerRadius).toBeGreaterThanOrEqual(0);
        expect(mark.endAngle).toBeGreaterThan(mark.startAngle);
        continue;
      }
      if (mark.kind === 'rect') {
        inside(mark.x, plot.x, plot.width);
        inside(mark.x + mark.width, plot.x, plot.width);
        inside(mark.y, plot.y, plot.height);
        inside(mark.y + mark.height, plot.y, plot.height);
        continue;
      }
      if (mark.kind === 'circle') {
        inside(mark.cx, plot.x, plot.width);
        inside(mark.cy, plot.y, plot.height);
        continue;
      }
      const values = coordinates(mark);
      values.forEach((value, index) => {
        if (index % 2 === 0) inside(value, plot.x, plot.width);
        else inside(value, plot.y, plot.height);
      });
    }
  });

  it('does not throw without data', () => {
    const empty = renderer.layout(context({ ...spec, series: [], categories: [] }, renderer));
    expect(empty.marks).toEqual([]);
  });

  it('exposes no text in the geometry', () => {
    const geometry = renderer.layout(context(spec, renderer));
    for (const mark of geometry.marks) {
      for (const [key, value] of Object.entries(mark)) {
        // `d` is SVG geometry and `fill`/`stroke` are CSS colors, never user content.
        if (key === 'kind' || key === 'd' || key === 'fill' || key === 'stroke') continue;
        expect(typeof value).not.toBe('string');
      }
    }
    for (const label of geometry.labels ?? []) {
      for (const [key, value] of Object.entries(label)) {
        // `kind`, `align` and `baseline` are enums; text is resolved by the host.
        if (key === 'kind' || key === 'align' || key === 'baseline') continue;
        expect(typeof value).not.toBe('string');
      }
    }
  });

  it('returns null outside the data area', () => {
    if (!renderer.hitTest) return;
    const ctx = context(spec, renderer);
    const geometry: ChartGeometry = renderer.layout(ctx);
    expect(renderer.hitTest(ctx, geometry, -500, -500)).toBeNull();
  });
});

describe('bar hit testing', () => {
  it('positions sparse categorical bars by category index and keeps original values', () => {
    const spec: ChartSpec = {
      type: 'bar',
      categories: ['A', 'B', 'C'],
      series: [{ label: 'S', values: [10, Number.NaN, 30] }],
    };
    const ctx = context(spec, barChartRenderer);
    const geometry = barChartRenderer.layout(ctx);
    expect(geometry.marks).toHaveLength(2);
    const second = geometry.marks[1];
    expect(second?.kind).toBe('rect');
    if (second?.kind !== 'rect') return;
    const hit =
      barChartRenderer.hitTest?.(
        ctx,
        geometry,
        second.x + second.width / 2,
        second.y + second.height / 2,
      ) ?? null;
    expect(hit).toMatchObject({ series: 0, index: 1, dataX: 2, value: 30 });
  });
});

describe('xy hit testing', () => {
  it('finds the nearest point', () => {
    const renderer = lineChartRenderer;
    const ctx = context(specFor(renderer, NUMERIC), renderer);
    const geometry = renderer.layout(ctx);
    const path = geometry.marks[0];
    expect(path?.kind).toBe('path');
    const values = path?.kind === 'path' ? coordinates(path) : [];
    const hit = renderer.hitTest?.(ctx, geometry, values[0] ?? 0, values[1] ?? 0) ?? null;
    expect(hit).not.toBeNull();
    expect(hit?.value).toBeTypeOf('number');
  });

  it('returns original values for stacked and percent bars', () => {
    for (const stack of ['stacked', 'percent'] as const) {
      const spec: ChartSpec = { ...CATEGORICAL, stack };
      const ctx = context(specFor(barChartRenderer, spec), barChartRenderer);
      const geometry = barChartRenderer.layout(ctx);
      // Marks are grouped by series: four categories, then the second series.
      const mark = geometry.marks[4];
      expect(mark?.kind).toBe('rect');
      if (mark?.kind !== 'rect') continue;
      const hit =
        barChartRenderer.hitTest?.(
          ctx,
          geometry,
          mark.x + mark.width / 2,
          mark.y + mark.height / 2,
        ) ?? null;
      expect(hit).toMatchObject({ series: 1, index: 0, value: 7 });
    }
  });

  it('returns original values for mixed-sign stacks', () => {
    const spec: ChartSpec = {
      type: 'bar',
      stack: 'stacked',
      categories: ['Q1', 'Q2'],
      series: [
        { label: 'A', values: [10, -10] },
        { label: 'B', values: [-4, 6] },
        { label: 'C', values: [-5, 7] },
      ],
    };
    const ctx = context(specFor(barChartRenderer, spec), barChartRenderer);
    const geometry = barChartRenderer.layout(ctx);
    const mark = geometry.marks[4];
    expect(mark?.kind).toBe('rect');
    if (mark?.kind !== 'rect') return;
    const hit =
      barChartRenderer.hitTest?.(
        ctx,
        geometry,
        mark.x + mark.width / 2,
        mark.y + mark.height / 2,
      ) ?? null;
    expect(hit).toMatchObject({ series: 2, index: 0, value: -5 });
  });

  it('returns original values for stacked line hits', () => {
    for (const stack of ['stacked', 'percent'] as const) {
      const spec: ChartSpec = { ...CATEGORICAL, stack };
      const ctx = context(specFor(lineChartRenderer, spec), lineChartRenderer);
      const geometry = lineChartRenderer.layout(ctx);
      const path = geometry.marks[1];
      expect(path?.kind).toBe('path');
      if (path?.kind !== 'path') continue;
      const values = coordinates(path);
      const hit =
        lineChartRenderer.hitTest?.(ctx, geometry, values[0] ?? 0, values[1] ?? 0) ?? null;
      expect(hit).toMatchObject({ series: 1, index: 0, value: 7 });
    }
  });

  it('finds a bar by its box', () => {
    const renderer = barChartRenderer;
    const ctx = context(specFor(renderer, CATEGORICAL), renderer);
    const geometry = renderer.layout(ctx);
    const first = geometry.marks[0];
    expect(first?.kind).toBe('rect');
    if (first?.kind !== 'rect') return;
    const hit = renderer.hitTest?.(ctx, geometry, first.x + first.width / 2, first.y + 1) ?? null;
    expect(hit?.series).toBe(0);
  });
});

describe('polar renderers', () => {
  it('splits the circle proportionally and labels the legend with percentages', () => {
    const ctx = context(specFor(pieChartRenderer, CATEGORICAL), pieChartRenderer);
    const geometry = pieChartRenderer.layout(ctx);
    expect(geometry.marks).toHaveLength(4);
    const legend = pieChartRenderer.legend?.(ctx) ?? [];
    expect(legend).toHaveLength(4);
    expect(legend[0]?.label).toContain('%');
  });

  it('uses matching per-slice colors for marks and legend entries', () => {
    const ctx = context(specFor(pieChartRenderer, CATEGORICAL), pieChartRenderer);
    const geometry = pieChartRenderer.layout(ctx);
    const legend = pieChartRenderer.legend?.(ctx) ?? [];
    expect(geometry.marks.map((mark) => (mark.kind === 'arc' ? mark.fill : null))).toEqual(
      legend.map((item) => item.color),
    );
    expect(new Set(legend.map((item) => item.color)).size).toBeGreaterThan(1);
  });

  it('keeps sparse categorical pie labels aligned with their categories', () => {
    const spec: ChartSpec = {
      type: 'pie',
      categories: ['A', 'B', 'C'],
      series: [{ label: 'S', values: [10, Number.NaN, 30] }],
    };
    const ctx = context(specFor(pieChartRenderer, spec), pieChartRenderer);
    const legend = pieChartRenderer.legend?.(ctx) ?? [];
    expect(legend.map((item) => item.label.split(' · ')[0])).toEqual(['A', 'C']);
  });

  it('keeps the donut hole empty', () => {
    const ctx = context(specFor(donutChartRenderer, CATEGORICAL), donutChartRenderer);
    const geometry = donutChartRenderer.layout(ctx);
    const center = {
      x: FRAME.plot.x + FRAME.plot.width / 2,
      y: FRAME.plot.y + FRAME.plot.height / 2,
    };
    expect(donutChartRenderer.hitTest?.(ctx, geometry, center.x, center.y)).toBeNull();
    expect(pieChartRenderer.hitTest?.(ctx, geometry, center.x, center.y)).not.toBeNull();
  });
});

describe('heatmap renderer', () => {
  it('maps every categorical value to an opacity in range', () => {
    const ctx = context(specFor(heatmapChartRenderer, CATEGORICAL), heatmapChartRenderer);
    const geometry = heatmapChartRenderer.layout(ctx);
    expect(geometry.marks).toHaveLength(8);
    for (const mark of geometry.marks) {
      expect(mark.kind).toBe('rect');
      if (mark.kind !== 'rect') continue;
      expect(mark.opacity).toBeGreaterThanOrEqual(0.12);
      expect(mark.opacity).toBeLessThanOrEqual(1);
    }
  });

  it('returns the original signed value from pie hits', () => {
    const spec: ChartSpec = {
      type: 'pie',
      categories: ['A', 'B'],
      series: [{ label: 'S', values: [-3, 1] }],
    };
    const ctx = context(specFor(pieChartRenderer, spec), pieChartRenderer);
    const geometry = pieChartRenderer.layout(ctx);
    const arc = geometry.marks[0];
    expect(arc?.kind).toBe('arc');
    if (arc?.kind !== 'arc') return;
    const angle = (arc.startAngle + arc.endAngle) / 2;
    const radius = (arc.innerRadius + arc.outerRadius) / 2;
    const x = arc.cx + Math.cos(angle) * radius;
    const y = arc.cy + Math.sin(angle) * radius;
    expect(pieChartRenderer.hitTest?.(ctx, geometry, x, y)).toMatchObject({
      series: 0,
      index: 0,
      value: -3,
    });
  });

  it('builds a sequential scale legend', () => {
    const ctx = context(specFor(heatmapChartRenderer, CATEGORICAL), heatmapChartRenderer);
    const legend = heatmapChartRenderer.legend?.(ctx) ?? [];
    expect(legend).toHaveLength(4);
    const opacities = legend.map((item) => item.opacity ?? 0);
    expect(opacities).toEqual([...opacities].sort((a, b) => a - b));
  });

  it('finds the cell under the pointer', () => {
    const ctx = context(specFor(heatmapChartRenderer, CATEGORICAL), heatmapChartRenderer);
    const geometry = heatmapChartRenderer.layout(ctx);
    const first = geometry.marks[0];
    expect(first?.kind).toBe('rect');
    if (first?.kind !== 'rect') return;
    const hit =
      heatmapChartRenderer.hitTest?.(
        ctx,
        geometry,
        first.x + first.width / 2,
        first.y + first.height / 2,
      ) ?? null;
    expect(hit).toMatchObject({ series: 0, index: 0, value: 12 });
  });
});

const GEO_SPEC: ChartSpec = {
  type: 'choropleth',
  categories: ['a', 'b'],
  series: [{ id: 'value', label: 'Value', values: [10, 20] }],
  geo: {
    projection: equirectangularProjection,
    features: [
      {
        id: 'a',
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
              [0, 0],
            ],
          ],
        },
      },
      {
        id: 'b',
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [1, 0],
              [2, 0],
              [2, 1],
              [1, 1],
              [1, 0],
            ],
          ],
        },
      },
    ],
  },
};

describe('choropleth renderer', () => {
  it('requires geographic features and a projection', () => {
    expect(choroplethChartRenderer.test?.(CATEGORICAL)).toBe(false);
    const noProjection = {
      ...GEO_SPEC,
      geo: { ...GEO_SPEC.geo!, projection: undefined },
    } as unknown as ChartSpec;
    expect(choroplethChartRenderer.test?.(noProjection)).toBe(false);
    expect(choroplethChartRenderer.test?.(GEO_SPEC)).toBe(true);
  });

  it('draws one closed path per feature with sequential opacity', () => {
    const ctx = context(GEO_SPEC, choroplethChartRenderer);
    const geometry = choroplethChartRenderer.layout(ctx);
    expect(geometry.marks).toHaveLength(2);
    const opacities = geometry.marks.map((mark) => (mark.kind === 'path' ? mark.opacity : null));
    expect(opacities).toEqual([0.12, 1]);
    for (const mark of geometry.marks) {
      expect(mark.kind).toBe('path');
      if (mark.kind !== 'path') continue;
      expect(mark.closed).toBe(true);
      expect(mark.d).toContain('Z');
    }
  });

  it('finds the region under the pointer', () => {
    const ctx = context(GEO_SPEC, choroplethChartRenderer);
    const geometry = choroplethChartRenderer.layout(ctx);
    const x = FRAME.plot.x + FRAME.plot.width * 0.25;
    const y = FRAME.plot.y + FRAME.plot.height / 2;
    expect(choroplethChartRenderer.hitTest?.(ctx, geometry, x, y)).toMatchObject({
      series: 0,
      index: 0,
      value: 10,
    });
    expect(choroplethChartRenderer.hitTest?.(ctx, geometry, -500, -500)).toBeNull();
  });

  it('returns original values for stacked line hits with mixed signs', () => {
    const spec: ChartSpec = {
      type: 'line',
      stack: 'stacked',
      categories: ['Q1', 'Q2'],
      series: [
        { label: 'A', values: [10, -10] },
        { label: 'B', values: [-4, 6] },
        { label: 'C', values: [-5, 7] },
      ],
    };
    const ctx = context(specFor(lineChartRenderer, spec), lineChartRenderer);
    const geometry = lineChartRenderer.layout(ctx);
    const path = geometry.marks[2];
    expect(path?.kind).toBe('path');
    if (path?.kind !== 'path') return;
    const values = coordinates(path);
    const hit = lineChartRenderer.hitTest?.(ctx, geometry, values[0] ?? 0, values[1] ?? 0) ?? null;
    expect(hit).toMatchObject({ series: 2, index: 0, value: -5 });
  });

  it('builds a sequential legend and supports mercator', () => {
    const ctx = context(GEO_SPEC, choroplethChartRenderer);
    expect(choroplethChartRenderer.legend?.(ctx)).toHaveLength(4);
    const projected = mercatorProjection.project(0, 60);
    expect(projected[1]).not.toBe(60);
    expect(mercatorProjection.project(0, 0)[0]).toBe(0);
    expect(mercatorProjection.project(0, 0)[1]).toBeCloseTo(0);
    expect(mercatorProjection.project(180, 0)[0]).toBeCloseTo(Math.PI);
    expect(equirectangularProjection.project(10, 20)).toEqual([10, 20]);
  });
});
