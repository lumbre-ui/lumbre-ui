import { afterEach, describe, expect, it } from 'vitest';
import { expectAxeClean } from '@test-utils/axe';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { resetViewport, setViewport } from '@test-utils/viewport';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import './financial-chart.js';
import type { LmChart } from '../chart/chart.js';
import type { LmFinancialChart } from './financial-chart.js';
import { financialChartStyles } from './financial-chart.styles.js';

const OHLC = [
  { x: 10, open: 100, high: 108, low: 98, close: 105, volume: 1200 },
  { x: 20, open: 105, high: 106, low: 96, close: 99, volume: 900 },
  { x: 30, open: 99, high: 112, low: 99, close: 110, volume: 1500 },
  { x: 40, open: 110, high: 115, low: 107, close: 113 },
];

function createChart(type: string = 'candlestick'): LmFinancialChart {
  const main = document.createElement('main');
  main.style.inlineSize = '100%';
  main.style.maxInlineSize = '640px';
  const chart = document.createElement('lm-financial-chart') as LmFinancialChart;
  chart.type = type as LmFinancialChart['type'];
  chart.label = 'ACME daily';
  chart.xLabel = 'Session';
  chart.yLabel = 'Price';
  chart.ohlc = OHLC;
  chart.formatX = (value) => `Day ${value}`;
  chart.formatValue = (value) => `$${value}`;
  chart.formatVolume = (value) => `${value} sh`;
  main.append(chart);
  document.body.append(main);
  return chart;
}

function innerChart(chart: LmFinancialChart): LmChart {
  const inner = chart.shadowRoot?.querySelector<LmChart>('lm-chart');
  if (!inner) throw new Error('Missing inner lm-chart');
  return inner;
}

afterEach(() => {
  resetViewport();
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-lm-theme');
  document.documentElement.removeAttribute('dir');
});

describe('lm-financial-chart in the browser', () => {
  it.each(['candlestick', 'ohlc'])(
    'has no axe violations for %s in light and dark themes',
    async (type) => {
      const chart = createChart(type);
      await chart.updateComplete;
      await chart.updateComplete;
      expect(
        innerChart(chart).shadowRoot?.querySelectorAll('[part~="mark"]').length,
      ).toBeGreaterThan(0);
      for (const theme of ['light', 'dark'] as const) {
        document.documentElement.dataset.lmTheme = theme;
        await chart.updateComplete;
        await expectAxeClean();
      }
    },
  );

  it('keeps layout inside mobile, RTL and narrowed containers', async () => {
    setViewport('mobile');
    document.documentElement.dir = 'rtl';
    const chart = createChart('candlestick');
    const main = chart.parentElement;
    if (main) main.style.maxInlineSize = '320px';
    await chart.updateComplete;
    await chart.updateComplete;

    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
    const plot = innerChart(chart).shadowRoot?.querySelector<HTMLElement>('[part~="plot"]');
    expect(plot?.getBoundingClientRect().width ?? 0).toBeLessThanOrEqual(320);
    expect(chart.matches(':dir(rtl)')).toBe(true);
    await expectAxeClean();
  });

  it('forwards accessible description, table parts and localized copy', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    const chart = createChart('candlestick');
    await chart.updateComplete;
    await chart.updateComplete;
    const inner = innerChart(chart);
    expect(inner.shadowRoot?.querySelector('[part~="description"]')?.textContent?.trim()).toBe(
      'Gráfico de velas OHLC',
    );
    const legend = [...(inner.shadowRoot?.querySelectorAll('[part~="legend-item"]') ?? [])].map(
      (item) => item.textContent?.trim(),
    );
    expect(legend).toEqual(['Alcista', 'Bajista']);
    const table = chart.shadowRoot?.querySelector('lm-chart')?.shadowRoot?.querySelector('table');
    expect(table?.querySelector('caption')?.textContent).toContain('ACME daily');
    expect(chart.shadowRoot?.querySelector('lm-chart')?.getAttribute('exportparts')).toContain(
      'plot',
    );

    chart.error = true;
    await chart.updateComplete;
    expect(inner.shadowRoot?.querySelector('[part~="message"]')?.textContent).toBe(
      'No se pudieron cargar los datos del gráfico',
    );
    await configureLumbreLocalization({ locale: 'en' });
  });

  it('renders combined overlays with axe-clean layout and localized legend', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    const chart = createChart('candlestick');
    chart.showVolume = true;
    chart.showCloseLine = true;
    chart.showCloseArea = true;
    chart.showHlc = true;
    chart.showBaseline = true;
    chart.baseline = 104;
    await chart.updateComplete;
    await chart.updateComplete;
    const inner = innerChart(chart);
    expect(inner.shadowRoot?.querySelectorAll('rect[part~="mark"]').length).toBeGreaterThan(0);
    const legend = [...(inner.shadowRoot?.querySelectorAll('[part~="legend-item"]') ?? [])].map(
      (item) => item.textContent?.trim(),
    );
    expect(legend).toContain('Línea base');
    expect(legend).toContain('Volumen');
    await expectAxeClean();
    await configureLumbreLocalization({ locale: 'en' });
  });

  it('has stable styles and exposes the part contract', () => {
    const styles = financialChartStyles.cssText;
    expect(styles).toContain(':host');
    expect(styles).toContain('display: block');
  });
});
