import type { MapAdapter } from '@lumbre-ui/components/map';
import type { LmChart } from '@lumbre-ui/components/chart';
import type { LmCode } from '@lumbre-ui/components/code';
import '@lumbre-ui/components/code';
import type { LmCodeEditor } from '@lumbre-ui/components/code-editor';
import type { LmConsole } from '@lumbre-ui/components/console';
import type { LmFinancialChart } from '@lumbre-ui/components/financial-chart';
import type { LmFilePreview } from '@lumbre-ui/components/file-preview';
import type { LmImageEditor } from '@lumbre-ui/components/image-editor';
import type { LmMarkdown } from '@lumbre-ui/components/markdown';
import type { LmScheduler } from '@lumbre-ui/components/scheduler';
import type { LmSchedulerEvent } from '@lumbre-ui/components/scheduler-event';
import type { LmSchedulerResource } from '@lumbre-ui/components/scheduler-resource';
import type { LmSchedulerSlot } from '@lumbre-ui/components/scheduler-slot';
import type { LmSparkline } from '@lumbre-ui/components/sparkline';
import type { LmSvgEditor } from '@lumbre-ui/components/svg-editor';
import type { LmTable } from '@lumbre-ui/components/table';
import type { LmTerminal } from '@lumbre-ui/components/terminal';
import type { LmVectorEditor } from '@lumbre-ui/components/vector-editor';
import { schedulerEditorMarkup, setupSchedulerDemo } from '../playground/scheduler-demo.js';

export interface ComponentPreview {
  /** Static markup for the component in its default configuration. */
  markup: string;
  /** Lazily loads the component entry (and optional opt-in renderers). */
  load: () => Promise<unknown>;
  /** Applies property-only defaults after the markup is connected. */
  setup?: (root: HTMLElement) => void | Promise<void>;
}

const entries = {
  accordion: () => import('@lumbre-ui/components/accordion'),
  alert: () => import('@lumbre-ui/components/alert'),
  badge: () => import('@lumbre-ui/components/badge'),
  'bitmap-editor': () => import('@lumbre-ui/components/bitmap-editor'),
  breadcrumb: () => import('@lumbre-ui/components/breadcrumb'),
  button: () => import('@lumbre-ui/components/button'),
  calendar: () => import('@lumbre-ui/components/calendar'),
  card: () => import('@lumbre-ui/components/card'),
  chart: () => import('@lumbre-ui/components/chart'),
  checkbox: () => import('@lumbre-ui/components/checkbox'),
  code: () => Promise.resolve(),
  'code-editor': () => import('@lumbre-ui/components/code-editor'),
  'color-picker': () => import('@lumbre-ui/components/color-picker'),
  'color-swatch': () => import('@lumbre-ui/components/color-swatch'),
  column: () => import('@lumbre-ui/components/column'),
  console: () => import('@lumbre-ui/components/console'),
  'date-picker': () => import('@lumbre-ui/components/date-picker'),
  'date-range-picker': () => import('@lumbre-ui/components/date-range-picker'),
  details: () => import('@lumbre-ui/components/details'),
  dialog: () => import('@lumbre-ui/components/dialog'),
  divider: () => import('@lumbre-ui/components/divider'),
  drawer: () => import('@lumbre-ui/components/drawer'),
  dropzone: () => import('@lumbre-ui/components/dropzone'),
  editor: () => import('@lumbre-ui/components/editor'),
  'empty-state': () => import('@lumbre-ui/components/empty-state'),
  field: () => import('@lumbre-ui/components/field'),
  'financial-chart': () => import('@lumbre-ui/components/financial-chart'),
  'file-icon': () => import('@lumbre-ui/components/file-icon'),
  'file-picker': () => import('@lumbre-ui/components/file-picker'),
  'file-preview': () => import('@lumbre-ui/components/file-preview'),
  flag: () => import('@lumbre-ui/components/flag'),
  form: () => import('@lumbre-ui/components/form'),
  'format-bytes': () => import('@lumbre-ui/components/format-bytes'),
  'format-date': () => import('@lumbre-ui/components/format-date'),
  'format-number': () => import('@lumbre-ui/components/format-number'),
  'format-phone': () => import('@lumbre-ui/components/format-phone'),
  grid: () => import('@lumbre-ui/components/grid'),
  icon: () => import('@lumbre-ui/components/icon'),
  'image-editor': () => import('@lumbre-ui/components/image-editor'),
  'image-preview': () => import('@lumbre-ui/components/image-preview'),
  input: () => import('@lumbre-ui/components/input'),
  kanban: () => import('@lumbre-ui/components/kanban'),
  keyboard: () => import('@lumbre-ui/components/keyboard'),
  list: () => import('@lumbre-ui/components/list'),
  map: () => import('@lumbre-ui/components/map'),
  markdown: () => import('@lumbre-ui/components/markdown'),
  'media-player': () => import('@lumbre-ui/components/media-player'),
  menu: () => import('@lumbre-ui/components/menu'),
  option: () => import('@lumbre-ui/components/option'),
  'page-grid': () => import('@lumbre-ui/components/page-grid'),
  pagination: () => import('@lumbre-ui/components/pagination'),
  panel: () => import('@lumbre-ui/components/panel'),
  'panel-group': () => import('@lumbre-ui/components/panel-group'),
  'panel-zone': () => import('@lumbre-ui/components/panel-zone'),
  'phone-input': () => import('@lumbre-ui/components/phone-input'),
  popover: () => import('@lumbre-ui/components/popover'),
  progress: () => import('@lumbre-ui/components/progress'),
  prompt: () => import('@lumbre-ui/components/prompt'),
  radio: () => import('@lumbre-ui/components/radio'),
  'radio-group': () => import('@lumbre-ui/components/radio-group'),
  'relative-time': () => import('@lumbre-ui/components/relative-time'),
  row: () => import('@lumbre-ui/components/row'),
  scheduler: () => import('@lumbre-ui/components/scheduler'),
  'scheduler-event': () => import('@lumbre-ui/components/scheduler-event'),
  'scheduler-resource': () => import('@lumbre-ui/components/scheduler-resource'),
  'scheduler-slot': () => import('@lumbre-ui/components/scheduler-slot'),
  scrollbar: () => import('@lumbre-ui/components/scrollbar'),
  select: () => import('@lumbre-ui/components/select'),
  skeleton: () => import('@lumbre-ui/components/skeleton'),
  slider: () => import('@lumbre-ui/components/slider'),
  sparkline: () => import('@lumbre-ui/components/sparkline'),
  spinner: () => import('@lumbre-ui/components/spinner'),
  'svg-editor': () => import('@lumbre-ui/components/svg-editor'),
  switch: () => import('@lumbre-ui/components/switch'),
  table: () => import('@lumbre-ui/components/table'),
  tabs: () => import('@lumbre-ui/components/tabs'),
  terminal: () => import('@lumbre-ui/components/terminal'),
  textarea: () => import('@lumbre-ui/components/textarea'),
  'time-list': () => import('@lumbre-ui/components/time-list'),
  'time-picker': () => import('@lumbre-ui/components/time-picker'),
  'timezone-list': () => import('@lumbre-ui/components/timezone-list'),
  'timezone-picker': () => import('@lumbre-ui/components/timezone-picker'),
  toast: () => import('@lumbre-ui/components/toast'),
  tooltip: () => import('@lumbre-ui/components/tooltip'),
  tree: () => import('@lumbre-ui/components/tree'),
  'vector-editor': () => import('@lumbre-ui/components/vector-editor'),
  window: () => import('@lumbre-ui/components/window'),
} as const;

