// Generated from the playground demo sections. Each module owns its imports.
import '@lumbre-ui/components/chart';
import '@lumbre-ui/components/select';
import { registerChartRenderer } from '@lumbre-ui/components/chart';
import { allChartRenderers } from '@lumbre-ui/components/chart/renderers/all';
import { mercatorProjection } from '@lumbre-ui/components/chart/projections';
import { getLocale } from '@lumbre-ui/core/i18n';
import type { LmChart, LmSelect } from '@lumbre-ui/components';

const markup = `
    <section class="section" data-page="chart">
      <h2>Chart</h2>
      <div class="demo-controls">
        <lm-select id="chart-type" label="Chart type" value="bar">
          <option value="bar">Bar</option>
          <option value="line">Line</option>
          <option value="area">Area</option>
          <option value="pie">Pie</option>
          <option value="donut">Donut</option>
          <option value="heatmap">Heatmap</option>
          <option value="choropleth">Choropleth</option>
          <option value="bento">Bento</option>
          <option value="radar">Radar</option>
          <option value="candlestick">Candlestick</option>
          <option value="ohlc">OHLC bars</option>
        </lm-select>
        <lm-select id="chart-data" label="Dataset" value="revenue">
          <option value="revenue">Revenue · 3 series × 4 quarters</option>
          <option value="growth">Growth · 3 series × 4 quarters</option>
          <option value="mixed">Mixed signs · 3 series × 4 quarters</option>
          <option value="traffic">Traffic · 1 series × 4 sources</option>
          <option value="traffic-alt">Traffic alt · 1 series × 4 sources</option>
          <option value="activity">Activity · 7 days × 8 hours</option>
          <option value="activity-alt">Activity alt · 7 days × 8 hours</option>
          <option value="regions">Regions · 5 areas</option>
          <option value="regions-alt">Regions alt · 5 areas</option>
          <option value="bento">Bento · weighted tiles</option>
          <option value="radar">Radar · 5 metrics × 2 series</option>
        </lm-select>
        <lm-select id="chart-pattern" label="Pattern" value="solid">
          <option value="solid">Solid</option>
          <option value="lines">Lines</option>
          <option value="dots">Dots</option>
        </lm-select>
        <lm-select id="chart-legend" label="Legend" value="yes">
          <option value="yes">Legend on</option>
          <option value="no">Legend off</option>
        </lm-select>
        <lm-select id="chart-stack" label="Stacking" value="none">
          <option value="none">Grouped</option>
          <option value="stacked">Stacked</option>
          <option value="percent">Percent</option>
        </lm-select>
        <lm-select id="chart-orientation" label="Bar orientation" value="vertical">
          <option value="vertical">Vertical</option>
          <option value="horizontal">Horizontal</option>
        </lm-select>
        <lm-select id="chart-range" label="Finance range" value="all">
          <option value="all">All sessions</option>
          <option value="10">Last 10 sessions</option>
          <option value="5">Last 5 sessions</option>
        </lm-select>
      </div>
      <lm-chart
        id="chart-demo"
        label="Revenue by quarter"
        x-label="Quarter"
        y-label="Revenue"
        style="margin-block-start: var(--lm-space-4); max-inline-size: 40rem"
      ></lm-chart>
      <p id="chart-status" class="muted"></p>
      <p class="muted">
        Every type is a renderer registered by this page, including candlestick/OHLC markers and
        horizontal bars. Without a renderer the chart keeps its accessible data table and explains
        the missing engine instead of drawing an empty box.
      </p>

      <h3>Diverging stack</h3>
      <p class="muted">
        Positives stack up and negatives stack down from the same baseline. The axis keeps both
        sides and the table keeps the original values.
      </p>
      <lm-chart
        id="chart-diverging"
        type="bar"
        stack="stacked"
        label="Profit and loss by quarter"
        x-label="Quarter"
        y-label="Amount"
        style="margin-block-start: var(--lm-space-3); max-inline-size: 40rem"
      ></lm-chart>

      <h3>Percent area</h3>
      <p class="muted">
        <code>stack="percent"</code> turns each category into shares of its absolute total and
        formats the value axis as percentages.
      </p>
      <lm-chart
        id="chart-percent"
        type="area"
        stack="percent"
        label="Revenue share by quarter"
        x-label="Quarter"
        style="margin-block-start: var(--lm-space-3); max-inline-size: 40rem"
      ></lm-chart>

      <h3>Activity heatmap</h3>
      <p class="muted">
        A categorical matrix: each row is a series and each cell uses the first series color at an
        opacity derived from its value. The legend is a sequential scale and the accessible table
        keeps every raw value.
      </p>
      <lm-chart
        id="chart-heatmap"
        type="heatmap"
        label="Commits by weekday and hour"
        x-label="Hour"
        y-label="Weekday"
        style="margin-block-start: var(--lm-space-3); max-inline-size: 40rem"
      ></lm-chart>

      <h3>Choropleth</h3>
      <p class="muted">
        Region values color the projected polygons, geographic or schematic. The projection is an
        opt-in object from <code>chart/projections</code>; without features or projection the chart
        keeps its table and explains the missing renderer support.
      </p>
      <lm-chart
        id="chart-geo"
        type="choropleth"
        label="Population by region"
        style="margin-block-start: var(--lm-space-3); max-inline-size: 40rem"
      ></lm-chart>

      <h3>Bento</h3>
      <p class="muted">
        Weighted tiles packed as a squarified treemap: each tile area is proportional to its value.
        Labels appear when a tile fits, and the table lists each value and its share of the total.
      </p>
      <lm-chart
        id="chart-bento"
        type="bento"
        label="Traffic by channel"
        style="margin-block-start: var(--lm-space-3); max-inline-size: 40rem"
      ></lm-chart>

      <h3>Radar</h3>
      <p class="muted">
        One axis per category and one straight-sided polygon per series over optional grid rings,
        numeric labels and a table with every raw value.
      </p>
      <lm-chart
        id="chart-radar"
        type="radar"
        label="Service health"
        style="margin-block-start: var(--lm-space-3); max-inline-size: 40rem"
      ></lm-chart>
    </section>

`;

