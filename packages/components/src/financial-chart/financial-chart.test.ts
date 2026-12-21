import { afterEach, describe, expect, it } from 'vitest';
import { unregisterChartRenderer } from '../chart/chart-renderer.js';
import type { LmChart } from '../chart/chart.js';
import { LmFinancialChart } from './financial-chart.js';

const OHLC = [
  { x: 10, open: 100, high: 108, low: 98, close: 105, volume: 1200 },
  { x: 20, open: 105, high: 106, low: 96, close: 99, volume: 900 },
  { x: 30, open: 99, high: 112, low: 99, close: 110, volume: 1500 },
];

function createChart(): LmFinancialChart {
  const chart = document.createElement('lm-financial-chart') as LmFinancialChart;
  document.body.append(chart);
  return chart;
}

function innerChart(chart: LmFinancialChart): LmChart {
  const element = chart.shadowRoot?.querySelector<LmChart>('lm-chart');
  if (!element) throw new Error('Missing inner lm-chart');
  return element;
}

function marks(chart: LmFinancialChart): number {
  return innerChart(chart).shadowRoot?.querySelectorAll('[part~="mark"]').length ?? 0;
}

afterEach(() => {
  unregisterChartRenderer('candlestick');
  unregisterChartRenderer('ohlc');
  document.body.replaceChildren();
});

