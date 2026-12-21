import { afterEach, describe, expect, it } from 'vitest';
import { expectAxeClean } from '@test-utils/axe';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { resetViewport, setViewport } from '@test-utils/viewport';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import './chart.js';
import { registerChartRenderer, unregisterChartRenderer } from './chart-renderer.js';
import type { ChartRenderer } from './chart-renderer.js';
import type { LmChart } from './chart.js';
import { chartStyles } from './chart.styles.js';
import { areaChartRenderer, barChartRenderer, lineChartRenderer } from './renderers/xy/index.js';
import { donutChartRenderer, pieChartRenderer } from './renderers/polar/index.js';
import { candlestickChartRenderer, ohlcChartRenderer } from './renderers/finance/index.js';
import { bentoChartRenderer } from './renderers/bento/index.js';
import { radarChartRenderer } from './renderers/radar/index.js';

const SERIES = [
  { id: 'alpha', label: 'Alpha', values: [12, 18, 9, 24] },
  { id: 'beta', label: 'Beta', values: [7, 14, 21, 11] },
];
const CATEGORIES = ['Q1', 'Q2', 'Q3', 'Q4'];

function createChart(type: string): LmChart {
  const main = document.createElement('main');
  main.style.inlineSize = '100%';
  main.style.maxInlineSize = '640px';
  const chart = document.createElement('lm-chart') as LmChart;
  chart.type = type;
  chart.label = 'Revenue by quarter';
  chart.categories = CATEGORIES;
  chart.series = SERIES;
  main.append(chart);
  document.body.append(main);
  return chart;
}

const OHLC_DATA = [
  { x: 10, open: 100, high: 108, low: 98, close: 105, volume: 1200 },
  { x: 20, open: 105, high: 106, low: 96, close: 99, volume: 900 },
  { x: 30, open: 99, high: 112, low: 99, close: 110, volume: 1500 },
  { x: 40, open: 110, high: 115, low: 107, close: 113 },
];

const FINANCE_RENDERERS = [candlestickChartRenderer, ohlcChartRenderer];

function createFinanceChart(type: string): LmChart {
  const main = document.createElement('main');
  main.style.inlineSize = '100%';
  main.style.maxInlineSize = '640px';
  const chart = document.createElement('lm-chart') as LmChart;
  chart.type = type;
  chart.label = 'ACME daily';
  chart.series = [];
  chart.ohlc = OHLC_DATA;
  chart.formatX = (value) => `Day ${value}`;
  chart.formatValue = (value) => `$${value}`;
  chart.formatVolume = (value) => `${value} sh`;
  main.append(chart);
  document.body.append(main);
  return chart;
}

afterEach(() => {
  for (const id of [
    'line',
    'bar',
    'area',
    'pie',
    'donut',
    'bento',
    'radar',
    'candlestick',
    'ohlc',
  ]) {
    unregisterChartRenderer(id);
  }
  resetViewport();
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-lm-theme');
  document.documentElement.removeAttribute('dir');
});