function previewMapAdapter(): MapAdapter {
  return {
    id: 'preview',
    mount(context) {
      const doc = context.container.ownerDocument;
      const surface = doc.createElement('div');
      surface.style.cssText =
        'position:absolute;inset:0;background:linear-gradient(180deg,#dbeafe,#f8fafc 60%,#dcfce7);';
      const markerLayer = doc.createElement('div');
      markerLayer.style.cssText = 'position:absolute;inset:0;';
      surface.append(markerLayer);
      context.container.append(surface);

      const render = (): void => {
        markerLayer.replaceChildren();
        const scale = 0.2 * 2 ** (context.view.zoom - 5);
        for (const marker of context.markers) {
          const left = 50 + (marker.lng - context.view.center[0]) * scale;
          const top = 50 - (marker.lat - context.view.center[1]) * scale;
          if (left < 0 || left > 100 || top < 0 || top > 100) continue;
          const dot = doc.createElement('span');
          dot.style.cssText = `position:absolute;left:${left}%;top:${top}%;transform:translate(-50%,-50%);inline-size:1.25rem;block-size:1.25rem;border:2px solid #fff;border-radius:50%;background:var(--lm-color-accent,#4666e0);`;
          dot.title = marker.label ?? marker.id;
          markerLayer.append(dot);
        }
      };

      context.setAttribution?.('Preview · no remote tiles');
      render();
      return {
        setView() {
          render();
        },
        setMarkers() {
          render();
        },
        setLayers() {
          // The default preview only shows markers.
        },
        destroy() {
          surface.remove();
        },
      };
    },
  };
}

const SVG_SAMPLE = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
  <rect width="320" height="200" rx="16" fill="#1d2433" />
  <circle cx="160" cy="86" r="42" fill="#4f7cff" />
  <path d="M160 60v52M134 86h52" stroke="#fff" stroke-width="10" stroke-linecap="round" />
  <text x="160" y="160" fill="#e8ebf2" font-family="sans-serif" font-size="18" text-anchor="middle">diagram.svg</text>
