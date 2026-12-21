import { describe, expect, it } from 'vitest';
import { bandScaleFactory, linearScaleFactory } from '../../chart-scale.js';
import type { ChartFrame, ChartSpec } from '../../chart-model.js';
import type { ChartMark, ChartRenderContext, ChartRenderer } from '../../chart-renderer.js';
import { candlestickChartRenderer, ohlcChartRenderer } from './index.js';

const FRAME: ChartFrame = {
  width: 720,
  height: 360,
  plot: { x: 56, y: 16, width: 644, height: 300 },
};

const POINTS = [
  { x: 10, open: 100, high: 108, low: 98, close: 105, volume: 1200 },
  { x: 20, open: 105, high: 106, low: 96, close: 99, volume: 900 },
  { x: 30, open: 99, high: 112, low: 99, close: 110, volume: 1500 },
  { x: 40, open: 110, high: 115, low: 107, close: 113 },
];

function numericSpec(partial: Partial<ChartSpec> = {}): ChartSpec {
  return {
    type: 'candlestick',
    series: [],
    ohlc: POINTS,
    ...partial,
  };
}

function categoricalSpec(): ChartSpec {
  return {
    type: 'candlestick',
    series: [],
    categories: ['Mon', 'Tue', 'Wed', 'Thu'],
    ohlc: POINTS.map((point, index) => ({ ...point, x: index })),
  };
}

function makeContext(spec: ChartSpec, renderer: ChartRenderer): ChartRenderContext {
  const yDomain = renderer.valueDomain?.(spec) ?? { min: 0, max: 1 };
  const xDomain = renderer.xDomain?.(spec) ?? { min: 0, max: 1 };
  const x = spec.categories?.length
    ? bandScaleFactory({
        count: spec.categories.length,
        range: [FRAME.plot.x, FRAME.plot.x + FRAME.plot.width],
      })
    : linearScaleFactory({
        domain: [xDomain.min, xDomain.max],
        range: [FRAME.plot.x, FRAME.plot.x + FRAME.plot.width],
      });
  const y = linearScaleFactory({
    domain: [yDomain.min, yDomain.max],
    range: [FRAME.plot.y + FRAME.plot.height, FRAME.plot.y],
  });
  return {
    spec,
    frame: FRAME,
    scales: { x, y },
    colors: ['var(--lm-color-chart-1)', 'var(--lm-color-chart-2)'],
    formatValue: (value) => `$${value}`,
    formatX: (value) => `D${value}`,
    formatVolume: (value) => `V${value}`,
    formatPercent: (value) => `${value}%`,
  };
}

function collectNumbers(value: unknown, found: number[] = []): number[] {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) found.push(value);
  } else if (Array.isArray(value)) {
    for (const entry of value) collectNumbers(entry, found);
  } else if (value && typeof value === 'object') {
    for (const entry of Object.values(value)) collectNumbers(entry, found);
  }
  return found;
}

function markCoordinates(mark: ChartMark): number[] {
  if (mark.kind === 'path') {
    return [...mark.d.matchAll(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)].map((match) => Number(match[0]));
  }
  if (mark.kind === 'rect') return [mark.x, mark.y, mark.x + mark.width, mark.y + mark.height];
  if (mark.kind === 'circle') return [mark.cx, mark.cy];
  return [mark.cx, mark.cy];
}

function expectInsidePlot(mark: ChartMark): void {
  const { plot } = FRAME;
  if (mark.kind === 'path') {
    const values = markCoordinates(mark);
    for (let index = 0; index + 1 < values.length; index += 2) {
      expect(values[index]).toBeGreaterThanOrEqual(plot.x - 1);
      expect(values[index]).toBeLessThanOrEqual(plot.x + plot.width + 1);
      expect(values[index + 1]).toBeGreaterThanOrEqual(plot.y - 1);
      expect(values[index + 1]).toBeLessThanOrEqual(plot.y + plot.height + 1);
    }
    return;
  }
  if (mark.kind === 'rect') {
    expect(mark.x).toBeGreaterThanOrEqual(plot.x - 1);
    expect(mark.x + mark.width).toBeLessThanOrEqual(plot.x + plot.width + 1);
    expect(mark.y).toBeGreaterThanOrEqual(plot.y - 1);
    expect(mark.y + mark.height).toBeLessThanOrEqual(plot.y + plot.height + 1);
    return;
  }
  if (mark.kind === 'circle') {
    expect(mark.cx).toBeGreaterThanOrEqual(plot.x - 1);
    expect(mark.cx).toBeLessThanOrEqual(plot.x + plot.width + 1);
    expect(mark.cy).toBeGreaterThanOrEqual(plot.y - 1);
    expect(mark.cy).toBeLessThanOrEqual(plot.y + plot.height + 1);
  }
}