describe('lm-chart in the browser', () => {
  it.each(['line', 'bar', 'area', 'pie', 'donut'])(
    'has no axe violations for %s in light and dark themes',
    async (type) => {
      for (const renderer of [
        lineChartRenderer,
        barChartRenderer,
        areaChartRenderer,
        pieChartRenderer,
        donutChartRenderer,
      ]) {
        registerChartRenderer(renderer);
      }
      const chart = createChart(type);
      await chart.updateComplete;
      await chart.updateComplete;

      for (const theme of ['light', 'dark'] as const) {
        document.documentElement.dataset.lmTheme = theme;
        await chart.updateComplete;
        await expectAxeClean();
      }
    },
  );

  it('does not overflow a narrow container or a mobile viewport', async () => {
    registerChartRenderer(lineChartRenderer);
    setViewport('mobile');
    const chart = createChart('line');
    const main = chart.parentElement;
    if (main) main.style.maxInlineSize = '320px';
    await chart.updateComplete;
    await chart.updateComplete;

    const root = document.documentElement;
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
    const plot = chart.shadowRoot?.querySelector<HTMLElement>('[part~="plot"]');
    expect(plot?.getBoundingClientRect().width ?? 0).toBeLessThanOrEqual(320);
  });

  it('renders marks, axes and the legend for a line chart', async () => {
    registerChartRenderer(lineChartRenderer);
    const chart = createChart('line');
    await chart.updateComplete;
    await chart.updateComplete;

    expect(chart.shadowRoot?.querySelectorAll('[part~="mark"]')).toHaveLength(2);
    expect(chart.shadowRoot?.querySelectorAll('[part~="axis"]').length).toBeGreaterThan(0);
    expect(chart.shadowRoot?.querySelectorAll('[part~="legend-item"]')).toHaveLength(2);
  });

  it('shows a tooltip on hover and hides it when the pointer leaves', async () => {
    registerChartRenderer(barChartRenderer);
    const chart = createChart('bar');
    await chart.updateComplete;
    await chart.updateComplete;

    const plot = chart.shadowRoot?.querySelector<HTMLElement>('[part~="plot"]');
    const tooltip = chart.shadowRoot?.querySelector<HTMLElement>('[part~="tooltip"]');
    const mark = chart.shadowRoot?.querySelector('rect[part~="mark"]');
    expect(plot).not.toBeNull();
    expect(tooltip?.hidden).toBe(true);
    if (!plot || !tooltip || !mark) return;

    const plotRect = plot.getBoundingClientRect();
    const x = Number(mark.getAttribute('x')) + Number(mark.getAttribute('width')) / 2;
    const y = Number(mark.getAttribute('y')) + Number(mark.getAttribute('height')) / 2;
    plot.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: plotRect.left + (x / 720) * plotRect.width,
        clientY: plotRect.top + (y / 360) * plotRect.height,
        bubbles: true,
      }),
    );
    expect(tooltip.hidden).toBe(false);
    expect(tooltip.textContent).toContain('Alpha · Q1: 12');
    const tipRect = tooltip.getBoundingClientRect();
    expect(tipRect.left).toBeGreaterThanOrEqual(0);
    expect(tipRect.right).toBeLessThanOrEqual(window.innerWidth);

    plot.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }));
    expect(tooltip.hidden).toBe(true);
  });

  it('pins the tooltip on touch and dismisses it on an outside tap', async () => {
    registerChartRenderer(barChartRenderer);
    const chart = createChart('bar');
    await chart.updateComplete;
    await chart.updateComplete;

    const plot = chart.shadowRoot?.querySelector<HTMLElement>('[part~="plot"]');
    const tooltip = chart.shadowRoot?.querySelector<HTMLElement>('[part~="tooltip"]');
    const mark = chart.shadowRoot?.querySelector('rect[part~="mark"]');
    if (!plot || !tooltip || !mark) return;
    const plotRect = plot.getBoundingClientRect();
    const x = Number(mark.getAttribute('x')) + Number(mark.getAttribute('width')) / 2;
    const y = Number(mark.getAttribute('y')) + Number(mark.getAttribute('height')) / 2;
    const clientX = plotRect.left + (x / 720) * plotRect.width;
    const clientY = plotRect.top + (y / 360) * plotRect.height;

    plot.dispatchEvent(
      new PointerEvent('pointerdown', {
        pointerType: 'touch',
        clientX,
        clientY,
        bubbles: true,
        composed: true,
      }),
    );
    expect(tooltip.hidden).toBe(false);
    expect(tooltip.textContent).toContain('Alpha · Q1: 12');

    plot.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }));
    expect(tooltip.hidden).toBe(false);

    document.body.dispatchEvent(
      new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true, composed: true }),
    );
    expect(tooltip.hidden).toBe(true);
  });

  it('animates marks between data sets', async () => {
    registerChartRenderer(barChartRenderer);
    const chart = createChart('bar');
    chart.style.setProperty('--lm-chart-animation-ms', '400');
    await chart.updateComplete;
    await chart.updateComplete;

    const height = (): number => {
      const mark = chart.shadowRoot?.querySelector('rect[part~="mark"]');
      return Number(mark?.getAttribute('height'));
    };
    const before = height();
    chart.series = [
      { id: 'alpha', label: 'Alpha', values: [30, 10, 25, 20] },
      { id: 'beta', label: 'Beta', values: [5, 20, 10, 30] },
    ];
    await chart.updateComplete;
    const start = height();
    expect(start).toBeCloseTo(before, 1);

    await new Promise((resolve) => setTimeout(resolve, 150));
    const middle = height();
    await new Promise((resolve) => setTimeout(resolve, 400));
    const end = height();
    expect(middle).not.toBe(start);
    expect(middle).not.toBe(end);
    expect(end).not.toBe(start);
  });

  it('animates rectangle corner radius between data sets', async () => {
    const renderer: ChartRenderer = {
      id: 'rounded',
      layout: ({ spec }) => {
        const radius = spec.series[0]?.values?.[0] ?? 0;
        return {
          marks: [
            {
              kind: 'rect',
              x: 0,
              y: 0,
              width: 100,
              height: 60,
              ...(radius > 0 ? { radius } : {}),
              series: 0,
            },
          ],
        };
      },
    };
    const chart = createChart('rounded');
    chart.renderers = [renderer];
    chart.series = [{ id: 'alpha', label: 'Alpha', values: [2] }];
    chart.style.setProperty('--lm-chart-animation-ms', '400');
    await chart.updateComplete;
    await chart.updateComplete;

    const radius = (): number => {
      const mark = chart.shadowRoot?.querySelector('rect[part~="mark"]');
      return Number(mark?.getAttribute('rx'));
    };
    expect(radius()).toBe(2);

    chart.series = [{ id: 'alpha', label: 'Alpha', values: [10] }];
    await chart.updateComplete;
    expect(radius()).toBeCloseTo(2, 1);

    await new Promise((resolve) => setTimeout(resolve, 150));
    const middle = radius();
    await new Promise((resolve) => setTimeout(resolve, 400));
    const end = radius();
    expect(middle).toBeGreaterThan(2);
    expect(middle).toBeLessThan(10);
    expect(end).toBe(10);

    chart.series = [{ id: 'alpha', label: 'Alpha', values: [0] }];
    await chart.updateComplete;
    expect(chart.shadowRoot?.querySelector('rect[part~="mark"]')?.getAttribute('rx')).toBeNull();
  });

  it('fades marks when the data set changes structure', async () => {
    registerChartRenderer(barChartRenderer);
    const chart = createChart('bar');
    chart.style.setProperty('--lm-chart-animation-ms', '400');
    await chart.updateComplete;
    await chart.updateComplete;

    chart.series = [{ id: 'alpha', label: 'Alpha', values: [30, 10, 25, 20] }];
    await chart.updateComplete;
    const opacity = (): string | null =>
      chart.shadowRoot?.querySelector('rect[part~="mark"]')?.getAttribute('opacity') ?? null;
    expect(opacity()).toBe('0');

    await new Promise((resolve) => setTimeout(resolve, 150));
    const middle = Number(opacity());
    expect(middle).toBeGreaterThan(0);
    expect(middle).toBeLessThan(1);

    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(opacity()).toBeNull();
    expect(chart.shadowRoot?.querySelectorAll('rect[part~="mark"]')).toHaveLength(4);
  });

  it('supports RTL without overflowing', async () => {
    document.documentElement.dir = 'rtl';
    registerChartRenderer(barChartRenderer);
    const chart = createChart('bar');
    await chart.updateComplete;
    await chart.updateComplete;

    const root = document.documentElement;
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
    await expectAxeClean();
  });

  it('renders bento tiles, labels and table axe clean in light and dark themes', async () => {
    registerChartRenderer(bentoChartRenderer);
    const chart = createChart('bento');
    chart.label = 'Traffic by channel';
    chart.categories = ['Catalog', 'API', 'Search', 'Storage', 'Other'];
    chart.series = [{ id: 'usage', label: 'Usage', values: [50, 12.5, 12.5, 12.5, 12.5] }];
    await chart.updateComplete;
    await chart.updateComplete;

    expect(chart.shadowRoot?.querySelectorAll('rect[part~="mark"]')).toHaveLength(5);
    expect(chart.shadowRoot?.querySelectorAll('[part~="label"]').length).toBeGreaterThan(0);
    expect(chart.shadowRoot?.querySelectorAll('[part~="legend-item"]')).toHaveLength(5);
    expect(chart.shadowRoot?.querySelectorAll('tfoot td')).toHaveLength(2);

    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await chart.updateComplete;
      await expectAxeClean();
    }
  });

  it('keeps bento labels inside the plot in a narrow mobile container', async () => {
    registerChartRenderer(bentoChartRenderer);
    setViewport('mobile');
    const chart = createChart('bento');
    chart.categories = ['Catalog', 'API', 'Search', 'Storage', 'Other'];
    chart.series = [{ id: 'usage', label: 'Usage', values: [50, 12.5, 12.5, 12.5, 12.5] }];
    const main = chart.parentElement;
    if (main) main.style.maxInlineSize = '320px';
    await chart.updateComplete;
    await chart.updateComplete;

    const root = document.documentElement;
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
    const plot = chart.shadowRoot?.querySelector('[part~="plot"]');
    const plotRect = plot?.getBoundingClientRect();
    const labels = [...(chart.shadowRoot?.querySelectorAll('[part~="label"]') ?? [])];
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) {
      const rect = label.getBoundingClientRect();
      expect(rect.left).toBeGreaterThanOrEqual((plotRect?.left ?? 0) - 1);
      expect(rect.right).toBeLessThanOrEqual((plotRect?.right ?? 0) + 1);
    }
    await expectAxeClean();
  });

  it('supports bento in RTL and forced-colors marker CSS', async () => {
    document.documentElement.dir = 'rtl';
    registerChartRenderer(bentoChartRenderer);
    const chart = createChart('bento');
    chart.categories = ['Catalog', 'API', 'Search', 'Storage', 'Other'];
    chart.series = [{ id: 'usage', label: 'Usage', values: [50, 12.5, 12.5, 12.5, 12.5] }];
    await chart.updateComplete;
    await chart.updateComplete;
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
    expect(chartStyles.cssText).toContain('forced-colors: active');
    expect(chartStyles.cssText).toContain('.label-text');
    expect(chartStyles.cssText).toContain('.description');
    await expectAxeClean();
  });

  it('keeps the fallback readable and axe clean without a renderer', async () => {
    const chart = createChart('line');
    await chart.updateComplete;
    await chart.updateComplete;

    expect(chart.shadowRoot?.querySelectorAll('[part~="mark"]')).toHaveLength(0);
    expect(chart.shadowRoot?.querySelector('[part~="message"]')).not.toBeNull();
    await expectAxeClean();
  });

  it('renders radar polygons, labels and table axe clean across themes, mobile and RTL', async () => {
    registerChartRenderer(radarChartRenderer);
    const chart = createChart('radar');
    chart.label = 'Service health';
    chart.categories = ['Speed', 'Reliability', 'Cost', 'Comfort', 'Safety'];
    chart.series = [
      { id: 'alpha', label: 'Alpha', values: [80, 60, 90, 70, 50] },
      { id: 'beta', label: 'Beta', values: [60, 85, 55, 75, 95] },
    ];
    await chart.updateComplete;
    await chart.updateComplete;

    expect(chart.shadowRoot?.querySelectorAll('circle[part~="mark"]')).toHaveLength(10);
    expect(chart.shadowRoot?.querySelectorAll('[part~="label"]')).toHaveLength(9);
    expect(chart.shadowRoot?.querySelectorAll('[part~="legend-item"]')).toHaveLength(2);

    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await chart.updateComplete;
      await expectAxeClean();
    }

    setViewport('mobile');
    document.documentElement.dir = 'rtl';
    await chart.updateComplete;
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
    const plot = chart.shadowRoot?.querySelector('[part~="plot"]');
    const plotRect = plot?.getBoundingClientRect();
    for (const label of [...(chart.shadowRoot?.querySelectorAll('[part~="label"]') ?? [])]) {
      const rect = label.getBoundingClientRect();
      expect(rect.left).toBeGreaterThanOrEqual((plotRect?.left ?? 0) - 1);
      expect(rect.right).toBeLessThanOrEqual((plotRect?.right ?? 0) + 1);
      expect(rect.top).toBeGreaterThanOrEqual((plotRect?.top ?? 0) - 1);
      expect(rect.bottom).toBeLessThanOrEqual((plotRect?.bottom ?? 0) + 1);
    }
    await expectAxeClean();
  });

  it('supports RTL, localized messages and forced-colors CSS', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    document.documentElement.dir = 'rtl';
    const chart = createChart('line');
    chart.label = '';
    await chart.updateComplete;
    await chart.updateComplete;

    expect(chart.shadowRoot?.querySelector('[part~="message"]')?.textContent).toContain(
      'Registra un renderer de gráfico',
    );

    chart.loading = true;
    await chart.updateComplete;
    expect(chart.shadowRoot?.querySelector('[part~="message"]')?.textContent).toContain(
      'Cargando datos del gráfico',
    );

    chart.loading = false;
    chart.series = [];
    chart.categories = [];
    await chart.updateComplete;
    expect(chart.shadowRoot?.querySelector('[part~="message"]')?.textContent).toContain(
      'Sin datos',
    );

    chart.series = SERIES;
    chart.categories = CATEGORIES;
    registerChartRenderer(lineChartRenderer);
    await chart.updateComplete;
    await chart.updateComplete;
    expect(chart.shadowRoot?.querySelector('[part~="legend"]')?.getAttribute('aria-label')).toBe(
      'Leyenda',
    );
    expect(chart.shadowRoot?.querySelector('table caption')?.textContent).toContain(
      'Datos del gráfico',
    );
    expect(chart.matches(':dir(rtl)')).toBe(true);

    const styles = chartStyles.cssText;
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('CanvasText');
    expect(styles).toContain('inset-inline-start');
    expect(styles).not.toContain('animation:');
    await configureLumbreLocalization({ locale: 'en' });
  });

  it('disables mark animation when reduced motion is requested', async () => {
    const original = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: (query: string) =>
        query === '(prefers-reduced-motion: reduce)'
          ? ({ matches: true, media: query } as MediaQueryList)
          : original.call(window, query),
    });
    try {
      registerChartRenderer(barChartRenderer);
      const chart = createChart('bar');
      chart.style.setProperty('--lm-chart-animation-ms', '400');
      await chart.updateComplete;
      await chart.updateComplete;

      const height = (): number =>
        Number(chart.shadowRoot?.querySelector('rect[part~="mark"]')?.getAttribute('height'));
      const before = height();
      chart.series = [
        { id: 'alpha', label: 'Alpha', values: [30, 10, 25, 20] },
        { id: 'beta', label: 'Beta', values: [5, 20, 10, 30] },
      ];
      await chart.updateComplete;
      const start = height();
      expect(start).not.toBeCloseTo(before, 1);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(height()).toBeCloseTo(start, 1);
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: original,
      });
    }
  });

  it.each(['candlestick', 'ohlc'])(
    'has no axe violations for the %s finance renderer in light and dark themes',
    async (type) => {
      for (const renderer of FINANCE_RENDERERS) registerChartRenderer(renderer);
      const chart = createFinanceChart(type);
      await chart.updateComplete;
      await chart.updateComplete;
      expect(chart.shadowRoot?.querySelectorAll('[part~="mark"]').length).toBeGreaterThan(0);

      for (const theme of ['light', 'dark'] as const) {
        document.documentElement.dataset.lmTheme = theme;
        await chart.updateComplete;
        await expectAxeClean();
      }
    },
  );

  it('shows finance OHLC tooltip values within the viewport', async () => {
    registerChartRenderer(candlestickChartRenderer);
    const chart = createFinanceChart('candlestick');
    await chart.updateComplete;
    await chart.updateComplete;

    const plot = chart.shadowRoot?.querySelector<HTMLElement>('[part~="plot"]');
    const tooltip = chart.shadowRoot?.querySelector<HTMLElement>('[part~="tooltip"]');
    const wick = chart.shadowRoot?.querySelector('path[part~="mark"]');
    if (!plot || !tooltip || !wick) return;
    const match = /^M([\d.]+)\s/.exec(wick.getAttribute('d') ?? '');
    expect(match).not.toBeNull();
    const plotRect = plot.getBoundingClientRect();
    const frameX = Number(match?.[1]);
    plot.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: plotRect.left + (frameX / 720) * plotRect.width,
        clientY: plotRect.top + plotRect.height / 2,
        bubbles: true,
      }),
    );
    expect(tooltip.hidden).toBe(false);
    expect(tooltip.textContent).toContain('Day 10 · ▲');
    expect(tooltip.textContent).toContain('Open: $100');
    expect(tooltip.textContent).toContain('High: $108');
    expect(tooltip.textContent).toContain('Low: $98');
    expect(tooltip.textContent).toContain('Close: $105');
    expect(tooltip.textContent).toContain('Volume: 1200 sh');
    const tipRect = tooltip.getBoundingClientRect();
    expect(tipRect.left).toBeGreaterThanOrEqual(0);
    expect(tipRect.right).toBeLessThanOrEqual(window.innerWidth);
  });

  it('keeps finance charts inside mobile, RTL and narrowed containers', async () => {
    for (const renderer of FINANCE_RENDERERS) registerChartRenderer(renderer);
    setViewport('mobile');
    document.documentElement.dir = 'rtl';
    const chart = createFinanceChart('candlestick');
    const main = chart.parentElement;
    if (main) main.style.maxInlineSize = '320px';
    await chart.updateComplete;
    await chart.updateComplete;

    const root = document.documentElement;
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
    const plot = chart.shadowRoot?.querySelector<HTMLElement>('[part~="plot"]');
    expect(plot?.getBoundingClientRect().width ?? 0).toBeLessThanOrEqual(320);
    expect(chart.matches(':dir(rtl)')).toBe(true);
    await expectAxeClean();
  });

  it('renders horizontal bars with axe-clean layout on mobile and in RTL', async () => {
    registerChartRenderer(barChartRenderer);
    setViewport('mobile');
    document.documentElement.dir = 'rtl';
    const main = document.createElement('main');
    main.style.inlineSize = '100%';
    main.style.maxInlineSize = '320px';
    const chart = document.createElement('lm-chart') as LmChart;
    chart.type = 'bar';
    chart.orientation = 'horizontal';
    chart.label = 'Revenue by team';
    chart.xLabel = 'Revenue';
    chart.yLabel = 'Team';
    chart.categories = ['Platform', 'Growth', 'Support'];
    chart.series = [{ id: 'revenue', label: 'Revenue', values: [42, 28, 18] }];
    main.append(chart);
    document.body.append(main);
    await chart.updateComplete;
    await chart.updateComplete;

    const root = document.documentElement;
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
    const bars = [...(chart.shadowRoot?.querySelectorAll('rect[part~="mark"]') ?? [])];
    expect(bars).toHaveLength(3);
    for (const bar of bars) {
      expect(Number(bar.getAttribute('width'))).toBeGreaterThan(Number(bar.getAttribute('height')));
    }
    const labels = [...(chart.shadowRoot?.querySelectorAll('.tick-y') ?? [])].map((tick) =>
      tick.textContent?.trim(),
    );
    expect(labels).toEqual(['Platform', 'Growth', 'Support']);
    await expectAxeClean();
  });

  it('localizes finance descriptions, legend, table, tooltip and error in Spanish', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    registerChartRenderer(candlestickChartRenderer);
    const chart = createFinanceChart('candlestick');
    await chart.updateComplete;
    await chart.updateComplete;

    expect(chart.shadowRoot?.querySelector('[part~="description"]')?.textContent?.trim()).toBe(
      'Gráfico de velas OHLC',
    );
    const legends = [...(chart.shadowRoot?.querySelectorAll('[part~="legend-item"]') ?? [])].map(
      (item) => item.textContent?.trim(),
    );
    expect(legends).toEqual(['Alcista', 'Bajista']);
    const headers = [...(chart.shadowRoot?.querySelectorAll('thead th') ?? [])].map((cell) =>
      cell.textContent?.trim(),
    );
    expect(headers).toEqual([
      'Intervalo',
      'Apertura',
      'Máximo',
      'Mínimo',
      'Cierre',
      'Variación',
      'Volumen',
    ]);
    const plot = chart.shadowRoot?.querySelector<HTMLElement>('[part~="plot"]');
    const tooltip = chart.shadowRoot?.querySelector<HTMLElement>('[part~="tooltip"]');
    const wick = chart.shadowRoot?.querySelector('path[part~="mark"]');
    if (!plot || !tooltip || !wick) return;
    const frameX = Number(/^M([\d.]+)\s/.exec(wick.getAttribute('d') ?? '')?.[1]);
    const plotRect = plot.getBoundingClientRect();
    plot.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: plotRect.left + (frameX / 720) * plotRect.width,
        clientY: plotRect.top + plotRect.height / 2,
        bubbles: true,
      }),
    );
    expect(tooltip.textContent).toContain('Apertura: $100');
    expect(tooltip.textContent).toMatch(/Variación: \+5\s?%/);
    expect(tooltip.textContent).toContain('Volumen: 1200 sh');

    chart.error = true;
    await chart.updateComplete;
    expect(chart.shadowRoot?.querySelector('[part~="message"]')?.textContent).toBe(
      'No se pudieron cargar los datos del gráfico',
    );
    await configureLumbreLocalization({ locale: 'en' });
  });
});
