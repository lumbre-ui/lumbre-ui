import { describe, expect, it } from 'vitest';
import type { ChartFrame, ChartSpec } from '../../chart-model.js';
import type { ChartRenderContext } from '../../chart-renderer.js';
import { createRadarChartRenderer, radarChartRenderer } from './index.js';

const FRAME: ChartFrame = {
  width: 720,
  height: 360,
  plot: { x: 88, y: 34, width: 544, height: 292 },
};

const CATEGORIES = ['Speed', 'Reliability', 'Cost', 'Comfort', 'Safety'];

const SPEC: ChartSpec = {
  type: 'radar',
  categories: CATEGORIES,
  series: [
    { id: 'alpha', label: 'Alpha', values: [80, 60, 90, 70, 50] },
    { id: 'beta', label: 'Beta', values: [60, 85, 55, 75, 95] },
  ],
};

function context(spec: ChartSpec): ChartRenderContext {
  return {
    spec,
    frame: FRAME,
    scales: {},
    colors: ['var(--lm-color-chart-1)', 'var(--lm-color-chart-2)'],
    formatValue: (value) => String(value),
  };
}

describe('radar renderer', () => {
  it('is deterministic', () => {
    const ctx = context(SPEC);
    expect(radarChartRenderer.layout(ctx)).toEqual(radarChartRenderer.layout(ctx));
  });

  it('draws grid rings, spokes, polygons, outlines and vertices', () => {
    const ctx = context(SPEC);
    const geometry = radarChartRenderer.layout(ctx);
    expect(geometry.marks).toHaveLength(23);
    const lines = geometry.marks.filter((mark) => mark.kind === 'path');
    expect(lines.filter((mark) => mark.kind === 'path' && mark.closed)).toHaveLength(2);
    expect(lines.filter((mark) => mark.kind === 'path' && !mark.closed)).toHaveLength(11);
    expect(
      lines.filter(
        (mark) => mark.kind === 'path' && mark.stroke === 'var(--lm-chart-grid, #dfe3ea)',
      ),
    ).toHaveLength(9);
    expect(geometry.marks.filter((mark) => mark.kind === 'circle')).toHaveLength(10);
    for (const mark of geometry.marks) {
      if (mark.kind === 'path') expect(mark.d.length).toBeGreaterThan(0);
    }
  });

  it('maps the first axis to the top and wraps values into the radial domain', () => {
    const ctx = context({
      type: 'radar',
      categories: CATEGORIES,
      yMin: 0,
      yMax: 100,
      series: [{ id: 'alpha', label: 'Alpha', values: [100, 0, 50, 10, 25] }],
    });
    const geometry = radarChartRenderer.layout(ctx);
    const vertices = geometry.marks.filter((mark) => mark.kind === 'circle');
    expect(vertices).toHaveLength(5);
    const first = vertices[0];
    if (first?.kind !== 'circle') return;
    // 100 on the top axis sits at radius 146 above the center (360, 180).
    expect(first.cx).toBeCloseTo(360, 1);
    expect(first.cy).toBeCloseTo(34, 1);
    const second = vertices[1];
    if (second?.kind !== 'circle') return;
    // 0 sits at the center.
    expect(second.cx).toBeCloseTo(360, 0);
    expect(second.cy).toBeCloseTo(180, 0);
  });

  it('clamps values below yMin to the center and honors yMin/yMax', () => {
    const ctx = context({
      type: 'radar',
      categories: ['A', 'B', 'C'],
      yMin: 20,
      yMax: 100,
      series: [{ label: 'Alpha', values: [10, 100, 60] }],
    });
    const geometry = radarChartRenderer.layout(ctx);
    const vertices = geometry.marks.filter((mark) => mark.kind === 'circle');
    expect(vertices).toHaveLength(3);
    const first = vertices[0];
    if (first?.kind !== 'circle') return;
    expect(first.cx).toBeCloseTo(360, 0);
    expect(first.cy).toBeCloseTo(180, 0);
    const labels = geometry.labels ?? [];
    expect(labels.filter((label) => label.kind === 'value').map((label) => label.value)).toEqual([
      40, 60, 80, 100,
    ]);
  });

  it('omits missing or non-finite vertices and skips polygons with fewer than three points', () => {
    const ctx = context({
      type: 'radar',
      categories: CATEGORIES,
      series: [
        { id: 'partial', label: 'Partial', values: [10, Number.NaN, 20, 30, 40] },
        { id: 'short', label: 'Short', values: [10, 20, Number.NaN, Number.NaN, Number.NaN] },
      ],
    });
    const geometry = radarChartRenderer.layout(ctx);
    expect(geometry.marks.filter((mark) => mark.kind === 'circle')).toHaveLength(4);
    expect(
      geometry.marks.filter((mark) => mark.kind === 'path' && !mark.closed && mark.stroke == null),
    ).toHaveLength(1);
  });

  it('draws category and numeric grid labels with collision thresholds', () => {
    const ctx = context(SPEC);
    const geometry = radarChartRenderer.layout(ctx);
    const labels = geometry.labels ?? [];
    const categories = labels.filter((label) => label.kind === 'category');
    const values = labels.filter((label) => label.kind === 'value');
    expect(categories.map((label) => label.category)).toEqual([0, 1, 2, 3, 4]);
    expect(values.map((label) => label.value)).toEqual([23.75, 47.5, 71.25, 95]);
    expect(labels.every((label) => label.box.width > 0 && label.box.height > 0)).toBe(true);

    const crowded = context({
      type: 'radar',
      categories: Array.from({ length: 80 }, (_, index) => `Axis ${index}`),
      series: [{ label: 'Alpha', values: Array.from({ length: 80 }, () => 10) }],
    });
    const crowdedLabels = radarChartRenderer.layout(crowded).labels ?? [];
    expect(crowdedLabels.filter((label) => label.kind === 'category')).toHaveLength(0);
  });

  it('allows disabling grid, labels, vertices and fill through options', () => {
    const bare = createRadarChartRenderer({
      grid: false,
      axisLabels: false,
      gridLabels: false,
      fillOpacity: 0,
      vertices: false,
    });
    const ctx = context(SPEC);
    const geometry = bare.layout(ctx);
    expect(geometry.labels ?? []).toEqual([]);
    expect(geometry.marks).toHaveLength(2);
    expect(geometry.marks.every((mark) => mark.kind === 'path' && !mark.closed)).toBe(true);
  });

  it('hits vertices and segments with series, category and raw value', () => {
    const ctx = context(SPEC);
    const geometry = radarChartRenderer.layout(ctx);
    const circles = geometry.marks.filter((mark) => mark.kind === 'circle');
    const first = circles[0];
    if (first?.kind !== 'circle') return;
    const hit = radarChartRenderer.hitTest?.(ctx, geometry, first.cx, first.cy) ?? null;
    expect(hit).not.toBeNull();
    expect(hit?.series).toBe(0);
    expect(hit?.index).toBe(0);
    expect(hit?.value).toBe(80);

    const second = circles[1];
    if (second?.kind !== 'circle') return;
    const midpointX = (first.cx + second.cx) / 2;
    const midpointY = (first.cy + second.cy) / 2;
    const segmentHit = radarChartRenderer.hitTest?.(ctx, geometry, midpointX, midpointY) ?? null;
    expect(segmentHit).not.toBeNull();
    expect(segmentHit?.series).toBe(0);
    expect([0, 1]).toContain(segmentHit?.index);
    expect(radarChartRenderer.hitTest?.(ctx, geometry, -100, -100)).toBeNull();
  });

  it('builds a table with one column per series and raw values by category', () => {
    const ctx = context(SPEC);
    const table = radarChartRenderer.table?.(ctx);
    expect(table?.columns).toEqual([
      { kind: 'value', series: 0 },
      { kind: 'value', series: 1 },
    ]);
    expect(table?.rows).toHaveLength(5);
    expect(table?.rows[0]).toEqual({
      category: 0,
      cells: [
        { kind: 'value', series: 0, index: 0 },
        { kind: 'value', series: 1, index: 0 },
      ],
    });
    expect(table?.footer).toBeUndefined();
  });

  it('declines specs with fewer than three categories', () => {
    const twoAxes: ChartSpec = {
      type: 'radar',
      categories: ['A', 'B'],
      series: [{ label: 'Alpha', values: [1, 2] }],
    };
    expect(radarChartRenderer.test?.(twoAxes)).toBe(false);
    expect(radarChartRenderer.layout(context(twoAxes)).marks).toEqual([]);
  });

  it('provides an accessible description', () => {
    expect(radarChartRenderer.description?.(context(SPEC))).toContain('Radar chart');
  });
});
