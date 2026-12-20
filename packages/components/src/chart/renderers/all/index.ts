import { areaChartRenderer, barChartRenderer, lineChartRenderer } from '../xy/index.js';
import { donutChartRenderer, pieChartRenderer } from '../polar/index.js';
import { heatmapChartRenderer } from '../heatmap/index.js';
import { choroplethChartRenderer } from '../choropleth/index.js';
import { candlestickChartRenderer, ohlcChartRenderer } from '../finance/index.js';
import type { ChartRenderer } from '../../chart-renderer.js';

/** Every built-in renderer, for documentation and playgrounds only. */
export const allChartRenderers: readonly ChartRenderer[] = [
  lineChartRenderer,
  barChartRenderer,
  areaChartRenderer,
  pieChartRenderer,
  donutChartRenderer,
  heatmapChartRenderer,
  choroplethChartRenderer,
  candlestickChartRenderer,
  ohlcChartRenderer,
];

export { areaChartRenderer, barChartRenderer, lineChartRenderer };
export { donutChartRenderer, pieChartRenderer };
export { heatmapChartRenderer };
export { choroplethChartRenderer };
export { candlestickChartRenderer, ohlcChartRenderer };
