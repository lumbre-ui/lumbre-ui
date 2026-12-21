import { describe, expect, it } from 'vitest';
import {
  isEmptySpec,
  isValidOhlcPoint,
  ohlcEntries,
  positionCount,
  stackPoints,
  valueDomain,
  type ChartOhlcEntry,
  type ChartSpec,
} from './chart-model.js';

function spec(partial: Partial<ChartSpec> = {}): ChartSpec {
  return {
    type: 'bar',
    categories: ['A', 'B'],
    series: [
      { id: 'a', label: 'Alpha', values: [10, 20] },
      { id: 'b', label: 'Beta', values: [5, 5] },
    ],
    ...partial,
  };
}

describe('stackPoints', () => {
  it('keeps the baseline at zero without stacking', () => {
    const points = stackPoints(spec(), 1);
    expect(points).toEqual([
      { x: 0, y: 5, y0: 0 },
      { x: 1, y: 5, y0: 0 },
    ]);
  });

  it('accumulates positive values upwards', () => {
    const points = stackPoints(spec({ stack: 'stacked' }), 1);
    expect(points).toEqual([
      { x: 0, y: 15, y0: 10 },
      { x: 1, y: 25, y0: 20 },
    ]);
  });

  it('stacks negative values downwards without touching the positive side', () => {
    const mixed = spec({
      stack: 'stacked',
      series: [
        { id: 'a', label: 'Alpha', values: [10, 20] },
        { id: 'b', label: 'Beta', values: [-4, -6] },
        { id: 'c', label: 'Gamma', values: [3, 2] },
      ],
    });
    expect(stackPoints(mixed, 1)).toEqual([
      { x: 0, y: -4, y0: 0 },
      { x: 1, y: -6, y0: 0 },
    ]);
    expect(stackPoints(mixed, 2)).toEqual([
      { x: 0, y: 13, y0: 10 },
      { x: 1, y: 22, y0: 20 },
    ]);
  });

  it('turns values into shares of the absolute total with percent', () => {
    const percent = spec({
      stack: 'percent',
      series: [
        { id: 'a', label: 'Alpha', values: [1, 1] },
        { id: 'b', label: 'Beta', values: [3, 1] },
      ],
    });
    expect(stackPoints(percent, 0)).toEqual([
      { x: 0, y: 25, y0: 0 },
      { x: 1, y: 50, y0: 0 },
    ]);
    expect(stackPoints(percent, 1)).toEqual([
      { x: 0, y: 100, y0: 25 },
      { x: 1, y: 100, y0: 50 },
    ]);
  });

  it('keeps the sign of a percent value that is negative', () => {
    const percent = spec({
      stack: 'percent',
      series: [
        { id: 'a', label: 'Alpha', values: [3, 1] },
        { id: 'b', label: 'Beta', values: [-1, -1] },
      ],
    });
    expect(stackPoints(percent, 1)).toEqual([
      { x: 0, y: -25, y0: 0 },
      { x: 1, y: -50, y0: 0 },
    ]);
  });

  it('groups numeric x positions by value', () => {
    const numeric = spec({
      stack: 'stacked',
      categories: [],
      series: [
        {
          id: 'a',
          label: 'Alpha',
          points: [
            { x: 1, y: 4 },
            { x: 2, y: 6 },
          ],
        },
        {
          id: 'b',
          label: 'Beta',
          points: [
            { x: 1, y: 1 },
            { x: 3, y: 2 },
          ],
        },
      ],
    });
    expect(stackPoints(numeric, 1)).toEqual([
      { x: 1, y: 5, y0: 4 },
      { x: 3, y: 2, y0: 0 },
    ]);
  });

  it('returns nothing for a missing series', () => {
    expect(stackPoints(spec(), 9)).toEqual([]);
  });
});

describe('valueDomain', () => {
  it('uses the raw extent without stacking', () => {
    expect(valueDomain(spec())).toEqual({ min: 0, max: 20, percent: false });
  });

  it('uses the cumulative extent with stacked values', () => {
    expect(valueDomain(spec({ stack: 'stacked' }))).toEqual({
      min: 0,
      max: 25,
      percent: false,
    });
  });

  it('includes the negative side of a diverging stack', () => {
    const mixed = spec({
      stack: 'stacked',
      series: [
        { id: 'a', label: 'Alpha', values: [10, 20] },
        { id: 'b', label: 'Beta', values: [-4, -6] },
      ],
    });
    expect(valueDomain(mixed)).toEqual({ min: -6, max: 20, percent: false });
  });

  it('flags percent domains', () => {
    const percent = valueDomain(spec({ stack: 'percent' }));
    expect(percent.percent).toBe(true);
    expect(percent.max).toBe(100);
  });

  it('falls back to a unit domain without data', () => {
    expect(valueDomain(spec({ series: [] }))).toEqual({ min: 0, max: 1, percent: false });
  });
});

describe('OHLC model', () => {
  const valid = { x: 0, open: 10, high: 12, low: 9, close: 11, volume: 500 };

  it('validates finite consistent points and ignores invalid volume', () => {
    expect(isValidOhlcPoint(valid)).toBe(true);
    expect(isValidOhlcPoint({ ...valid, high: 10.5 })).toBe(false);
    expect(isValidOhlcPoint({ ...valid, low: 10.5 })).toBe(false);
    expect(isValidOhlcPoint({ ...valid, close: Number.NaN })).toBe(false);
    expect(isValidOhlcPoint(null)).toBe(false);
    expect(isValidOhlcPoint(undefined)).toBe(false);
  });

  it('filters invalid points and drops negative or non-finite volume', () => {
    const entries: ChartOhlcEntry[] = [
      valid,
      { ...valid, x: 1, high: 9 },
      null,
      { ...valid, x: 2, close: 13, high: 14, low: 8, volume: -3 },
    ];
    const specWithOhlc: ChartSpec = { type: 'candlestick', series: [], ohlc: entries };
    const points = ohlcEntries(specWithOhlc);
    expect(points).toHaveLength(2);
    expect(points[0]).toMatchObject({ x: 0, index: 0, volume: 500 });
    expect(points[1]).toMatchObject({ x: 2, index: 3 });
    expect('volume' in pointAt(points, 1)).toBe(false);
  });

  it('counts OHLC data as non-empty and contributes x positions', () => {
    const specWithOhlc: ChartSpec = {
      type: 'candlestick',
      series: [],
      ohlc: [valid, null, { ...valid, x: 1 }],
    };
    expect(isEmptySpec(specWithOhlc)).toBe(false);
    expect(isEmptySpec({ type: 'candlestick', series: [], ohlc: [null] })).toBe(true);
    expect(positionCount(specWithOhlc)).toBe(2);
  });
});

function pointAt<T>(values: readonly T[], index: number): T {
  const value = values[index];
  if (value === undefined) throw new Error(`Missing point ${index}`);
  return value;
}
