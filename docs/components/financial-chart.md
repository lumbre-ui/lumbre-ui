# Financial chart

Status: **experimental**.

`<lm-financial-chart>` is a focused financial OHLC chart with `candlestick`
and `ohlc` marks built in and toggleable overlays for volume, close line/area,
high-low-close lines and baseline comparison. It owns the financial data
contract, localized OHLC table, accessible description, tooltip and loading,
empty and error states, and composes the shared accessible chart surface. No
global renderer registration is required.

For generic charts or custom renderers use [`lm-chart`](./chart.md). A
financial chart is also available there through the opt-in
`@lumbre-ui/components/chart/renderers/finance` module; `lm-financial-chart` is
the dedicated element for financial products.

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import '@lumbre-ui/components/financial-chart';
```

## Examples

Candlestick chart:

```html
<lm-financial-chart
  label="ACME daily"
  x-label="Session"
  y-label="Price"
  style="max-inline-size: 40rem"
></lm-financial-chart>
```

```ts
const chart = document.querySelector('lm-financial-chart');
const session = Date.UTC(2026, 0, 5);
chart.ohlc = [
  { x: session, open: 100, high: 108, low: 98, close: 105, volume: 1200 },
  { x: session + 86_400_000, open: 105, high: 106, low: 96, close: 99, volume: 900 },
  { x: session + 2 * 86_400_000, open: 99, high: 112, low: 99, close: 110, volume: 1500 },
];
chart.formatX = (value) =>
  new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(value);
chart.formatValue = (value) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(value);
chart.formatVolume = (value) =>
  new Intl.NumberFormat(undefined, { notation: 'compact' }).format(value);
```

Classic OHLC bars:

```html
<lm-financial-chart
  type="ohlc"
  label="ACME OHLC"
  x-label="Session"
  y-label="Price"
></lm-financial-chart>
```

Overlay toggles combine with either main variant: `show-volume` draws
normalized volume bars in the lower band, `show-close-line` and
`show-close-area` layer the close series, `show-hlc` draws high, low and close
lines, and `show-baseline` draws the comparison area against `baseline`:

```html
<lm-financial-chart
  label="ACME daily"
  show-volume
  show-close-line
  show-hlc
  show-baseline
  baseline="100"
  style="max-inline-size: 40rem"