describe.each([
  ['candlestick', candlestickChartRenderer],
  ['ohlc', ohlcChartRenderer],
] as const)('%s finance renderer', (_id, renderer) => {
  const spec = { ...numericSpec(), type: renderer.id };

  it('declares XY axes and requires valid OHLC data', () => {
    expect(renderer.axes).toBe('xy');
    expect(renderer.test?.(spec)).toBe(true);
    expect(renderer.test?.({ type: renderer.id, series: [] })).toBe(false);
    expect(
      renderer.test?.({
        type: renderer.id,
        series: [],
        ohlc: [{ x: 0, open: 1, high: 0, low: 2, close: 1 }],
      }),
    ).toBe(false);
  });

  it('is deterministic with finite geometry inside the plot', () => {
    const context = makeContext(spec, renderer);
    const first = renderer.layout(context);
    const second = renderer.layout(context);
    expect(second).toEqual(first);
    expect(collectNumbers(first)).toEqual([]);
    for (const mark of first.marks) expectInsidePlot(mark);
  });

  it('skips gaps and renders categorical points', () => {
    const withGap = makeContext({ ...spec, ohlc: [POINTS[0], null, POINTS[2]] }, renderer);
    const gapGeometry = renderer.layout(withGap);
    expect(gapGeometry.marks.length).toBeLessThan(
      renderer.layout(makeContext(spec, renderer)).marks.length,
    );
    for (const mark of gapGeometry.marks) expectInsidePlot(mark);
    const geometry = renderer.layout(makeContext(categoricalSpec(), renderer));
    expect(collectNumbers(geometry)).toEqual([]);
    for (const mark of geometry.marks) expectInsidePlot(mark);
  });

  it('returns formatted OHLC tooltip details and null outside the plot', () => {
    const context = makeContext(spec, renderer);
    const geometry = renderer.layout(context);
    expect(renderer.hitTest?.(context, geometry, -500, -500)).toBeNull();
    const xScale = context.scales.x;
    const plot = FRAME.plot;
    const px = xScale ? xScale.map(POINTS[0]!.x) : plot.x + 20;
    const hit = renderer.hitTest?.(context, geometry, px, plot.y + plot.height / 2);
    expect(hit).toMatchObject({
      series: 0,
      index: 0,
      dataX: 10,
      value: 105,
      direction: 'up',
    });
    expect(hit?.details?.map((detail) => detail.id)).toEqual([
      'open',
      'high',
      'low',
      'close',
      'change',
      'volume',
    ]);
    expect(hit?.details?.[4]).toMatchObject({ label: 'Change', value: '+5%' });
    expect(hit?.details?.[5]).toMatchObject({ label: 'Volume', value: 'V1200' });
  });

  it('builds an OHLC table with volume only when present', () => {
    const context = makeContext(spec, renderer);
    const table = renderer.table?.(context);
    expect(table?.rowHeader).toEqual({ id: 'interval', label: 'Interval' });
    expect(
      table?.columns.map((column) => (column.kind === 'text' ? column.id : column.kind)),
    ).toEqual(['open', 'high', 'low', 'close', 'change', 'volume']);
    expect(table?.rows[0]).toEqual({
      category: 0,
      header: 'D10',
      cells: [
        { kind: 'text', text: '$100' },
        { kind: 'text', text: '$108' },
        { kind: 'text', text: '$98' },
        { kind: 'text', text: '$105' },
        { kind: 'text', text: '+5%' },
        { kind: 'text', text: 'V1200' },
      ],
    });
    expect(table?.rows[3]?.cells[5]).toEqual({ kind: 'text', text: '' });
    const noVolume = renderer.table?.(
      makeContext(
        {
          ...spec,
          ohlc: POINTS.map(({ x, open, high, low, close }) => ({ x, open, high, low, close })),
        },
        renderer,
      ),
    );
    expect(
      noVolume?.columns.map((column) => (column.kind === 'text' ? column.id : column.kind)),
    ).toEqual(['open', 'high', 'low', 'close', 'change']);
  });

  it('exposes Up/Down legend entries and a localized description', () => {
    const context = makeContext(spec, renderer);
    expect(renderer.legend?.(context)?.map((item) => item.label)).toEqual(['Up', 'Down']);
    expect(renderer.description?.(context)?.length).toBeGreaterThan(5);
  });
});

describe('finance mark variants', () => {
  it('draws filled up candles and outlined down candles with wicks', () => {
    const context = makeContext(numericSpec(), candlestickChartRenderer);
    const marks = candlestickChartRenderer.layout(context).marks;
    expect(marks).toHaveLength(8);
    expect(marks[0]).toMatchObject({
      kind: 'path',
      stroke: expect.stringContaining('success'),
    });
    expect(marks[1]).toMatchObject({
      kind: 'path',
      closed: true,
      fill: expect.stringContaining('success'),
    });
    expect(marks[3]).toMatchObject({
      kind: 'path',
      stroke: expect.stringContaining('danger'),
    });
    if (marks[3]?.kind === 'path') expect(marks[3].closed).toBeFalsy();
  });

  it('samples dense candles while keeping a visible body width', () => {
    const dense = Array.from({ length: 600 }, (_, index) => ({
      x: index,
      open: 100 + (index % 7),
      high: 104 + (index % 7),
      low: 97 + (index % 7),
      close: 101 + (index % 7),
    }));
    const context = makeContext(numericSpec({ ohlc: dense }), candlestickChartRenderer);
    const marks = candlestickChartRenderer.layout(context).marks;
    expect(marks.length).toBeLessThan(600);
    const secondBody = marks[3];
    expect(secondBody?.kind).toBe('path');
    if (secondBody?.kind !== 'path') return;
    const xs = markCoordinates(secondBody).filter((_, index) => index % 2 === 0);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThanOrEqual(1.5);
  });

  it('draws solid up OHLC bars and dashed down bars', () => {
    const context = makeContext(numericSpec(), ohlcChartRenderer);
    const marks = ohlcChartRenderer.layout(context).marks;
    expect(marks).toHaveLength(4);
    expect(marks[0]).toMatchObject({ kind: 'path', dash: '' });
    expect(marks[1]).toMatchObject({ kind: 'path', dash: '3 2' });
    if (marks[0]?.kind === 'path') expect(marks[0].d.match(/M/g)).toHaveLength(3);
  });

  it('computes price and x domains without forcing zero', () => {
    const spec = numericSpec();
    for (const renderer of [candlestickChartRenderer, ohlcChartRenderer]) {
      expect(renderer.valueDomain?.(spec)).toEqual({ min: 96, max: 115, includeZero: false });
      expect(renderer.xDomain?.(spec)).toEqual({ min: 10, max: 40, includeZero: false });
    }
  });
});