</svg>`;

const ICON_SVG =
  '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="6" width="36" height="36" rx="10" fill="#4666e0" /><path d="M15 30l7-11 5 7 4-5 5 9z" fill="#fff" /></svg>';

export const COMPONENT_PREVIEWS: Record<string, ComponentPreview> = {
  accordion: {
    markup: `<lm-accordion>
      <lm-details label="Shipping"><p>Orders ship in 2–3 business days.</p></lm-details>
      <lm-details label="Returns"><p>Return within 30 days.</p></lm-details>
    </lm-accordion>`,
    load: () => Promise.all([entries.accordion(), entries.details()]),
  },
  alert: { markup: `<lm-alert>Your changes are live.</lm-alert>`, load: entries.alert },
  badge: { markup: `<lm-badge>New</lm-badge>`, load: entries.badge },
  'bitmap-editor': {
    markup: `<lm-bitmap-editor alt="Demo bitmap" src="/media/demo.svg" style="max-inline-size: 32rem"></lm-bitmap-editor>`,
    load: entries['bitmap-editor'],
  },
  breadcrumb: {
    markup: `<lm-breadcrumb>
      <lm-breadcrumb-item href="/">Home</lm-breadcrumb-item>
      <lm-breadcrumb-item href="/library">Library</lm-breadcrumb-item>
      <lm-breadcrumb-item>Data</lm-breadcrumb-item>
    </lm-breadcrumb>`,
    load: entries.breadcrumb,
  },
  'breadcrumb-item': {
    markup: `<lm-breadcrumb>
      <lm-breadcrumb-item href="/">Home</lm-breadcrumb-item>
      <lm-breadcrumb-item>Data</lm-breadcrumb-item>
    </lm-breadcrumb>`,
    load: entries.breadcrumb,
  },
  button: { markup: `<lm-button>Save</lm-button>`, load: entries.button },
  calendar: {
    markup: `<lm-calendar label="Availability" value="2026-12-09"></lm-calendar>`,
    load: entries.calendar,
  },
  card: {
    markup: `<lm-card>
      <h2 slot="header">Account</h2>
      <p>Signed in as Ada Lovelace.</p>
    </lm-card>`,
    load: entries.card,
  },
  chart: {
    markup: `<lm-chart type="line" label="Revenue by quarter" x-label="Quarter" y-label="Revenue" style="max-inline-size: 40rem"></lm-chart>`,
    load: async () => {
      const chart = await entries.chart();
      const renderer = await import('@lumbre-ui/components/chart/renderers/xy');
      chart.registerChartRenderer(renderer.lineChartRenderer);
    },
    setup: (root) => {
      const chart = root.querySelector<LmChart>('lm-chart');
      if (!chart) return;
      chart.categories = ['Q1', 'Q2', 'Q3', 'Q4'];
      chart.series = [
        { id: 'alpha', label: 'Alpha', values: [12, 18, 9, 24] },
        { id: 'beta', label: 'Beta', values: [7, 14, 21, 11] },
      ];
    },
  },
  checkbox: {
    markup: `<lm-checkbox label="Subscribe to updates" name="newsletter"></lm-checkbox>`,
    load: entries.checkbox,
  },
  code: {
    markup: `<lm-code language="ts" line-numbers copy label="Code example" style="max-inline-size: 40rem"></lm-code>`,
    load: entries.code,
    setup: (root) => {
      const code = root.querySelector<LmCode>('lm-code');
      if (code) code.code = 'export const greet = (name: string) => `Hello, ${name}!`;';
    },
  },
  'code-editor': {
    markup: `<lm-code-editor language="ts" line-numbers label="main.ts" style="max-inline-size: 40rem"></lm-code-editor>`,
    load: entries['code-editor'],
    setup: (root) => {
      const editor = root.querySelector<LmCodeEditor>('lm-code-editor');
      if (editor) editor.value = 'const answer = 42;';
    },
  },
  'color-picker': {
    markup: `<lm-color-picker label="Brand color" name="brand" value="#4666e0"></lm-color-picker>`,
    load: entries['color-picker'],
  },
  'color-swatch': {
    markup: `<lm-color-swatch color="#4666e0" label="Accent"></lm-color-swatch>`,
    load: entries['color-swatch'],
  },
  column: {
    markup: `<lm-column gap="md">
      <h2>Account</h2>
      <p>Update your profile details.</p>
      <lm-button>Save</lm-button>
    </lm-column>`,
    load: () => Promise.all([entries.column(), entries.button()]),
  },
  console: {
    markup: `<lm-console label="Console demo" style="max-inline-size: 40rem"></lm-console>`,
    load: entries.console,
    setup: (root) => {
      const consoleElement = root.querySelector<LmConsole>('lm-console');
      if (!consoleElement) return;
      consoleElement.lines = [
        { text: '$ bun run test', level: 'info' },
        { text: '1141 passed, 0 failed', level: 'success' },
        { text: 'Build finished', level: 'info' },
      ];
    },
  },
  'date-picker': {
    markup: `<lm-date-picker label="Start date" name="start" value="2026-12-09"></lm-date-picker>`,
    load: entries['date-picker'],
  },
  'date-range-picker': {
    markup: `<lm-date-range-picker label="Reporting period" name="period" start="2026-12-01" end="2026-12-15"></lm-date-range-picker>`,
    load: entries['date-range-picker'],
  },
  details: {
    markup: `<lm-details label="Shipping"><p>Orders ship in 2–3 business days.</p></lm-details>`,
    load: entries.details,
  },
  dialog: {
    markup: `<lm-button id="preview-dialog-open">Delete account</lm-button>
      <lm-dialog id="preview-dialog" label="Delete account">
        <p>This action cannot be undone.</p>
        <lm-button slot="footer" variant="ghost">Cancel</lm-button>
        <lm-button slot="footer" tone="danger">Delete</lm-button>
      </lm-dialog>`,
    load: () => Promise.all([entries.button(), entries.dialog()]),
    setup: (root) => {
      const dialog = root.querySelector<HTMLElement & { show(): void }>('#preview-dialog');
      root.querySelector('#preview-dialog-open')?.addEventListener('click', () => dialog?.show());
    },
  },
  divider: { markup: `<lm-divider></lm-divider>`, load: entries.divider },
  drawer: {
    markup: `<lm-button id="preview-drawer-open">Filters</lm-button>
      <lm-drawer id="preview-drawer" label="Filters" placement="end">
        <p>Drawer content.</p>
        <lm-button slot="footer" variant="ghost">Cancel</lm-button>
        <lm-button slot="footer">Apply</lm-button>
      </lm-drawer>`,
    load: () => Promise.all([entries.button(), entries.drawer()]),
    setup: (root) => {
      const drawer = root.querySelector<HTMLElement & { show(): void }>('#preview-drawer');
      root.querySelector('#preview-drawer-open')?.addEventListener('click', () => drawer?.show());
    },
  },
  dropzone: {
    markup: `<lm-dropzone label="Uploads" multiple accept="image/*,.pdf"><strong>Drop images or PDFs here</strong></lm-dropzone>`,
    load: entries.dropzone,
  },
  editor: {
    markup: `<lm-editor label="Source editor" dirty style="max-inline-size: 40rem">
      <strong slot="header">main.ts</strong>
      <div slot="surface" contenteditable="true" style="min-block-size: 6rem; outline: none">Editable content for a custom engine.</div>
      <span slot="status">lm-editor · not persisted</span>
    </lm-editor>`,
    load: entries.editor,
  },
  'empty-state': {
    markup: `<lm-empty-state heading="No results" description="Try another search.">
      <lm-button slot="actions" variant="outline">Clear filters</lm-button>
    </lm-empty-state>`,
    load: () => Promise.all([entries['empty-state'](), entries.button()]),
  },
  field: {
    markup: `<lm-field label="Email" help-text="We never share it." required>
      <input type="email" name="email" />
    </lm-field>`,
    load: entries.field,
  },
  'financial-chart': {
    markup: `<lm-financial-chart label="ACME daily" x-label="Session" y-label="Price" style="max-inline-size: 40rem"></lm-financial-chart>`,
    load: entries['financial-chart'],
    setup: (root) => {
      const chart = root.querySelector<LmFinancialChart>('lm-financial-chart');
      if (!chart) return;
      chart.ohlc = [
        { x: 10, open: 100, high: 108, low: 98, close: 105, volume: 1200 },
        { x: 20, open: 105, high: 106, low: 96, close: 99, volume: 900 },
        { x: 30, open: 99, high: 112, low: 99, close: 110, volume: 1500 },
      ];
      chart.formatX = (value) => `Day ${value}`;
      chart.formatValue = (value) => `$${value}`;
      chart.formatVolume = (value) => `${value} sh`;
    },
  },
  'file-icon': {
    markup: `<lm-file-icon name="report.final.pdf" mime-type="application/pdf" label="PDF report"></lm-file-icon>`,
    load: entries['file-icon'],
  },
  'file-picker': {
    markup: `<lm-file-picker label="Avatar" name="avatar" accept="image/*" help-text="PNG or JPEG"></lm-file-picker>`,
    load: entries['file-picker'],
  },
  'file-preview': {
    markup: `<lm-file-preview alt="Selected profile photo" style="block-size: 14rem; max-inline-size: 26rem"></lm-file-preview>`,
    load: entries['file-preview'],
    setup: (root) => {
      const preview = root.querySelector<LmFilePreview>('lm-file-preview');
      if (preview) preview.file = new File([SVG_SAMPLE], 'diagram.svg', { type: 'image/svg+xml' });
    },
  },
  flag: { markup: `<lm-flag country="es" label="Spain"></lm-flag>`, load: entries.flag },
  form: {
    markup: `<lm-form>
      <lm-input label="Name" name="name" required></lm-input>
      <lm-input label="Email" name="email" type="email"></lm-input>
      <lm-button type="submit">Save</lm-button>
    </lm-form>`,
    load: () => Promise.all([entries.form(), entries.input(), entries.button()]),
    setup: (root) => {
      root.querySelector('lm-form')?.addEventListener('submit', (event) => event.preventDefault());
    },
  },
  'format-bytes': {
    markup: `<lm-format-bytes value="1536" display="long"></lm-format-bytes>`,
    load: entries['format-bytes'],
  },
  'format-date': {
    markup: `<lm-format-date date="2024-03-05T12:00:00Z" time-zone="UTC" weekday="long" month="long" day="numeric" hour="2-digit" minute="2-digit"></lm-format-date>`,
    load: entries['format-date'],
  },
  'format-number': {
    markup: `<lm-format-number value="1234.5"></lm-format-number>`,
    load: entries['format-number'],
  },
  'format-phone': {
    markup: `<lm-format-phone value="+34 600 123 456" format="international"></lm-format-phone>`,
    load: entries['format-phone'],
  },
  grid: {
    markup: `<lm-grid min="16rem" gap="md">
      <article>One</article><article>Two</article><article>Three</article>
    </lm-grid>`,
    load: entries.grid,
  },
  icon: { markup: `<lm-icon name="search" label="Search"></lm-icon>`, load: entries.icon },
  'image-editor': {
    markup: `<lm-image-editor label="Photo editor" style="max-inline-size: 48rem"></lm-image-editor>`,
    load: entries['image-editor'],
    setup: (root) => {
      const editor = root.querySelector<LmImageEditor>('lm-image-editor');
      if (editor) editor.value = { src: '/media/demo.svg', alt: 'Demo image' };
    },
  },
  'image-preview': {
    markup: `<lm-image-preview name="demo.svg" alt="Demo image" type="image/svg+xml" src="/media/demo.svg" style="max-inline-size: 28rem"></lm-image-preview>`,
    load: entries['image-preview'],
  },
  input: {
    markup: `<lm-input label="Email" name="email" type="email" placeholder="you@example.com"></lm-input>`,
    load: entries.input,
  },
  kanban: {
    markup: `<lm-kanban label="Project board" reorderable style="max-inline-size: 48rem">
      <lm-column value="todo" label="To do" collapsible gap="sm">
        <lm-card value="a" label="Write release notes">
          <h3 slot="header">Write release notes</h3>
          <p>Cover the new chart renderers.</p>
        </lm-card>
        <lm-card value="b" label="Review PR">
          <h3 slot="header">Review PR</h3>
          <p>Check keyboard navigation and axe.</p>
        </lm-card>
      </lm-column>
      <lm-column value="doing" label="In progress" wip-limit="2" collapsible gap="sm">
        <lm-card value="c" label="Fix focus ring">
          <h3 slot="header">Fix focus ring</h3>
          <p>Keep focus on the moved card.</p>
        </lm-card>
      </lm-column>
      <lm-column value="done" label="Done" collapsible gap="sm"></lm-column>
    </lm-kanban>`,
    load: entries.kanban,
  },
  keyboard: {
    markup: `<lm-keyboard label="Numeric keypad">
      <lm-keyboard-key value="1" label="1"></lm-keyboard-key>
      <lm-keyboard-key value="2" label="2"></lm-keyboard-key>
      <lm-keyboard-key value="3" label="3"></lm-keyboard-key>
      <lm-keyboard-key value="delete" label="Del"></lm-keyboard-key>
    </lm-keyboard>`,
    load: entries.keyboard,
  },
  'keyboard-key': {
    markup: `<lm-keyboard label="Numeric keypad">
      <lm-keyboard-key value="1" label="1"></lm-keyboard-key>
      <lm-keyboard-key value="2" label="2"></lm-keyboard-key>
    </lm-keyboard>`,
    load: entries.keyboard,
  },
  list: {
    markup: `<lm-list label="Recent files">
      <lm-option value="a">Report.pdf</lm-option>
      <lm-option value="b">Budget.xlsx</lm-option>
    </lm-list>`,
    load: () => Promise.all([entries.list(), entries.option()]),
  },
  map: {
    markup: `<lm-map label="Office locations" zoom="4" style="--lm-map-height: 18rem; max-inline-size: 40rem"></lm-map>`,
    load: entries.map,
    setup: (root) => {
      const map = root.querySelector<
        HTMLElement & {
          center: [number, number];
          markers: unknown[];
          adapter: unknown;
        }
      >('lm-map');
      if (!map) return;
      map.center = [-3.7, 40.4];
      map.markers = [
        { id: 'madrid', lng: -3.7, lat: 40.4, label: 'Madrid' },
        { id: 'barcelona', lng: 2.17, lat: 41.38, label: 'Barcelona' },
      ];
      map.adapter = previewMapAdapter();
    },
  },
  markdown: {
    markup: `<lm-markdown label="Readme" style="max-inline-size: 44rem"></lm-markdown>`,
    load: async () => {
      await entries.markdown();
      const { registerMarkdownDiagramRenderer } = await import('@lumbre-ui/components/markdown');
      const { mermaidRenderer } = await import('@lumbre-ui/components/markdown/mermaid');
      registerMarkdownDiagramRenderer(mermaidRenderer);
    },
    setup: (root) => {
      const markdown = root.querySelector<LmMarkdown>('lm-markdown');
      if (markdown) {
        markdown.markdown =
          '# Release notes\n\n- Faster previews\n- **Safe** links and images\n\n```mermaid\nflowchart LR\n  Draft --> Review --> Ship\n```';
      }
    },
  },
  'media-player': {
    markup: `<lm-media-player label="Flower video" src="https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4" poster="https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.jpg" style="max-inline-size: 36rem"></lm-media-player>`,
    load: entries['media-player'],
  },
  menu: {
    markup: `<lm-menu>
      <lm-button slot="trigger" variant="outline">Actions</lm-button>
      <lm-menu-item>Profile</lm-menu-item>
      <lm-menu-item>Settings</lm-menu-item>
    </lm-menu>`,
    load: () => Promise.all([entries.menu(), entries.button()]),
  },
  'menu-item': {
    markup: `<lm-menu>
      <lm-button slot="trigger" variant="outline">Actions</lm-button>
      <lm-menu-item>Profile</lm-menu-item>
      <lm-menu-item>Settings</lm-menu-item>
    </lm-menu>`,
    load: () => Promise.all([entries.menu(), entries.button()]),
  },
  option: {
    markup: `<lm-select label="Contact" name="contact">
      <lm-option value="ada" label="Ada Lovelace">
        <span slot="label">Ada Lovelace</span>
        <span slot="description">ada@example.com</span>
        <span slot="selected"><strong>AL</strong> · ada@example.com</span>
      </lm-option>
      <lm-option value="alan" label="Alan Turing">
        <span slot="label">Alan Turing</span>
        <span slot="description">alan@example.com</span>
        <span slot="selected"><strong>AT</strong> · alan@example.com</span>
      </lm-option>
    </lm-select>`,
    load: () => Promise.all([entries.select(), entries.option()]),
  },
  'page-grid': {
    markup: `<lm-page-grid>
      <header>Header</header>
      <main>Content</main>
      <footer>Footer</footer>
    </lm-page-grid>`,
    load: entries['page-grid'],
  },
  pagination: {
    markup: `<lm-pagination total="12" page="6"></lm-pagination>`,
    load: entries.pagination,
  },
  panel: {
    markup: `<lm-panel heading="Inspector"><p>Panel content.</p></lm-panel>`,
    load: entries.panel,
  },
  'panel-group': {
    markup: `<lm-panel-group orientation="horizontal" style="block-size: 14rem">
      <lm-panel-zone name="sidebar" label="Sidebar">
        <lm-panel name="explorer" heading="Explorer"><p>Files.</p></lm-panel>
      </lm-panel-zone>
      <lm-panel-zone name="editor" label="Editor">
        <lm-panel name="file" heading="index.ts"><p>Source.</p></lm-panel>
      </lm-panel-zone>
    </lm-panel-group>`,
    load: () => Promise.all([entries['panel-group'](), entries['panel-zone'](), entries.panel()]),
  },
  'panel-zone': {
    markup: `<lm-panel-zone name="inspector" label="Inspector" style="block-size: 12rem">
      <lm-panel name="properties" heading="Properties"><p>Properties content.</p></lm-panel>
      <lm-panel name="styles" heading="Styles"><p>Styles content.</p></lm-panel>
    </lm-panel-zone>`,
    load: () => Promise.all([entries['panel-zone'](), entries.panel()]),
  },
  'phone-input': {
    markup: `<lm-phone-input label="Phone" name="phone" country="ES"></lm-phone-input>`,
    load: entries['phone-input'],
  },
  popover: {
    markup: `<lm-popover>
      <lm-button slot="trigger" variant="outline">Filters</lm-button>
      <form>
        <lm-input label="Search" name="search"></lm-input>
        <lm-button type="submit" size="sm">Apply</lm-button>
      </form>
    </lm-popover>`,
    load: () => Promise.all([entries.popover(), entries.button(), entries.input()]),
  },
  progress: {
    markup: `<lm-progress label="Upload" value="40" show-value></lm-progress>`,
    load: entries.progress,
  },
  prompt: {
    markup: `<lm-prompt prompt="$" language="shell" label="Terminal command" style="max-inline-size: 40rem"></lm-prompt>`,
    load: entries.prompt,
  },
  radio: {
    markup: `<lm-radio-group label="Plan" name="plan">
      <lm-radio value="free">Free</lm-radio>
      <lm-radio value="pro">Pro</lm-radio>
      <lm-radio value="team">Team</lm-radio>
    </lm-radio-group>`,
    load: () => Promise.all([entries['radio-group'](), entries.radio()]),
  },
  'radio-group': {
    markup: `<lm-radio-group label="Plan" name="plan">
      <lm-radio value="free">Free</lm-radio>
      <lm-radio value="pro">Pro</lm-radio>
      <lm-radio value="team">Team</lm-radio>
    </lm-radio-group>`,
    load: () => Promise.all([entries['radio-group'](), entries.radio()]),
  },
  'relative-time': {
    markup: `<lm-relative-time date="2024-01-07T12:00:00Z"></lm-relative-time>`,
    load: entries['relative-time'],
  },
  row: {
    markup: `<lm-row gap="sm">
      <lm-button size="sm">Save</lm-button>
      <lm-button size="sm" variant="outline">Cancel</lm-button>
    </lm-row>`,
    load: () => Promise.all([entries.row(), entries.button()]),
  },
  scheduler: {
    markup: `<lm-scheduler
        id="scheduler-preview-demo"
        label="Team schedule"
        view="week"
        date="2026-12-20"
        time-zone="UTC"
        locale="en-US"
        interactive
        cues
        style="max-inline-size: 52rem"
      ></lm-scheduler>
      <p id="scheduler-preview-notice" class="muted" role="status"></p>
      ${schedulerEditorMarkup('scheduler-preview')}`,
    load: () =>
      Promise.all([
        entries.scheduler(),
        entries.button(),
        entries.dialog(),
        entries.input(),
        entries['date-picker'](),
        entries['time-picker'](),
        entries['timezone-picker'](),
        entries.select(),
      ]),
    setup: async (root) => {
      const {
        addSchedulerDays,
        instantToZonedParts,
        isSchedulerDate,
        localDateTimeToInstant,
        parseSchedulerInstant,
      } = await import('@lumbre-ui/components/scheduler');
      const scheduler = root.querySelector<LmScheduler>('#scheduler-preview-demo');
      if (scheduler) {
        scheduler.interactive = true;
        scheduler.cues = true;
      }
      setupSchedulerDemo({
        root,
        prefix: 'scheduler-preview',
        utils: {
          addSchedulerDays,
          instantToZonedParts: (value, zone) => instantToZonedParts(value, zone),
          localDateTimeToInstant: (date, time, zone) => localDateTimeToInstant(date, time, zone),
          parseSchedulerInstant,
          isSchedulerDate,
        },
      });
    },
  },
  'scheduler-event': {
    markup: `<lm-scheduler-event locale="en-US" time-zone="UTC" style="max-inline-size: 18rem"></lm-scheduler-event>`,
    load: entries['scheduler-event'],
    setup: (root) => {
      const piece = root.querySelector<LmSchedulerEvent>('lm-scheduler-event');
      if (!piece) return;
      piece.event = {
        id: 'consultation',
        title: 'Morning consultation',
        start: '2026-12-20T09:00:00Z',
        end: '2026-12-20T10:00:00Z',
        resourceId: 'room-a',
        status: 'confirmed',
        tone: 'success',
      };
    },
  },
  'scheduler-resource': {
    markup: `<lm-scheduler-resource style="max-inline-size: 18rem"><p>Lane content supplied by a custom scheduler.</p></lm-scheduler-resource>`,
    load: entries['scheduler-resource'],
    setup: (root) => {
      const piece = root.querySelector<LmSchedulerResource>('lm-scheduler-resource');
      if (!piece) return;
      piece.resource = {
        id: 'room-a',
        title: 'Room A',
        subtitle: 'Second floor',
        tone: 'primary',
      };
    },
  },
  'scheduler-slot': {
    markup: `<lm-scheduler-slot locale="en-US" time-zone="UTC" style="max-inline-size: 18rem"></lm-scheduler-slot>`,
    load: entries['scheduler-slot'],
    setup: (root) => {
      const piece = root.querySelector<LmSchedulerSlot>('lm-scheduler-slot');
      if (!piece) return;
      piece.slot = {
        id: 'booking-1',
        start: '2026-12-20T10:00:00Z',
        end: '2026-12-20T10:30:00Z',
        resourceId: 'room-a',
        status: 'available',
        title: 'Open booking',
      };
    },
  },
  scrollbar: {
    markup: `<lm-scrollbar label="Activity log" style="max-block-size: 12rem">
      <p>Entry 1</p><p>Entry 2</p><p>Entry 3</p>
    </lm-scrollbar>`,
    load: entries.scrollbar,
  },
  select: {
    markup: `<lm-select label="Plan" name="plan">
      <option value="free">Free</option>
      <option value="pro">Pro</option>
      <option value="team">Team</option>
    </lm-select>`,
    load: entries.select,
  },
  skeleton: { markup: `<lm-skeleton animated lines="3"></lm-skeleton>`, load: entries.skeleton },
  slider: {
    markup: `<lm-slider label="Volume" name="volume"></lm-slider>`,
    load: entries.slider,
  },
  sparkline: {
    markup: `<lm-sparkline label="Revenue trend" style="max-inline-size: 12rem"></lm-sparkline>`,
    load: entries.sparkline,
    setup: (root) => {
      const sparkline = root.querySelector<LmSparkline>('lm-sparkline');
      if (sparkline) sparkline.values = [10, 20, 15, 30, 25];
    },
  },
  spinner: { markup: `<lm-spinner></lm-spinner>`, load: entries.spinner },
  'svg-editor': {
    markup: `<lm-svg-editor label="SVG preview" style="max-inline-size: 48rem">
      <span slot="header">Demo.svg</span>
    </lm-svg-editor>`,
    load: entries['svg-editor'],
    setup: (root) => {
      const editor = root.querySelector<LmSvgEditor>('lm-svg-editor');
      if (editor) editor.value = ICON_SVG;
    },
  },
  switch: {
    markup: `<lm-switch label="Notifications" name="notifications"></lm-switch>`,
    load: entries.switch,
  },
  table: {
    markup: `<lm-table caption="Team" striped sticky-header></lm-table>`,
    load: entries.table,
    setup: (root) => {
      const table = root.querySelector<LmTable>('lm-table');
      if (!table) return;
      table.columns = [
        { key: 'name', label: 'Name', sortable: true },
        { key: 'role', label: 'Role' },
      ];
      table.rows = [
        { name: 'Ada Lovelace', role: 'Engineer' },
        { name: 'Grace Hopper', role: 'Admiral' },
      ];
    },
  },
  tab: {
    markup: `<lm-tabs selected="account">
      <lm-tab name="account">Account</lm-tab>
      <lm-tab name="security">Security</lm-tab>
      <lm-panel slot="panel" name="account"><p>Signed in as Ada.</p></lm-panel>
      <lm-panel slot="panel" name="security"><p>Two-factor authentication is enabled.</p></lm-panel>
    </lm-tabs>`,
    load: () => Promise.all([entries.tabs(), entries.panel()]),
  },
  tabs: {
    markup: `<lm-tabs selected="account">
      <lm-tab name="account">Account</lm-tab>
      <lm-tab name="security">Security</lm-tab>
      <lm-panel slot="panel" name="account"><p>Signed in as Ada.</p></lm-panel>
      <lm-panel slot="panel" name="security"><p>Two-factor authentication is enabled.</p></lm-panel>
    </lm-tabs>`,
    load: () => Promise.all([entries.tabs(), entries.panel()]),
  },
  terminal: {
    markup: `<lm-terminal label="Simulated terminal" style="max-inline-size: 40rem"></lm-terminal>`,
    load: entries.terminal,
    setup: async (root) => {
      const { createTerminalSimulator } = await import('@lumbre-ui/components/terminal');
      const terminal = root.querySelector<LmTerminal>('lm-terminal');
      if (terminal) {
        terminal.transport = createTerminalSimulator({
          banner: ['Simulated PTY ready. Type help.'],
        });
      }
    },
  },
  textarea: {
    markup: `<lm-textarea label="Notes" name="notes"></lm-textarea>`,
    load: entries.textarea,
  },
  'time-list': {
    markup: `<lm-time-list value="09:30" step="15"></lm-time-list>`,
    load: entries['time-list'],
  },
  'time-picker': {
    markup: `<lm-time-picker label="Start time" name="start" value="09:30"></lm-time-picker>`,
    load: entries['time-picker'],
  },
  'timezone-list': {
    markup: `<lm-timezone-list value="Europe/Madrid"></lm-timezone-list>`,
    load: entries['timezone-list'],
  },
  'timezone-picker': {
    markup: `<lm-timezone-picker label="Time zone" name="zone" value="Europe/Madrid"></lm-timezone-picker>`,
    load: entries['timezone-picker'],
  },
  toast: {
    markup: `<lm-button id="preview-toast-open">Show toast</lm-button>
      <lm-toast id="preview-toast" position="bottom-end"></lm-toast>`,
    load: () => Promise.all([entries.button(), entries.toast()]),
    setup: (root) => {
      const toast = root.querySelector<HTMLElement & { show(options: unknown): void }>(
        '#preview-toast',
      );
      root.querySelector('#preview-toast-open')?.addEventListener('click', () => {
        toast?.show({ message: 'Changes saved.', tone: 'success' });
      });
    },
  },
  tooltip: {
    markup: `<lm-tooltip content="Copies the link">
      <lm-button variant="ghost">Copy</lm-button>
    </lm-tooltip>`,
    load: () => Promise.all([entries.tooltip(), entries.button()]),
  },
  tree: {
    markup: `<lm-tree label="Files">
      <lm-tree-item value="src" label="src" expanded>
        <lm-tree-item value="index" label="index.ts"></lm-tree-item>
        <lm-tree-item value="styles" label="styles.css"></lm-tree-item>
      </lm-tree-item>
      <lm-tree-item value="readme" label="README.md"></lm-tree-item>
    </lm-tree>`,
    load: entries.tree,
  },
  'tree-item': {
    markup: `<lm-tree label="Files">
      <lm-tree-item value="src" label="src" expanded>
        <lm-tree-item value="index" label="index.ts"></lm-tree-item>
      </lm-tree-item>
      <lm-tree-item value="readme" label="README.md"></lm-tree-item>
    </lm-tree>`,
    load: entries.tree,
  },
  'vector-editor': {
    markup: `<lm-vector-editor label="Shapes" snap="8" angle-snap="15" style="max-inline-size: 48rem"></lm-vector-editor>`,
    load: entries['vector-editor'],
    setup: (root) => {
      const editor = root.querySelector<LmVectorEditor>('lm-vector-editor');
      if (!editor) return;
      editor.value = {
        width: 360,
        height: 220,
        objects: [
          { id: 'card', type: 'rect', x: 32, y: 40, width: 136, height: 88 },
          { id: 'badge', type: 'ellipse', x: 208, y: 56, width: 88, height: 56 },
        ],
      };
    },
  },
  window: {
    markup: `<lm-window heading="Inspector" width="360" height="240">
      <p>Drag the header to move the window.</p>
      <p>Resize it from any edge or corner.</p>
    </lm-window>`,
    load: entries.window,
  },
};