></lm-financial-chart>
```

```ts
const chart = document.querySelector('lm-financial-chart');
chart.showVolume = true;
chart.showCloseLine = true;
chart.showCloseArea = false;
chart.showHlc = true;
chart.showBaseline = true;
chart.baseline = 100;
```

Range selection belongs to the host and maps directly to `xMin`/`xMax`:

```ts
chart.xMin = session;
chart.xMax = session + 86_400_000;
```

Loading, empty and error states:

```html
<lm-financial-chart loading label="Loading ACME"></lm-financial-chart>
<lm-financial-chart empty-text="No sessions yet" label="ACME daily"></lm-financial-chart>
<lm-financial-chart error label="ACME daily"></lm-financial-chart>
```

`ohlc` is a single explicit dataset on the chart. Each entry is
`{ x, open, high, low, close, volume? }`; with `categories`, `x` is the category
index, otherwise it is a numeric/temporal value. `high >= max(open, close)` and
`low <= min(open, close)` are required. `null`, `undefined`, non-finite values
and inconsistent points are skipped as gaps; negative or non-finite volume is
ignored. Numeric x axes stay continuous, so skipped sessions leave space rather
than synthetic points.

Candle width adapts to the available slot and zoom with a visible minimum;
dense data is sampled. Direction never relies on color alone: up candles are
filled and down candles outlined, OHLC up bars are solid and down bars dashed,
and tooltips include ▲/▼ glyphs plus open, high, low, close, change and volume.

Close lines, areas, HLC lines, baseline comparisons and volume bars are also
available as overlay toggles on `lm-financial-chart` (see below), and as
compositions over the same data with `lm-chart`'s `line`, `area` and `bar`
renderers; see [Chart](./chart.md).

## API

| Attribute         | Property        | Type                        | Default             | Description                                   |
| ----------------- | --------------- | --------------------------- | ------------------- | --------------------------------------------- |
| `type`            | `type`          | `'candlestick' \| 'ohlc'`   | `'candlestick'`     | Financial mark variant                        |
| —                 | `ohlc`          | `readonly ChartOhlcEntry[]` | `[]`                | OHLC intervals; invalid entries become gaps   |
| `label`           | `label`         | `string`                    | `''`                | Accessible name and table caption             |
| `x-label`         | `xLabel`        | `string`                    | `''`                | Interval x axis title                         |
| `y-label`         | `yLabel`        | `string`                    | `''`                | Price y axis title                            |
| `x-min`           | `xMin`          | `number`                    | —                   | Lower x bound                                 |
| `x-max`           | `xMax`          | `number`                    | —                   | Upper x bound                                 |
| `y-min`           | `yMin`          | `number`                    | —                   | Lower price bound                             |
| `y-max`           | `yMax`          | `number`                    | —                   | Upper price bound                             |
| `legend`          | `legend`        | `boolean`                   | `true`              | Shows the Up/Down legend                      |
| `grid`            | `grid`          | `boolean`                   | `true`              | Shows grid lines                              |
| `loading`         | `loading`       | `boolean`                   | `false`             | Shows the loading state                       |
| `error`           | `error`         | `boolean`                   | `false`             | Shows the error state instead of data         |
| `empty-text`      | `emptyText`     | `string`                    | `''`                | Overrides the empty message                   |
| `show-volume`     | `showVolume`    | `boolean`                   | `false`             | Overlays volume bars in the lower band        |
| `show-close-line` | `showCloseLine` | `boolean`                   | `false`             | Overlays the close price line                 |
| `show-close-area` | `showCloseArea` | `boolean`                   | `false`             | Overlays the close price area                 |
| `show-hlc`        | `showHlc`       | `boolean`                   | `false`             | Overlays high, low and close lines            |
| `show-baseline`   | `showBaseline`  | `boolean`                   | `false`             | Overlays the baseline area and reference line |
| `baseline`        | `baseline`      | `number`                    | `0`                 | Reference value for the baseline overlay      |
| —                 | `formatValue`   | `(value: number) => string` | `Intl.NumberFormat` | Formats prices, table cells and tooltip       |
| —                 | `formatX`       | `(value: number) => string` | `formatValue`       | Formats numeric/temporal x labels and headers |
| —                 | `formatVolume`  | `(value: number) => string` | `Intl.NumberFormat` | Formats volume in table and tooltip           |

The unknown `type` values fall back to `candlestick`.

## CSS

Parts: `base`, `plot`, `axis`, `axis-title`, `legend`, `legend-item`, `mark`,
`tooltip`, `description`, `table` and `message`.

Component tokens: the chart tokens `--lm-chart-aspect-ratio`,
`--lm-chart-animation-ms`, `--lm-chart-gap`, `--lm-chart-fg`,
`--lm-chart-font`, `--lm-chart-grid`, `--lm-chart-axis`,
`--lm-chart-surface` and `--lm-chart-swatch-color`. Overlays add
`--lm-financial-chart-close`, `--lm-financial-chart-high`,
`--lm-financial-chart-low`, `--lm-financial-chart-volume` and
`--lm-financial-chart-baseline`. Up/down marks use the semantic
`--lm-color-success` and `--lm-color-danger` tokens.

## Accessibility

- The figure carries the accessible name, and the renderer description is
  connected with `aria-describedby`.
- The accessible table is the source of truth: one row per interval with Open,
  High, Low, Close, Change and optional Volume columns, localized through
  `msg()` in English and Spanish.
- The tooltip mirrors the table and adds a ▲/▼ direction glyph. Touch taps pin
  the tooltip and an outside tap or scroll dismisses it.
- Candles and OHLC bars combine color with fill/outline and solid/dashed shape;
  forced-colors maps marks and filled shapes to `CanvasText`.
- Overlay toggles are visual layers over the same accessible table and tooltip;
  the legend lists each enabled overlay and the table remains the source of
  truth for every value.
- Reduced motion disables mark animation, live updates keep focus and table
  values current, and the layout stays inside narrow mobile and RTL containers.
- Empty, loading and error states are visible text; the error message is
  localized.

## Related

- [Chart](./chart.md)
- [Sparkline](./sparkline.md)
- [Card](./card.md)
- [API guidelines](../api-guidelines.md)