describe('lm-financial-chart', () => {
  it('renders candlestick by default without registering renderers globally', async () => {
    const chart = createChart();
    chart.label = 'ACME daily';
    chart.ohlc = OHLC;
    await chart.updateComplete;

    const inner = innerChart(chart);
    expect(inner.type).toBe('candlestick');
    expect(inner.renderers).toHaveLength(1);
    expect(inner.renderers[0]?.id).toBe('candlestick');
    expect(marks(chart)).toBe(6);
    expect(inner.shadowRoot?.querySelectorAll('[part~="legend-item"]')).toHaveLength(2);
    expect(inner.shadowRoot?.querySelector('[part~="description"]')?.textContent?.trim()).toBe(
      'Candlestick OHLC chart',
    );
  });

  it('switches to OHLC bars and falls back to candlestick for unknown values', async () => {
    const chart = createChart();
    chart.ohlc = OHLC;
    chart.type = 'ohlc';
    await chart.updateComplete;
    expect(innerChart(chart).type).toBe('ohlc');
    expect(marks(chart)).toBe(3);

    chart.type = 'area' as never;
    await chart.updateComplete;
    expect(innerChart(chart).type).toBe('candlestick');
    expect(marks(chart)).toBe(6);
  });

  it('formats x, price and volume in table and tooltip', async () => {
    const chart = createChart();
    chart.label = 'ACME daily';
    chart.ohlc = OHLC;
    chart.formatX = (value) => `Day ${value}`;
    chart.formatValue = (value) => `$${value}`;
    chart.formatVolume = (value) => `${value} sh`;
    await chart.updateComplete;

    const inner = innerChart(chart);
    const rows = [...(inner.shadowRoot?.querySelectorAll('tbody tr') ?? [])].map((row) =>
      [...row.children].map((cell) => cell.textContent?.trim()),
    );
    expect(rows[0]).toEqual(['Day 10', '$100', '$108', '$98', '$105', '+5%', '1200 sh']);
    const headers = [...(inner.shadowRoot?.querySelectorAll('thead th') ?? [])].map((cell) =>
      cell.textContent?.trim(),
    );
    expect(headers).toEqual(['Interval', 'Open', 'High', 'Low', 'Close', 'Change', 'Volume']);

    const plot = inner.shadowRoot?.querySelector<HTMLElement>('.plot');
    const tooltip = inner.shadowRoot?.querySelector<HTMLElement>('[part~="tooltip"]');
    const wick = inner.shadowRoot?.querySelector('path[part~="mark"]');
    if (!plot || !tooltip || !wick) return;
    plot.getBoundingClientRect = () =>
      ({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 720,
        bottom: 360,
        width: 720,
        height: 360,
        toJSON: () => ({}),
      }) as DOMRect;
    const x = Number(/^M([\d.]+)\s/.exec(wick.getAttribute('d') ?? '')?.[1]);
    plot.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: 180, bubbles: true }));
    expect(tooltip.hidden).toBe(false);
    expect(tooltip.textContent).toContain('Day 10 · ▲');
    expect(tooltip.textContent).toContain('Open: $100');
    expect(tooltip.textContent).toContain('Volume: 1200 sh');
  });

  it('forwards legend, grid, x bounds, loading, error and empty states', async () => {
    const chart = createChart();
    chart.ohlc = OHLC;
    chart.legend = false;
    chart.grid = false;
    chart.xMin = 15;
    chart.xMax = 25;
    await chart.updateComplete;
    const inner = innerChart(chart);
    expect(inner.shadowRoot?.querySelector('[part~="legend"]')).toBeNull();
    expect(inner.shadowRoot?.querySelectorAll('.grid-line')).toHaveLength(0);
    expect(marks(chart)).toBe(2);

    chart.xMin = 10;
    chart.xMax = 30;
    chart.loading = true;
    await chart.updateComplete;
    expect(inner.shadowRoot?.querySelector('[part~="message"]')?.textContent).toContain(
      'Loading chart data',
    );

    chart.loading = false;
    chart.ohlc = [{ x: 0, open: 10, high: 9, low: 11, close: 10 }];
    await chart.updateComplete;
    expect(inner.shadowRoot?.querySelector('[part~="message"]')?.textContent).toContain('No data');
    expect(inner.shadowRoot?.querySelector('table')).toBeNull();

    chart.ohlc = OHLC;
    chart.error = true;
    await chart.updateComplete;
    expect(inner.shadowRoot?.querySelector('[part~="message"]')?.textContent).toBe(
      'Unable to load chart data',
    );
    expect(inner.shadowRoot?.querySelector('table')).toBeNull();
    expect(chart.hasAttribute('error')).toBe(true);
  });

  it('toggles volume, close, HLC and baseline overlays independently and together', async () => {
    const chart = createChart();
    chart.ohlc = OHLC;
    await chart.updateComplete;
    const inner = innerChart(chart);
    const count = (): number => inner.shadowRoot?.querySelectorAll('[part~="mark"]').length ?? 0;
    expect(count()).toBe(6);

    chart.setAttribute('show-volume', '');
    await chart.updateComplete;
    expect(chart.showVolume).toBe(true);
    expect(inner.shadowRoot?.querySelectorAll('rect[part~="mark"]')).toHaveLength(3);
    expect(count()).toBe(9);

    chart.showVolume = false;
    chart.showCloseLine = true;
    await chart.updateComplete;
    expect(count()).toBe(7);
    expect(
      [...(inner.shadowRoot?.querySelectorAll('path[part~="mark"]') ?? [])].some((mark) =>
        (mark.getAttribute('stroke') ?? '').includes('lm-financial-chart-close'),
      ),
    ).toBe(true);

    chart.showCloseLine = false;
    chart.showCloseArea = true;
    await chart.updateComplete;
    expect(count()).toBe(7);
    expect(
      [...(inner.shadowRoot?.querySelectorAll('path[part~="mark"]') ?? [])].some((mark) =>
        (mark.getAttribute('fill') ?? '').includes('lm-financial-chart-close'),
      ),
    ).toBe(true);

    chart.showCloseArea = false;
    chart.showHlc = true;
    await chart.updateComplete;
    expect(count()).toBe(9);
    expect(
      [...(inner.shadowRoot?.querySelectorAll('path[part~="mark"]') ?? [])].map((mark) =>
        mark.getAttribute('stroke'),
      ),
    ).toEqual(
      expect.arrayContaining([
        expect.stringContaining('lm-financial-chart-high'),
        expect.stringContaining('lm-financial-chart-low'),
        expect.stringContaining('lm-financial-chart-close'),
      ]),
    );

    chart.showHlc = false;
    chart.showBaseline = true;
    chart.baseline = 104;
    await chart.updateComplete;
    expect(count()).toBe(10);
    expect(
      [...(inner.shadowRoot?.querySelectorAll('path[part~="mark"]') ?? [])].some(
        (mark) => mark.getAttribute('stroke-dasharray') === '4 4',
      ),
    ).toBe(true);

    chart.showVolume = true;
    chart.showCloseLine = true;
    chart.showCloseArea = true;
    chart.showHlc = true;
    await chart.updateComplete;
    expect(count()).toBe(18);
    const legend = [...(inner.shadowRoot?.querySelectorAll('[part~="legend-item"]') ?? [])].map(
      (item) => item.textContent?.trim(),
    );
    expect(legend).toEqual(['Up', 'Down', 'High', 'Low', 'Close', 'Baseline', 'Volume']);
    expect(inner.shadowRoot?.querySelectorAll('tbody tr')).toHaveLength(3);
  });
});
