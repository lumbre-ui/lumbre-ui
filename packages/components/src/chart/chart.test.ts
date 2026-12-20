import { afterEach, describe, expect, it } from 'vitest';
import {
  registerChartRenderer,
  unregisterChartRenderer,
  type ChartRenderer,
} from './chart-renderer.js';
import { LmChart } from './chart.js';
import { barChartRenderer, lineChartRenderer } from './renderers/xy/index.js';
import { pieChartRenderer } from './renderers/polar/index.js';
import { heatmapChartRenderer } from './renderers/heatmap/index.js';
import { choroplethChartRenderer } from './renderers/choropleth/index.js';
import { bentoChartRenderer } from './renderers/bento/index.js';
import { radarChartRenderer } from './renderers/radar/index.js';
import { equirectangularProjection } from './projections/index.js';

const CATEGORIES = ['Q1', 'Q2', 'Q3'];
const SERIES = [
  { id: 'alpha', label: 'Alpha', values: [10, 20, 30] },
  { id: 'beta', label: 'Beta', values: [5, 15, 25] },
];

function createChart(): LmChart {
  const chart = document.createElement('lm-chart') as LmChart;
  document.body.append(chart);
  return chart;
}

function marks(chart: LmChart): NodeListOf<Element> {
  return (
    chart.shadowRoot?.querySelectorAll('[part~="mark"]') ?? ([] as unknown as NodeListOf<Element>)
  );
}

afterEach(() => {
  unregisterChartRenderer('line');
  unregisterChartRenderer('bar');
  unregisterChartRenderer('pie');
  unregisterChartRenderer('heatmap');
  unregisterChartRenderer('choropleth');
  unregisterChartRenderer('bento');
  unregisterChartRenderer('radar');
  unregisterChartRenderer('custom');
  document.body.replaceChildren();
});

