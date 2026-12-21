import { describe, expect, it } from 'vitest';
import type { ChartFrame, ChartSpec } from '../../chart-model.js';
import type { ChartRenderContext } from '../../chart-renderer.js';
import { bentoChartRenderer } from './index.js';

const FRAME: ChartFrame = {
  width: 720,
  height: 360,
  plot: { x: 8, y: 8, width: 704, height: 344 },
};

const COLORS = [
  'var(--lm-color-chart-1)',
  'var(--lm-color-chart-2)',
  'var(--lm-color-chart-3)',
  'var(--lm-color-chart-4)',
  'var(--lm-color-chart-5)',
  'var(--lm-color-chart-6)',
];

function context(spec: ChartSpec): ChartRenderContext {
  return {
    spec,
    frame: FRAME,
    scales: {},
    colors: COLORS,
    formatValue: (value) => String(value),
  };
}

const BENTO: ChartSpec = {
  type: 'bento',
  categories: ['Catalog', 'API', 'Search', 'Storage', 'Other'],
  series: [{ id: 'usage', label: 'Usage', values: [50, 12.5, 12.5, 12.5, 12.5] }],
};

describe('bento renderer', () => {
  it('is deterministic', () => {
    const ctx = context(BENTO);
    expect(bentoChartRenderer.layout(ctx)).toEqual(bentoChartRenderer.layout(ctx));
  });

  it('packs positive values into proportional tiles', () => {
    const ctx = context(BENTO);
    const geometry = bentoChartRenderer.layout(ctx);
    const marks = geometry.marks;
    expect(marks).toHaveLength(5);
    const total = 100;
    const plotArea = FRAME.plot.width * FRAME.plot.height;
    const expected = [...BENTO.series[0]!.values!].sort((a, b) => b - a);
    marks.forEach((mark, index) => {
      expect(mark.kind).toBe('rect');
      if (mark.kind !== 'rect') return;
      expect(Number.isFinite(mark.x)).toBe(true);
      expect(Number.isFinite(mark.y)).toBe(true);
      expect(mark.width).toBeGreaterThan(0);
      expect(mark.height).toBeGreaterThan(0);
      // Visual gap insets the proportional logical cell slightly.
      expect((mark.width * mark.height) / plotArea).toBeCloseTo((expected[index] ?? 0) / total, 1);
      expect(mark.radius).toBeGreaterThanOrEqual(0);
    });
  });

  it('fills a single tile and reports a full share', () => {
    const ctx = context({
      type: 'bento',
      categories: ['Only'],
      series: [{ label: 'Usage', values: [12] }],
    });
    const geometry = bentoChartRenderer.layout(ctx);
    expect(geometry.marks).toHaveLength(1);
    const mark = geometry.marks[0];
    expect(mark?.kind).toBe('rect');
    if (mark?.kind !== 'rect') return;
    expect(mark.width).toBeCloseTo(FRAME.plot.width - 3, 0);
    expect(mark.height).toBeCloseTo(FRAME.plot.height - 3, 0);
    const hit = bentoChartRenderer.hitTest?.(
      ctx,
      geometry,
      FRAME.plot.x + FRAME.plot.width / 2,
      FRAME.plot.y + FRAME.plot.height / 2,
    );
    expect(hit).toMatchObject({ index: 0, dataX: 0, value: 12 });
    expect(hit?.share).toBeCloseTo(1, 5);
    expect(hit?.series).toBeUndefined();
  });

  it('hits the logical cell and returns its category, value and share', () => {
    const ctx = context(BENTO);
    const geometry = bentoChartRenderer.layout(ctx);
    for (const mark of geometry.marks) {
      if (mark.kind !== 'rect') continue;
      const x = mark.x + mark.width / 2;
      const y = mark.y + mark.height / 2;
      const hit = bentoChartRenderer.hitTest?.(ctx, geometry, x, y) ?? null;
      expect(hit).not.toBeNull();
      expect(BENTO.categories?.[hit?.index ?? -1]).toBeDefined();
      expect(hit?.share).toBeGreaterThan(0);
      expect(hit?.share).toBeLessThan(1);
    }
    expect(bentoChartRenderer.hitTest?.(ctx, geometry, -10, -10)).toBeNull();
  });

  it('ignores non-positive and missing values for geometry while keeping the table raw', () => {
    const spec: ChartSpec = {
      type: 'bento',
      categories: ['Negative', 'Missing', 'Zero', 'Valid'],
      series: [{ id: 'usage', label: 'Usage', values: [-5, Number.NaN, 0, 20] }],
    };
    const ctx = context(spec);
    const geometry = bentoChartRenderer.layout(ctx);
    expect(geometry.marks).toHaveLength(1);
    const table = bentoChartRenderer.table?.(ctx);
    expect(table?.rows).toHaveLength(4);
    expect(table?.rows[0]?.cells).toEqual([
      { kind: 'value', series: 0, index: 0 },
      { kind: 'blank' },
    ]);
    expect(table?.rows[1]?.cells).toEqual([{ kind: 'blank' }, { kind: 'blank' }]);
    expect(table?.rows[2]?.cells).toEqual([
      { kind: 'value', series: 0, index: 2 },
      { kind: 'blank' },
    ]);
    expect(table?.rows[3]?.cells).toEqual([
      { kind: 'value', series: 0, index: 3 },
      { kind: 'share', share: 1 },
    ]);
    expect(table?.footer).toEqual([
      { kind: 'total', value: 20 },
      { kind: 'share', share: 1 },
    ]);
  });

  it('omits geometry when no value is positive', () => {
    const ctx = context({
      type: 'bento',
      categories: ['A', 'B'],
      series: [{ label: 'Usage', values: [0, -2] }],
    });
    const geometry = bentoChartRenderer.layout(ctx);
    expect(geometry.marks).toEqual([]);
    expect(geometry.labels ?? []).toEqual([]);
    expect(bentoChartRenderer.legend?.(ctx)).toEqual([]);
    const table = bentoChartRenderer.table?.(ctx);
    expect(table?.rows).toEqual([
      {
        category: 0,
        cells: [
          { kind: 'value', series: 0, index: 0 },
          { kind: 'blank' },
        ],
      },
      {
        category: 1,
        cells: [
          { kind: 'value', series: 0, index: 1 },
          { kind: 'blank' },
        ],
      },
    ]);
    expect(table?.footer).toEqual([{ kind: 'total', value: 0 }, { kind: 'blank' }]);
  });

  it('ignores out-of-range and duplicate points when computing totals and shares', () => {
    const ctx = context({
      type: 'bento',
      categories: ['A', 'B'],
      series: [
        {
          id: 'usage',
          label: 'Usage',
          points: [
            { x: 0, y: 10 },
            { x: 1, y: 10 },
            { x: 0, y: 10 },
            { x: 2, y: 100 },
            { x: -1, y: 50 },
          ],
        },
      ],
    });
    const geometry = bentoChartRenderer.layout(ctx);
    expect(geometry.marks).toHaveLength(2);
    const table = bentoChartRenderer.table?.(ctx);
    expect(table?.rows).toEqual([
      {
        category: 0,
        cells: [
          { kind: 'value', series: 0, index: 0 },
          { kind: 'share', share: 0.5 },
        ],
      },
      {
        category: 1,
        cells: [
          { kind: 'value', series: 0, index: 1 },
          { kind: 'share', share: 0.5 },
        ],
      },
    ]);
    expect(table?.footer).toEqual([
      { kind: 'total', value: 20 },
      { kind: 'share', share: 1 },
    ]);
  });

  it('uses matching colors for marks and legend entries', () => {
    const ctx = context(BENTO);
    const geometry = bentoChartRenderer.layout(ctx);
    const legend = bentoChartRenderer.legend?.(ctx) ?? [];
    expect(legend).toHaveLength(5);
    expect(legend.map((item) => item.label)).toEqual(BENTO.categories);
    expect(geometry.marks.map((mark) => (mark.kind === 'rect' ? mark.fill : undefined))).toEqual(
      legend.map((item) => item.color),
    );
  });

  it('builds a structured table with value, share and total', () => {
    const ctx = context(BENTO);
    const table = bentoChartRenderer.table?.(ctx);
    expect(table).toBeDefined();
    expect(table?.columns).toEqual([{ kind: 'value', series: 0 }, { kind: 'share' }]);
    expect(table?.rows).toHaveLength(5);
    expect(table?.rows[0]).toEqual({
      category: 0,
      cells: [
        { kind: 'value', series: 0, index: 0 },
        { kind: 'share', share: 0.5 },
      ],
    });
    expect(table?.footer).toEqual([
      { kind: 'total', value: 100 },
      { kind: 'share', share: 1 },
    ]);
  });

  it('emits labels only for tiles large enough and without text', () => {
    const ctx = context(BENTO);
    const geometry = bentoChartRenderer.layout(ctx);
    const labels = geometry.labels ?? [];
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) {
      expect(['category', 'value', 'share']).toContain(label.kind);
      expect(label.category).toBeGreaterThanOrEqual(0);
      expect(label.box.width).toBeGreaterThan(0);
      expect(label.box.height).toBeGreaterThan(0);
      for (const [key, value] of Object.entries(label)) {
        if (key === 'kind' || key === 'align' || key === 'baseline') continue;
        expect(typeof value).not.toBe('string');
      }
    }
    expect(labels.some((label) => label.kind === 'category')).toBe(true);
    expect(labels.some((label) => label.kind === 'share')).toBe(true);

    const crowded = context({
      type: 'bento',
      categories: Array.from({ length: 80 }, (_, index) => `Item ${index}`),
      series: [{ label: 'Usage', values: Array.from({ length: 80 }, () => 1) }],
    });
    const crowdedLabels = bentoChartRenderer.layout(crowded).labels ?? [];
    expect(crowdedLabels.length).toBeLessThan(160);
  });

  it('provides an accessible description', () => {
    expect(bentoChartRenderer.description?.(context(BENTO))).toContain('area');
  });
});
