// Generated from the playground demo sections. Each module owns its imports.
import '@lumbre-ui/components/financial-chart';
import '@lumbre-ui/components/select';
import '@lumbre-ui/components/switch';
import { getLocale } from '@lumbre-ui/core/i18n';
import type { LmFinancialChart, LmSelect, LmSwitch } from '@lumbre-ui/components';

const markup = `
    <section class="section" data-page="financial-chart">
      <h2>Financial chart</h2>
      <div class="demo-controls">
        <lm-select id="financial-chart-type" label="Variant" value="candlestick">
          <option value="candlestick">Candlestick</option>
          <option value="ohlc">OHLC bars</option>
        </lm-select>
        <lm-select id="financial-chart-range" label="Range" value="all">
          <option value="all">All sessions</option>
          <option value="10">Last 10 sessions</option>
          <option value="5">Last 5 sessions</option>
        </lm-select>
        <lm-select id="financial-chart-state" label="State" value="data">
          <option value="data">Data</option>
          <option value="loading">Loading</option>
          <option value="empty">Empty</option>
          <option value="error">Error</option>
        </lm-select>
        <lm-select id="financial-chart-baseline" label="Baseline" value="100">
          <option value="100">100</option>
          <option value="104">104</option>
          <option value="0">0</option>
        </lm-select>
        <lm-switch id="financial-chart-volume" label="Volume overlay"></lm-switch>
        <lm-switch id="financial-chart-close-line" label="Close line"></lm-switch>
        <lm-switch id="financial-chart-close-area" label="Close area"></lm-switch>
        <lm-switch id="financial-chart-hlc" label="HLC lines"></lm-switch>
        <lm-switch id="financial-chart-baseline-toggle" label="Baseline overlay"></lm-switch>
      </div>
      <lm-financial-chart
        id="financial-chart-demo"
        label="ACME daily"
        x-label="Session"
        y-label="Price"
        style="margin-block-start: var(--lm-space-4); max-inline-size: 40rem"
      ></lm-financial-chart>
      <p id="financial-chart-status" class="muted"></p>
      <p class="muted">
        The dedicated element owns the OHLC contract, candlestick/OHLC marks, accessible table,
        tooltip and states without registering global renderers.
      </p>
    </section>
`;

export function render(): string {
  return markup;
}

export function setup(): void {
  const chart = document.querySelector<LmFinancialChart>('#financial-chart-demo');
  const typeSelect = document.querySelector<LmSelect>('#financial-chart-type');
  const rangeSelect = document.querySelector<LmSelect>('#financial-chart-range');
  const stateSelect = document.querySelector<LmSelect>('#financial-chart-state');
  const baselineSelect = document.querySelector<LmSelect>('#financial-chart-baseline');
  const volumeSwitch = document.querySelector<LmSwitch>('#financial-chart-volume');
  const closeLineSwitch = document.querySelector<LmSwitch>('#financial-chart-close-line');
  const closeAreaSwitch = document.querySelector<LmSwitch>('#financial-chart-close-area');
  const hlcSwitch = document.querySelector<LmSwitch>('#financial-chart-hlc');
  const baselineSwitch = document.querySelector<LmSwitch>('#financial-chart-baseline-toggle');
  const status = document.querySelector<HTMLElement>('#financial-chart-status');
  if (!chart) return;

  const roundPrice = (value: number): number => Math.round(value * 100) / 100;
  const sessions: Array<{
    x: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }> = [];
  let date = new Date(Date.UTC(2026, 0, 5));
  let previous = 100;
  for (let index = 0; sessions.length < 20; index += 1) {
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
    sessions.push({ x: date.getTime(), open, high, low, close, volume });
    previous = close;
    date = new Date(date.getTime() + 86400000);
  }

  function update(): void {
    if (!chart) return;
    const type = typeSelect?.value === 'ohlc' ? 'ohlc' : 'candlestick';
    const range = rangeSelect?.value || 'all';
    const state = stateSelect?.value || 'data';
    const count = range === '10' ? 10 : range === '5' ? 5 : sessions.length;
    const start = Math.max(0, sessions.length - count);
    const overlays = [
      volumeSwitch?.checked ? 'volume' : '',
      closeLineSwitch?.checked ? 'close line' : '',
      closeAreaSwitch?.checked ? 'close area' : '',
      hlcSwitch?.checked ? 'HLC' : '',
      baselineSwitch?.checked ? 'baseline' : '',
    ].filter(Boolean);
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

    chart.type = type;
    chart.ohlc = state === 'empty' ? [] : sessions.map((item) => ({ ...item }));
    chart.xMin = state === 'data' && range !== 'all' ? sessions[start]?.x : undefined;
    chart.xMax = state === 'data' && range !== 'all' ? sessions[sessions.length - 1]?.x : undefined;
    chart.loading = state === 'loading';
    chart.error = state === 'error';
    chart.showVolume = volumeSwitch?.checked ?? false;
    chart.showCloseLine = closeLineSwitch?.checked ?? false;
    chart.showCloseArea = closeAreaSwitch?.checked ?? false;
    chart.showHlc = hlcSwitch?.checked ?? false;
    chart.showBaseline = baselineSwitch?.checked ?? false;
    chart.baseline = Number(baselineSelect?.value ?? '0');
    chart.formatX = (value: number) => dateFormatter.format(new Date(value));
    chart.formatValue = (value: number) => priceFormatter.format(value);
    chart.formatVolume = (value: number) => volumeFormatter.format(value);
    if (status) {
      status.textContent = `${type} · ${state} · ${
        range === 'all' ? 'all sessions' : `last ${count} sessions`
      }${overlays.length > 0 ? ` · ${overlays.join(', ')}` : ''}`;
    }
  }

  for (const select of [
    typeSelect,
    rangeSelect,
    stateSelect,
    baselineSelect,
    volumeSwitch,
    closeLineSwitch,
    closeAreaSwitch,
    hlcSwitch,
    baselineSwitch,
  ]) {
    select?.addEventListener('lm-change', update);
  }
  update();
}