describe('lm-chart', () => {
  it('shows the data table and an explanation without a renderer', async () => {
    const chart = createChart();
    chart.type = 'line';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    await chart.updateComplete;

    const message = chart.shadowRoot?.querySelector('[part~="message"]');
    expect(message?.textContent).toContain('Register a chart renderer');
    const rows = chart.shadowRoot?.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(3);
    expect(chart.shadowRoot?.querySelectorAll('thead th')).toHaveLength(3);
    expect(marks(chart)).toHaveLength(0);
  });

  it('renders marks once a renderer is registered', async () => {
    const chart = createChart();
    chart.type = 'line';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    await chart.updateComplete;
    expect(marks(chart)).toHaveLength(0);

    const disposer = registerChartRenderer(lineChartRenderer);
    await chart.updateComplete;
    expect(marks(chart)).toHaveLength(2);
    expect(chart.shadowRoot?.querySelector('[part~="message"]')).toBeNull();

    disposer();
    await chart.updateComplete;
    expect(marks(chart)).toHaveLength(0);
  });

  it('renders a heatmap with sequential opacity and row labels', async () => {
    registerChartRenderer(heatmapChartRenderer);
    const chart = createChart();
    chart.type = 'heatmap';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    await chart.updateComplete;

    const cells = [...marks(chart)];
    expect(cells).toHaveLength(6);
    const opacities = cells.map((cell) => Number(cell.getAttribute('opacity')));
    expect(Math.min(...opacities)).toBeGreaterThanOrEqual(0.12);
    expect(Math.max(...opacities)).toBeLessThanOrEqual(1);
    expect(
      [...(chart.shadowRoot?.querySelectorAll('.tick-y') ?? [])].map((tick) =>
        tick.textContent?.trim(),
      ),
    ).toEqual(['Alpha', 'Beta']);
    expect(chart.shadowRoot?.querySelectorAll('[part~="legend-item"]')).toHaveLength(4);
  });

  it('renders a choropleth with a projection and keeps the table', async () => {
    registerChartRenderer(choroplethChartRenderer);
    const chart = createChart();
    chart.type = 'choropleth';
    chart.categories = ['a', 'b'];
    chart.series = [{ id: 'value', label: 'Value', values: [10, 20] }];
    chart.geo = {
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
    };
    await chart.updateComplete;

    expect(marks(chart)).toHaveLength(2);
    expect(chart.shadowRoot?.querySelector('[part~="legend-item"]')).not.toBeNull();
    const cells = [...(chart.shadowRoot?.querySelectorAll('tbody td') ?? [])].map(
      (cell) => cell.textContent,
    );
    expect(cells).toEqual(['10', '20']);
  });

  it('shows and hides a tooltip from the renderer hit test', async () => {
    registerChartRenderer(barChartRenderer);
    const chart = createChart();
    chart.type = 'bar';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    await chart.updateComplete;

    const plot = chart.shadowRoot?.querySelector<HTMLElement>('.plot');
    const tooltip = chart.shadowRoot?.querySelector<HTMLElement>('[part~="tooltip"]');
    const mark = chart.shadowRoot?.querySelector('rect[part~="mark"]');
    expect(plot).not.toBeNull();
    expect(tooltip?.hidden).toBe(true);
    if (!plot || !mark) return;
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
    const x = Number(mark.getAttribute('x')) + Number(mark.getAttribute('width')) / 2;
    const y = Number(mark.getAttribute('y')) + Number(mark.getAttribute('height')) / 2;
    plot.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
    expect(tooltip?.hidden).toBe(false);
    expect(tooltip?.textContent).toContain('Alpha');
    expect(tooltip?.textContent).toContain('Q1');
    expect(tooltip?.textContent).toContain('10');

    plot.dispatchEvent(new MouseEvent('pointermove', { clientX: 0, clientY: 0, bubbles: true }));
    expect(tooltip?.hidden).toBe(true);
  });

  it('tooltips the original value in stacked and percent bar charts', async () => {
    registerChartRenderer(barChartRenderer);
    const chart = createChart();
    chart.type = 'bar';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    await chart.updateComplete;

    const plot = chart.shadowRoot?.querySelector<HTMLElement>('.plot');
    const tooltip = chart.shadowRoot?.querySelector<HTMLElement>('[part~="tooltip"]');
    if (!plot) return;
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

    for (const stack of ['stacked', 'percent'] as const) {
      chart.stack = stack;
      await chart.updateComplete;
      const marks = [...(chart.shadowRoot?.querySelectorAll('rect[part~="mark"]') ?? [])];
      const mark = marks[3];
      expect(mark).toBeDefined();
      if (!mark) continue;
      const x = Number(mark.getAttribute('x')) + Number(mark.getAttribute('width')) / 2;
      const y = Number(mark.getAttribute('y')) + Number(mark.getAttribute('height')) / 2;
      plot.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
      expect(tooltip?.hidden).toBe(false);
      expect(tooltip?.textContent).toBe('Beta · Q1: 5');
    }
  });

  it('prefers instance renderers over the global registry', async () => {
    registerChartRenderer(lineChartRenderer);
    registerChartRenderer(lineChartRenderer);
    registerChartRenderer(lineChartRenderer);
    registerChartRenderer(lineChartRenderer);
    const custom: ChartRenderer = {
      id: 'line',
      priority: 0,
      layout: () => ({
        marks: [
          { kind: 'circle', cx: 100, cy: 100, r: 4, series: 0 },
          { kind: 'circle', cx: 110, cy: 100, r: 4, series: 0 },
          { kind: 'circle', cx: 120, cy: 100, r: 4, series: 0 },
        ],
      }),
    };
    const chart = createChart();
    chart.type = 'line';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    chart.renderers = [custom];
    await chart.updateComplete;

    expect(chart.shadowRoot?.querySelectorAll('circle[part~="mark"]')).toHaveLength(3);
  });

  it('treats an unknown type as unsupported instead of throwing', async () => {
    registerChartRenderer(lineChartRenderer);
    const chart = createChart();
    chart.type = 'radar';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    await chart.updateComplete;

    expect(chart.shadowRoot?.querySelector('[part~="message"]')).not.toBeNull();
  });

  it('shows the empty state without data', async () => {
    registerChartRenderer(lineChartRenderer);
    const chart = createChart();
    chart.type = 'line';
    chart.series = [];
    await chart.updateComplete;

    expect(chart.shadowRoot?.querySelector('[part~="message"]')?.textContent).toContain('No data');
    expect(chart.shadowRoot?.querySelector('table')).toBeNull();
  });

  it('honours a custom empty message', async () => {
    const chart = createChart();
    chart.type = 'line';
    chart.series = [];
    chart.emptyText = 'Nothing to plot yet';
    await chart.updateComplete;
    expect(chart.shadowRoot?.querySelector('[part~="message"]')?.textContent).toContain(
      'Nothing to plot yet',
    );
  });

  it('announces loading and hides the axis labels', async () => {
    registerChartRenderer(lineChartRenderer);
    const chart = createChart();
    chart.type = 'line';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    chart.loading = true;
    await chart.updateComplete;

    const base = chart.shadowRoot?.querySelector('[part~="base"]');
    expect(base?.getAttribute('aria-busy')).toBe('true');
    expect(chart.shadowRoot?.querySelector('[part~="message"]')?.textContent).toContain('Loading');
    expect(chart.shadowRoot?.querySelector('[part~="axis"]')).toBeNull();
  });

  it('renders one legend entry per series and lets the legend be hidden', async () => {
    registerChartRenderer(lineChartRenderer);
    const chart = createChart();
    chart.type = 'line';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    await chart.updateComplete;
    expect(chart.shadowRoot?.querySelectorAll('[part~="legend-item"]')).toHaveLength(2);

    chart.legend = false;
    await chart.updateComplete;
    expect(chart.shadowRoot?.querySelector('[part~="legend"]')).toBeNull();
  });

  it('formats ticks, legend and table cells with formatValue', async () => {
    registerChartRenderer(lineChartRenderer);
    const chart = createChart();
    chart.type = 'line';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    chart.formatValue = (value) => `${value} u`;
    await chart.updateComplete;

    const cells = [...(chart.shadowRoot?.querySelectorAll('tbody td') ?? [])].map(
      (cell) => cell.textContent,
    );
    expect(cells).toContain('10 u');
  });

  it('uses the category labels for a polar chart', async () => {
    registerChartRenderer(pieChartRenderer);
    const chart = createChart();
    chart.type = 'pie';
    chart.series = [{ id: 'alpha', label: 'Alpha', values: [1, 2, 3] }];
    chart.categories = CATEGORIES;
    await chart.updateComplete;

    const rows = [...(chart.shadowRoot?.querySelectorAll('tbody th') ?? [])].map(
      (cell) => cell.textContent,
    );
    expect(rows).toEqual(CATEGORIES);
    expect(marks(chart)).toHaveLength(3);
  });

  it('keeps the accessible name on the figure', async () => {
    const chart = createChart();
    chart.label = 'Revenue by quarter';
    chart.type = 'line';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    await chart.updateComplete;

    const base = chart.shadowRoot?.querySelector('[part~="base"]');
    expect(base?.getAttribute('aria-label')).toBe('Revenue by quarter');
    expect(chart.shadowRoot?.querySelector('caption')?.textContent?.trim()).toBe(
      'Revenue by quarter',
    );
  });

  it('scales the y axis to the stacked total', async () => {
    registerChartRenderer(barChartRenderer);
    const chart = createChart();
    chart.type = 'bar';
    chart.stack = 'stacked';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    await chart.updateComplete;

    const ticks = [...(chart.shadowRoot?.querySelectorAll('[part~="axis"]') ?? [])].map(
      (tick) => tick.textContent?.trim() ?? '',
    );
    expect(ticks).toContain('30');
  });

  it('formats the value axis as percentages when stacking percent', async () => {
    registerChartRenderer(barChartRenderer);
    const chart = createChart();
    chart.type = 'bar';
    chart.stack = 'percent';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    await chart.updateComplete;

    const ticks = [...(chart.shadowRoot?.querySelectorAll('.tick-y') ?? [])].map(
      (tick) => tick.textContent?.trim() ?? '',
    );
    expect(ticks.every((tick) => tick.endsWith('%'))).toBe(true);
  });

  it('keeps the accessible table on real values while stacking', async () => {
    registerChartRenderer(barChartRenderer);
    const chart = createChart();
    chart.type = 'bar';
    chart.stack = 'percent';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    await chart.updateComplete;

    const cells = [...(chart.shadowRoot?.querySelectorAll('tbody td') ?? [])].map(
      (cell) => cell.textContent?.trim() ?? '',
    );
    expect(cells).toEqual(['10', '5', '20', '15', '30', '25']);
    const ticks = [...(chart.shadowRoot?.querySelectorAll('.tick-y') ?? [])].map(
      (tick) => tick.textContent?.trim() ?? '',
    );
    expect(ticks.every((tick) => tick.endsWith('%'))).toBe(true);
  });

  it('draws bars side by side when not stacking', async () => {
    registerChartRenderer(barChartRenderer);
    const chart = createChart();
    chart.type = 'bar';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    await chart.updateComplete;

    const rects = [...(chart.shadowRoot?.querySelectorAll('rect[part~="mark"]') ?? [])];
    const xs = rects.map((rect) => Number(rect.getAttribute('x')));
    expect(xs[0]).not.toBe(xs[1]);
    const widths = rects.map((rect) => Number(rect.getAttribute('width')));
    expect(widths[0]).toBeGreaterThan(0);
  });

  it('draws visible bars with numeric x positions', async () => {
    registerChartRenderer(barChartRenderer);
    const chart = createChart();
    chart.type = 'bar';
    chart.series = [
      {
        id: 'latency',
        label: 'Latency',
        points: [
          { x: 0, y: 10 },
          { x: 5, y: 20 },
        ],
      },
    ];
    await chart.updateComplete;

    const rects = [...(chart.shadowRoot?.querySelectorAll('rect[part~="mark"]') ?? [])];
    expect(rects).toHaveLength(2);
    for (const rect of rects) {
      expect(Number(rect.getAttribute('width'))).toBeGreaterThan(10);
    }
  });

  it('keeps every series in the accessible table for numeric x values', async () => {
    registerChartRenderer(lineChartRenderer);
    const chart = createChart();
    chart.type = 'line';
    chart.series = [
      {
        id: 'p50',
        label: 'p50',
        points: [
          { x: 0, y: 12 },
          { x: 2, y: 9 },
        ],
      },
      {
        id: 'p95',
        label: 'p95',
        points: [
          { x: 0, y: 30 },
          { x: 2, y: 27 },
        ],
      },
    ];
    await chart.updateComplete;

    const headers = [...(chart.shadowRoot?.querySelectorAll('thead th') ?? [])].map((cell) =>
      cell.textContent?.trim(),
    );
    expect(headers).toEqual(['Value', 'p50', 'p95']);
    const rows = [...(chart.shadowRoot?.querySelectorAll('tbody tr') ?? [])].map((row) =>
      [...row.children].map((cell) => cell.textContent?.trim()),
    );
    expect(rows).toEqual([
      ['0', '12', '30'],
      ['2', '9', '27'],
    ]);
  });

  it('leaves the plot aspect ratio to CSS so the token applies', async () => {
    registerChartRenderer(lineChartRenderer);
    const chart = createChart();
    chart.type = 'line';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    chart.style.setProperty('--lm-chart-aspect-ratio', '3 / 1');
    await chart.updateComplete;

    const plot = chart.shadowRoot?.querySelector<HTMLElement>('.plot');
    expect(plot?.getAttribute('style')).toBeNull();
  });

  it('draws grid lines only when grid is enabled', async () => {
    const chart = createChart();
    chart.type = 'line';
    chart.series = SERIES;
    chart.categories = CATEGORIES;
    chart.renderers = [lineChartRenderer];
    await chart.updateComplete;
    expect(chart.shadowRoot?.querySelectorAll('.grid-line').length).toBeGreaterThan(0);

    chart.grid = false;
    await chart.updateComplete;
    expect(chart.shadowRoot?.querySelectorAll('.grid-line')).toHaveLength(0);
  });

  it('supports generic renderer padding, radius, labels, description, table and share tooltips', async () => {
    const custom: ChartRenderer = {
      id: 'custom',
      axes: 'none',
      padding: { top: 10, right: 15, bottom: 20, left: 25 },
      layout: ({ frame }) => ({
        marks: [
          {
            kind: 'rect',
            x: frame.plot.x + 5,
            y: frame.plot.y + 5,
            width: 100,
            height: 80,
            radius: 6,
            series: 0,
            fill: 'var(--lm-color-chart-2)',
          },
        ],
        labels: [
          {
            kind: 'category',
            category: 0,
            box: { x: frame.plot.x, y: frame.plot.y, width: 100, height: 30 },
          },
          {
            kind: 'value',
            category: 0,
            series: 0,
            box: { x: frame.plot.x + 110, y: frame.plot.y, width: 60, height: 30 },
            align: 'center',
            baseline: 'middle',
          },
        ],
      }),
      hitTest: (_context, _geometry, x, y) => ({
        index: 0,
        dataX: 0,
        value: 42,
        share: 0.25,
        x,
        y,
      }),
      table: () => ({
        columns: [{ kind: 'value', series: 0 }, { kind: 'share' }],
        rows: [
          {
            category: 0,
            cells: [
              { kind: 'value', series: 0, index: 0 },
              { kind: 'share', share: 0.25 },
            ],
          },
        ],
        footer: [
          { kind: 'total', value: 42 },
          { kind: 'share', share: 1 },
        ],
      }),
      description: () => 'Custom accessible description',
    };
    const chart = createChart();
    chart.type = 'custom';
    chart.series = [{ id: 'value', label: 'Value', values: [10] }];
    chart.categories = ['Q1'];
    chart.renderers = [custom];
    await chart.updateComplete;

    const rect = chart.shadowRoot?.querySelector('rect[part~="mark"]');
    expect(Number(rect?.getAttribute('x'))).toBe(30);
    expect(Number(rect?.getAttribute('y'))).toBe(15);
    expect(rect?.getAttribute('rx')).toBe('6');
    expect(rect?.getAttribute('ry')).toBe('6');

    const labels = [...(chart.shadowRoot?.querySelectorAll('[part~="label"]') ?? [])];
    const label = labels[0];
    expect(label?.textContent?.trim()).toBe('Q1');
    expect(chart.shadowRoot?.querySelector('[part~="plot"]')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    expect(Number.parseFloat((label as HTMLElement | null)?.style.left ?? '')).toBeCloseTo(3.47, 2);
    expect(labels[1]?.textContent?.trim()).toBe('10');
    expect((labels[1] as HTMLElement | undefined)?.style.justifyContent).toBe('center');

    const base = chart.shadowRoot?.querySelector('[part~="base"]');
    expect(base?.getAttribute('aria-describedby')).toBe('chart-description');
    expect(chart.shadowRoot?.querySelector('#chart-description')?.textContent).toContain(
      'Custom accessible description',
    );

    const headers = [...(chart.shadowRoot?.querySelectorAll('thead th') ?? [])].map((cell) =>
      cell.textContent?.trim(),
    );
    expect(headers).toEqual(['Category', 'Value', 'Share']);
    const cells = [...(chart.shadowRoot?.querySelectorAll('tbody td') ?? [])].map((cell) =>
      cell.textContent?.trim(),
    );
    expect(cells).toEqual(['10', '25%']);
    const footer = [...(chart.shadowRoot?.querySelectorAll('tfoot th, tfoot td') ?? [])].map(
      (cell) => cell.textContent?.trim(),
    );
    expect(footer).toEqual(['Total', '42', '100%']);

    chart.description = 'User description';
    await chart.updateComplete;
    expect(chart.shadowRoot?.querySelector('#chart-description')?.textContent).toBe(
      'User description',
    );
  });

  it('keeps structured table shares finite and supports blank cells', async () => {
    const custom: ChartRenderer = {
      id: 'custom',
      layout: () => ({ marks: [] }),
      table: () => ({
        columns: [{ kind: 'share' }],
        rows: [{ category: 0, cells: [{ kind: 'blank' }] }],
      }),
    };
    const chart = createChart();
    chart.type = 'custom';
    chart.series = [{ id: 'x', label: 'X', values: [1] }];
    chart.categories = ['A'];
    chart.renderers = [custom];
    await chart.updateComplete;
    expect(chart.shadowRoot?.querySelector('tbody td')?.textContent).toBe('');
  });

  it('renders bento tiles with proportional marks, labels, legend, table and tooltip', async () => {
    registerChartRenderer(bentoChartRenderer);
    const chart = createChart();
    chart.type = 'bento';
    chart.label = 'Traffic by channel';
    chart.categories = ['Catalog', 'API', 'Search', 'Storage', 'Other'];
    chart.series = [{ id: 'usage', label: 'Usage', values: [50, 12.5, 12.5, 12.5, 12.5] }];
    await chart.updateComplete;

    const rects = [...(chart.shadowRoot?.querySelectorAll('rect[part~="mark"]') ?? [])];
    expect(rects).toHaveLength(5);
    expect(rects[0]?.getAttribute('rx')).not.toBeNull();
    {
      const labels = [...(chart.shadowRoot?.querySelectorAll('[part~="label"]') ?? [])];
      expect(labels.length).toBeGreaterThan(0);
      expect(labels.some((label) => label.textContent?.includes('%'))).toBe(true);
      expect(labels[0]?.textContent).toBeTruthy();
    }

    expect(chart.shadowRoot?.querySelectorAll('[part~="legend-item"]')).toHaveLength(5);
    expect(chart.shadowRoot?.querySelectorAll('.tick')).toHaveLength(0);
    expect(chart.shadowRoot?.querySelectorAll('.grid-line')).toHaveLength(0);

    const base = chart.shadowRoot?.querySelector('[part~="base"]');
    expect(base?.getAttribute('aria-label')).toBe('Traffic by channel');
    expect(base?.getAttribute('aria-describedby')).toBe('chart-description');
    expect(chart.shadowRoot?.querySelector('#chart-description')?.textContent).toContain('area');

    const headers = [...(chart.shadowRoot?.querySelectorAll('thead th') ?? [])].map((cell) =>
      cell.textContent?.trim(),
    );
    expect(headers).toEqual(['Category', 'Usage', 'Share']);
    const rows = [...(chart.shadowRoot?.querySelectorAll('tbody tr') ?? [])].map((row) =>
      [...row.children].map((cell) => cell.textContent?.trim()),
    );
    expect(rows).toEqual([
      ['Catalog', '50', '50%'],
      ['API', '12.5', '13%'],
      ['Search', '12.5', '13%'],
      ['Storage', '12.5', '13%'],
      ['Other', '12.5', '13%'],
    ]);
    const footer = [...(chart.shadowRoot?.querySelectorAll('tfoot th, tfoot td') ?? [])].map(
      (cell) => cell.textContent?.trim(),
    );
    expect(footer).toEqual(['Total', '100', '100%']);

    const plot = chart.shadowRoot?.querySelector<HTMLElement>('.plot');
    const tooltip = chart.shadowRoot?.querySelector<HTMLElement>('[part~="tooltip"]');
    const first = rects[0];
    if (!plot || !tooltip || !first) return;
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
    const x = Number(first.getAttribute('x')) + Number(first.getAttribute('width')) / 2;
    const y = Number(first.getAttribute('y')) + Number(first.getAttribute('height')) / 2;
    plot.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
    expect(tooltip.hidden).toBe(false);
    expect(tooltip.textContent).toBe('Catalog: 50 (50%)');
  });

  it('renders a radar with polygons, grid, labels, legend, table and tooltip', async () => {
    registerChartRenderer(radarChartRenderer);
    const chart = createChart();
    chart.type = 'radar';
    chart.label = 'Service health';
    chart.categories = ['Speed', 'Reliability', 'Cost', 'Comfort', 'Safety'];
    chart.series = [
      { id: 'alpha', label: 'Alpha', values: [80, 60, 90, 70, 50] },
      { id: 'beta', label: 'Beta', values: [60, 85, 55, 75, 95] },
    ];
    await chart.updateComplete;

    expect(chart.shadowRoot?.querySelectorAll('[part~="mark"]')).toHaveLength(23);
    expect(chart.shadowRoot?.querySelectorAll('circle[part~="mark"]')).toHaveLength(10);
    expect(chart.shadowRoot?.querySelectorAll('.grid-line')).toHaveLength(0);
    expect(chart.shadowRoot?.querySelectorAll('[part~="legend-item"]')).toHaveLength(2);

    const labels = [...(chart.shadowRoot?.querySelectorAll('[part~="label"]') ?? [])];
    expect(labels).toHaveLength(9);
    expect(labels.some((label) => label.textContent?.trim() === 'Speed')).toBe(true);
    expect(labels.some((label) => label.textContent?.trim() === '95')).toBe(true);

    const base = chart.shadowRoot?.querySelector('[part~="base"]');
    expect(base?.getAttribute('aria-label')).toBe('Service health');
    expect(base?.getAttribute('aria-describedby')).toBe('chart-description');
    expect(chart.shadowRoot?.querySelector('#chart-description')?.textContent).toContain(
      'Radar chart',
    );

    const headers = [...(chart.shadowRoot?.querySelectorAll('thead th') ?? [])].map((cell) =>
      cell.textContent?.trim(),
    );
    expect(headers).toEqual(['Category', 'Alpha', 'Beta']);
    const rows = [...(chart.shadowRoot?.querySelectorAll('tbody tr') ?? [])].map((row) =>
      [...row.children].map((cell) => cell.textContent?.trim()),
    );
    expect(rows).toEqual([
      ['Speed', '80', '60'],
      ['Reliability', '60', '85'],
      ['Cost', '90', '55'],
      ['Comfort', '70', '75'],
      ['Safety', '50', '95'],
    ]);

    const plot = chart.shadowRoot?.querySelector<HTMLElement>('.plot');
    const tooltip = chart.shadowRoot?.querySelector<HTMLElement>('[part~="tooltip"]');
    const vertex = chart.shadowRoot?.querySelector('circle[part~="mark"]');
    if (!plot || !tooltip || !vertex) return;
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
    const x = Number(vertex.getAttribute('cx'));
    const y = Number(vertex.getAttribute('cy'));
    plot.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
    expect(tooltip.hidden).toBe(false);
    expect(tooltip.textContent).toBe('Alpha · Speed: 80');
  });
});