export function render(): string {
  return markup;
}

export function setup(): void {
  for (const renderer of allChartRenderers) registerChartRenderer(renderer);

  const chartDemo = document.querySelector<LmChart>('#chart-demo');
  const chartType = document.querySelector<LmSelect>('#chart-type');
  const chartPattern = document.querySelector<LmSelect>('#chart-pattern');
  const chartLegend = document.querySelector<LmSelect>('#chart-legend');
  const chartStack = document.querySelector<LmSelect>('#chart-stack');
  const chartOrientation = document.querySelector<LmSelect>('#chart-orientation');
  const chartRange = document.querySelector<LmSelect>('#chart-range');
  const chartData = document.querySelector<LmSelect>('#chart-data');
  const chartDiverging = document.querySelector<LmChart>('#chart-diverging');
  const chartPercent = document.querySelector<LmChart>('#chart-percent');
  const chartHeatmap = document.querySelector<LmChart>('#chart-heatmap');
  const chartGeo = document.querySelector<LmChart>('#chart-geo');
  const chartBento = document.querySelector<LmChart>('#chart-bento');
  const chartRadar = document.querySelector<LmChart>('#chart-radar');
  const chartStatus = document.querySelector<HTMLElement>('#chart-status');

  const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];
  const SOURCES = ['Direct', 'Search', 'Social', 'Referral'];
  const HOURS = ['08', '10', '12', '14', '16', '18', '20', '22'];
  const REGION_IDS = ['nw', 'ne', 'sw', 'sc', 'se'];

  interface ChartDataset {
    categories: readonly string[];
    series: ReadonlyArray<{ id?: string; label: string; values: readonly number[] }>;
  }

  const CHART_DATASETS: Record<string, ChartDataset> = {
    revenue: {
      categories: QUARTERS,
      series: [
        { id: 'alpha', label: 'Alpha', values: [12, 18, 9, 24] },
        { id: 'beta', label: 'Beta', values: [7, 14, 21, 11] },
        { id: 'gamma', label: 'Gamma', values: [4, 6, 2, 8] },
      ],
    },
    growth: {
      categories: QUARTERS,
      series: [
        { id: 'alpha', label: 'Alpha', values: [8, 14, 19, 27] },
        { id: 'beta', label: 'Beta', values: [5, 11, 17, 24] },
        { id: 'gamma', label: 'Gamma', values: [3, 9, 15, 22] },
      ],
    },
    mixed: {
      categories: QUARTERS,
      series: [
        { id: 'alpha', label: 'Alpha', values: [12, 18, -9, 24] },
        { id: 'beta', label: 'Beta', values: [7, -14, 21, 11] },
        { id: 'gamma', label: 'Gamma', values: [-4, 6, -2, -8] },
      ],
    },
    traffic: {
      categories: SOURCES,
      series: [{ id: 'sessions', label: 'Sessions', values: [420, 310, 190, 120] }],
    },
    'traffic-alt': {
      categories: SOURCES,
      series: [{ id: 'sessions', label: 'Sessions', values: [280, 390, 240, 160] }],
    },
    activity: {
      categories: HOURS,
      series: [
        { id: 'mon', label: 'Mon', values: [4, 9, 14, 11, 8, 5, 2, 1] },
        { id: 'tue', label: 'Tue', values: [6, 12, 18, 15, 10, 7, 3, 1] },
        { id: 'wed', label: 'Wed', values: [5, 11, 21, 17, 12, 8, 4, 2] },
        { id: 'thu', label: 'Thu', values: [7, 14, 19, 16, 11, 6, 3, 1] },
        { id: 'fri', label: 'Fri', values: [3, 8, 13, 10, 7, 4, 2, 0] },
        { id: 'sat', label: 'Sat', values: [1, 2, 4, 5, 3, 2, 1, 0] },
        { id: 'sun', label: 'Sun', values: [0, 1, 2, 3, 2, 1, 0, 0] },
      ],
    },
    'activity-alt': {
      categories: HOURS,
      series: [
        { id: 'mon', label: 'Mon', values: [1, 4, 8, 16, 21, 12, 6, 2] },
        { id: 'tue', label: 'Tue', values: [2, 6, 11, 19, 24, 15, 8, 3] },
        { id: 'wed', label: 'Wed', values: [1, 5, 10, 18, 23, 14, 7, 2] },
        { id: 'thu', label: 'Thu', values: [2, 7, 13, 21, 26, 17, 9, 3] },
        { id: 'fri', label: 'Fri', values: [2, 5, 9, 15, 20, 11, 5, 1] },
        { id: 'sat', label: 'Sat', values: [0, 1, 3, 7, 9, 5, 2, 0] },
        { id: 'sun', label: 'Sun', values: [0, 0, 1, 3, 5, 3, 1, 0] },
      ],
    },
    regions: {
      categories: REGION_IDS,
      series: [{ id: 'population', label: 'Population', values: [12, 24, 9, 18, 15] }],
    },
    'regions-alt': {
      categories: REGION_IDS,
      series: [{ id: 'density', label: 'Density', values: [30, 12, 22, 8, 17] }],
    },
    bento: {
      categories: ['Catalog', 'API', 'Search', 'Storage', 'Other'],
      series: [{ id: 'usage', label: 'Usage', values: [50, 12.5, 12.5, 12.5, 12.5] }],
    },
    radar: {
      categories: ['Speed', 'Reliability', 'Cost', 'Comfort', 'Safety'],
      series: [
        { id: 'alpha', label: 'Alpha', values: [80, 60, 90, 70, 50] },
        { id: 'beta', label: 'Beta', values: [60, 85, 55, 75, 95] },
      ],
    },
  };

  const GEO_FEATURES = [
    {
      id: 'nw',
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [-10, 48],
            [0, 48],
            [0, 58],
            [-10, 58],
            [-10, 48],
          ],
        ],
      },
    },
    {
      id: 'ne',
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [0, 48],
            [12, 48],
            [12, 58],
            [0, 58],
            [0, 48],
          ],
        ],
      },
    },
    {
      id: 'sw',
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [-10, 38],
            [0, 38],
            [0, 48],
            [-10, 48],
            [-10, 38],
          ],
        ],
      },
    },
    {
      id: 'sc',
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [0, 38],
            [8, 38],
            [8, 48],
            [0, 48],
            [0, 38],
          ],
        ],
      },
    },
    {
      id: 'se',
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [8, 38],
            [18, 38],
            [18, 48],
            [8, 48],
            [8, 38],
          ],
        ],
      },
    },
  ];

  const FINANCE_TYPES = new Set(['candlestick', 'ohlc']);
  const roundPrice = (value: number): number => Math.round(value * 100) / 100;
  const PRICE_SESSIONS: Array<{
    x: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }> = [];
  {
    let date = new Date(Date.UTC(2026, 0, 5));
    let previous = 100;
    for (let index = 0; PRICE_SESSIONS.length < 20; index += 1) {
      const day = date.getUTCDay();
      if (day === 0 || day === 6) {
        date = new Date(date.getTime() + 86400000);
        continue;
      }
      const open = roundPrice(previous + Math.sin(index * 1.3) * 1.2);
      const close = roundPrice(open + Math.sin(index * 0.9 + 0.5) * 2.4);
      const high = roundPrice(Math.max(open, close) + 0.8 + Math.abs(Math.cos(index)) * 1.1);
      const low = roundPrice(Math.min(open, close) - 0.7 - Math.abs(Math.sin(index * 0.7)) * 1.2);
      const volume = Math.round(1200 + Math.abs(Math.sin(index * 0.8)) * 1800 + index * 40);
      PRICE_SESSIONS.push({ x: date.getTime(), open, high, low, close, volume });
      previous = close;
      date = new Date(date.getTime() + 86400000);
    }
  }

  function updateChartDemo(): void {
    if (!chartDemo) return;
    const type = chartType?.value || 'bar';
    const pattern = (chartPattern?.value || 'solid') as 'solid' | 'lines' | 'dots';
    const datasetKey = chartData?.value || 'revenue';
    const dataset = CHART_DATASETS[datasetKey] ?? CHART_DATASETS.revenue!;
    chartDemo.type = type;
    chartDemo.legend = chartLegend?.value !== 'no';
    if (FINANCE_TYPES.has(type)) {
      const rangeKey = chartRange?.value || 'all';
      const count = rangeKey === '10' ? 10 : rangeKey === '5' ? 5 : PRICE_SESSIONS.length;
      const firstIndex = Math.max(0, PRICE_SESSIONS.length - count);
      const locale = getLocale();
      const dateFormatter = new Intl.DateTimeFormat(locale, {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });
      const priceFormatter = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 2,
      });
      const volumeFormatter = new Intl.NumberFormat(locale, {
        notation: 'compact',
        maximumFractionDigits: 1,
      });
      chartDemo.categories = [];
      chartDemo.series = [];
      chartDemo.ohlc = PRICE_SESSIONS.map((item) => ({ ...item }));
      chartDemo.geo = undefined;
      chartDemo.stack = 'none';
      chartDemo.orientation = 'vertical';
      chartDemo.xMin = rangeKey === 'all' ? undefined : PRICE_SESSIONS[firstIndex]?.x;
      chartDemo.xMax =
        rangeKey === 'all' ? undefined : PRICE_SESSIONS[PRICE_SESSIONS.length - 1]?.x;
      chartDemo.label = 'ACME daily';
      chartDemo.xLabel = 'Session';
      chartDemo.yLabel = 'Price';
      chartDemo.formatX = (value: number) => dateFormatter.format(new Date(value));
      chartDemo.formatValue = (value: number) => priceFormatter.format(value);
      chartDemo.formatVolume = (value: number) => volumeFormatter.format(value);
      if (chartStatus) {
        chartStatus.textContent = `${type} · prices · ${
          rangeKey === 'all' ? 'all sessions' : `last ${count} sessions`
        } · ${chartDemo.legend ? 'legend on' : 'legend off'}`;
      }
      return;
    }

    chartDemo.ohlc = undefined;
    chartDemo.xMin = undefined;
    chartDemo.xMax = undefined;
    chartDemo.formatX = undefined;
    chartDemo.formatValue = undefined;
    chartDemo.formatVolume = undefined;
    chartDemo.label = 'Revenue by quarter';
    chartDemo.xLabel = 'Quarter';
    chartDemo.yLabel = 'Revenue';
    chartDemo.stack = (chartStack?.value || 'none') as 'none' | 'stacked' | 'percent';
    chartDemo.orientation =
      type === 'bar' && chartOrientation?.value === 'horizontal' ? 'horizontal' : 'vertical';
    const regionDataset =
      dataset.categories.length === REGION_IDS.length &&
      dataset.categories.every((category) => REGION_IDS.includes(category));
    const categories = type === 'choropleth' ? REGION_IDS : dataset.categories;
    const series =
      type === 'choropleth' && !regionDataset ? CHART_DATASETS.regions!.series : dataset.series;
    chartDemo.categories = [...categories];
    chartDemo.series = series.map((entry, index) => ({
      ...entry,
      values: [...entry.values],
      pattern: index === 0 ? 'solid' : pattern,
    }));
    chartDemo.geo =
      type === 'choropleth'
        ? { projection: mercatorProjection, features: GEO_FEATURES }
        : undefined;
    if (chartStatus) {
      const scale =
        type === 'heatmap'
          ? 'sequential opacity scale'
          : type === 'choropleth'
            ? 'mercator projection'
            : type === 'bento'
              ? 'weighted tiles'
              : type === 'radar'
                ? 'radial polygons'
                : `${pattern === 'solid' ? 'solid series' : `${pattern} second series`} · ${chartDemo.stack}`;
      const orientation = chartDemo.orientation === 'horizontal' ? 'horizontal' : 'vertical';
      chartStatus.textContent = `${type} · ${datasetKey} · ${chartDemo.legend ? 'legend on' : 'legend off'} · ${scale}${type === 'bar' ? ` · ${orientation}` : ''}`;
    }
  }

  for (const select of [
    chartType,
    chartPattern,
    chartLegend,
    chartStack,
    chartOrientation,
    chartRange,
    chartData,
  ]) {
    select?.addEventListener('lm-change', updateChartDemo);
  }
  updateChartDemo();

  if (chartDiverging) {
    chartDiverging.categories = QUARTERS;
    chartDiverging.series = CHART_DATASETS.mixed!.series;
  }

  if (chartPercent) {
    chartPercent.categories = QUARTERS;
    chartPercent.series = CHART_DATASETS.revenue!.series;
  }

  if (chartGeo) {
    chartGeo.categories = REGION_IDS;
    chartGeo.series = CHART_DATASETS.regions!.series;
    chartGeo.geo = { projection: mercatorProjection, features: GEO_FEATURES };
  }

  if (chartHeatmap) {
    chartHeatmap.categories = CHART_DATASETS.activity!.categories;
    chartHeatmap.series = CHART_DATASETS.activity!.series;
  }

  if (chartBento) {
    chartBento.categories = CHART_DATASETS.bento!.categories;
    chartBento.series = CHART_DATASETS.bento!.series;
  }

  if (chartRadar) {
    chartRadar.categories = CHART_DATASETS.radar!.categories;
    chartRadar.series = CHART_DATASETS.radar!.series;
  }
}
