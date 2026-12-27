import { describe, expect, it } from 'vitest';
import { interpolateMarks } from './chart-animation.js';
import type { ChartMark } from './chart-renderer.js';

describe('chart animation', () => {
  it('interpolates rect geometry, radius and opacity', () => {
    const from: ChartMark[] = [
      { kind: 'rect', x: 0, y: 10, width: 20, height: 30, radius: 2, series: 0, opacity: 0.2 },
    ];
    const to: ChartMark[] = [
      { kind: 'rect', x: 10, y: 20, width: 40, height: 50, radius: 6, series: 0, opacity: 1 },
    ];
    const [rect] = interpolateMarks(from, to, 0.5) ?? [];
    expect(rect).toMatchObject({ kind: 'rect', x: 5, y: 15, width: 30, height: 40 });
    if (rect?.kind === 'rect') {
      expect(rect.opacity).toBeCloseTo(0.6);
      expect(rect.radius).toBe(4);
    }
  });

  it('interpolates path coordinates with the same structure', () => {
    const from: ChartMark[] = [{ kind: 'path', d: 'M0 0 L10 10', series: 0 }];
    const to: ChartMark[] = [{ kind: 'path', d: 'M10 20 L30 40', series: 0 }];
    expect(interpolateMarks(from, to, 0.5)).toEqual([
      {
        kind: 'path',
        d: 'M 5 10 L 20 25',
        series: 0,
        closed: undefined,
        opacity: undefined,
        fill: undefined,
      },
    ]);
  });

  it('interpolates circles and arcs', () => {
    const circles = interpolateMarks(
      [{ kind: 'circle', cx: 0, cy: 0, r: 2, series: 0 }],
      [{ kind: 'circle', cx: 10, cy: 20, r: 4, series: 0 }],
      0.5,
    );
    expect(circles?.[0]).toEqual({ kind: 'circle', cx: 5, cy: 10, r: 3, series: 0 });

    const arcs = interpolateMarks(
      [
        {
          kind: 'arc',
          cx: 0,
          cy: 0,
          innerRadius: 0,
          outerRadius: 10,
          startAngle: 0,
          endAngle: 1,
          series: 0,
        },
      ],
      [
        {
          kind: 'arc',
          cx: 10,
          cy: 10,
          innerRadius: 2,
          outerRadius: 20,
          startAngle: 1,
          endAngle: 2,
          series: 0,
        },
      ],
      0.5,
    );
    expect(arcs?.[0]).toMatchObject({
      kind: 'arc',
      cx: 5,
      cy: 5,
      innerRadius: 1,
      outerRadius: 15,
      startAngle: 0.5,
      endAngle: 1.5,
    });
  });

  it('declines incompatible structures so the caller can snap', () => {
    expect(
      interpolateMarks([], [{ kind: 'circle', cx: 0, cy: 0, r: 1, series: 0 }], 0.5),
    ).toBeNull();
    expect(
      interpolateMarks(
        [{ kind: 'path', d: 'M0 0 L10 10', series: 0 }],
        [{ kind: 'path', d: 'M0 0 L10 10 L20 20', series: 0 }],
        0.5,
      ),
    ).toBeNull();
    expect(
      interpolateMarks(
        [{ kind: 'rect', x: 0, y: 0, width: 1, height: 1, series: 0 }],
        [{ kind: 'circle', cx: 0, cy: 0, r: 1, series: 0 }],
        0.5,
      ),
    ).toBeNull();
  });
});
