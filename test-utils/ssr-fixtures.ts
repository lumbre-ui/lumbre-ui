import { html, type TemplateResult } from 'lit';
import { render } from '@lit-labs/ssr';
import { collectResultSync } from '@lit-labs/ssr/lib/render-result.js';
import { resetIdCounter } from '@lumbre-ui/core';
import {
  SCHEDULER_SSR_EVENTS,
  SCHEDULER_SSR_RESOURCES,
  SCHEDULER_SSR_SLOTS,
  SSR_FIXTURE_MANIFEST,
  type SsrFixtureManifest,
} from './ssr-fixture-manifest.js';
import { registerChartRenderer } from '../packages/components/src/chart/chart-renderer.js';
import { candlestickChartRenderer } from '../packages/components/src/chart/renderers/finance/index.js';

import '../packages/components/src/index.js';

export interface SsrFixture extends SsrFixtureManifest {
  /** Server-rendered template. */
  template: TemplateResult;
}

const templates: Record<string, TemplateResult> = {
  button: html`<lm-button>Save</lm-button>`,
  'bitmap-editor': html`<lm-bitmap-editor src="photo.png" alt="Photo"></lm-bitmap-editor>`,
  badge: html`<lm-badge tone="success">Active</lm-badge>`,
  accordion: html`<lm-accordion><lm-details label="First" open>Body</lm-details></lm-accordion>`,
  details: html`<lm-details label="Details" open>Body</lm-details>`,
  card: html`<lm-card
    ><span slot="header">Account</span>
    <p>Body</p></lm-card
  >`,
  chart: html`<lm-chart
    type="line"
    label="Revenue"
    .categories=${['Q1', 'Q2', 'Q3']}
    .series=${[{ id: 'alpha', label: 'Alpha', values: [10, 20, 30] }]}
  ></lm-chart>`,
  checkbox: html`<lm-checkbox>Accept</lm-checkbox>`,
  code: html`<lm-code .code=${'const answer = 42;'} language="typescript"></lm-code>`,
  breadcrumb: html`<lm-breadcrumb
    ><lm-breadcrumb-item href="/">Home</lm-breadcrumb-item
    ><lm-breadcrumb-item current>Data</lm-breadcrumb-item></lm-breadcrumb
  >`,
  'breadcrumb-item': html`<lm-breadcrumb-item href="/" current>Data</lm-breadcrumb-item>`,
  calendar: html`<lm-calendar value="2026-12-09" locale="en-US"></lm-calendar>`,
  'color-swatch': html`<lm-color-swatch color="#112233" label="Brand blue"></lm-color-swatch>`,
  'color-picker': html`<lm-color-picker
    label="Brand color"
    name="brand"
    value="#112233"
  ></lm-color-picker>`,
  'date-picker': html`<lm-date-picker
    label="Start date"
    name="start"
    value="2026-12-09"
  ></lm-date-picker>`,
  'date-range-picker': html`<lm-date-range-picker
    label="Period"
    name="period"
    start="2026-12-01"
    end="2026-12-15"
  ></lm-date-range-picker>`,
  row: html`<lm-row><span>A</span></lm-row>`,
  divider: html`<lm-divider></lm-divider>`,
  dropzone: html`<lm-dropzone label="Uploads">Drop here</lm-dropzone>`,
  dialog: html`<lm-dialog label="Confirm"
    ><p>Body</p>
    <button slot="footer">OK</button></lm-dialog
  >`,
  drawer: html`<lm-drawer label="Filters" placement="end"><p>Body</p></lm-drawer>`,
  'empty-state': html`<lm-empty-state heading="Nothing here"></lm-empty-state>`,
  editor: html`<lm-editor label="Editor"><div slot="surface">Custom surface</div></lm-editor>`,
  'financial-chart': html`<lm-financial-chart
    label="ACME daily"
    show-volume
    show-hlc
    .ohlc=${[
      { x: 10, open: 100, high: 108, low: 98, close: 105, volume: 1200 },
      { x: 20, open: 105, high: 106, low: 96, close: 99, volume: 900 },
      { x: 30, open: 99, high: 112, low: 99, close: 110, volume: 1500 },
    ]}
  ></lm-financial-chart>`,
  'code-editor': html`<lm-code-editor
    .value=${'const answer = 42;'}
    language="typescript"
    label="Code editor"
  ></lm-code-editor>`,
  console: html`<lm-console
    .lines=${[
      { text: '$ bun run test', level: 'info' },
      { text: '1141 passed', level: 'success' },
    ]}
  ></lm-console>`,
  field: html`<lm-field label="Name"><input /></lm-field>`,
  'file-picker': html`<lm-file-picker
    label="Attachments"
    name="attachments"
    accept="image/*"
    multiple
  ></lm-file-picker>`,
  'file-icon': html`<lm-file-icon name="photo.png"></lm-file-icon>`,
  'file-preview': html`<lm-file-preview name="photo.png"></lm-file-preview>`,
  flag: html`<lm-flag country="es" label="Spain"></lm-flag>`,
  form: html`<lm-form><input name="name" /></lm-form>`,
  'format-bytes': html`<lm-format-bytes value="1536" display="long"></lm-format-bytes>`,
  'format-date': html`<lm-format-date
    date="2024-03-05T12:00:00Z"
    time-zone="UTC"
  ></lm-format-date>`,
  'format-number': html`<lm-format-number value="1234.5" locale="en-US"></lm-format-number>`,
  'format-phone': html`<lm-format-phone value="+34 600 123 456"></lm-format-phone>`,
  alert: html`<lm-alert tone="success" heading="Saved">Changes saved.</lm-alert>`,
  grid: html`<lm-grid><span>A</span></lm-grid>`,
  icon: html`<lm-icon name="check"></lm-icon>`,
  'image-preview': html`<lm-image-preview
    name="tile.svg"
    alt="Blue tile"
    src="data:image/svg+xml;charset=utf-8,%3Csvg%20viewBox%3D%220%200%2010%2010%22%3E%3Crect%20width%3D%2210%22%20height%3D%2210%22%2F%3E%3C%2Fsvg%3E"
  ></lm-image-preview>`,
  'image-editor': html`<lm-image-editor
    label="Photo editor"
    .value=${{ src: 'photo.png', alt: 'Team photo' }}
  ></lm-image-editor>`,
  input: html`<lm-input label="Name" name="name" value="Ada"></lm-input>`,
  kanban: html`<lm-kanban label="Project board">
    <lm-column value="todo" label="To do" collapsible>
      <lm-card value="a" label="Alpha"><p>Alpha task</p></lm-card>
      <lm-card value="b" label="Beta"><p>Beta task</p></lm-card>
    </lm-column>
    <lm-column value="done" label="Done" collapsed></lm-column>
  </lm-kanban>`,
  keyboard: html`<lm-keyboard label="Keyboard"
    ><lm-keyboard-key value="a" label="A"></lm-keyboard-key
    ><lm-keyboard-key value="b" label="B"></lm-keyboard-key
  ></lm-keyboard>`,
  'keyboard-key': html`<lm-keyboard-key value="a" label="A"></lm-keyboard-key>`,
  list: html`<lm-list selection-mode="single" editable drop-targets
    ><lm-option value="a" label="A"
      ><button slot="actions" type="button" aria-label="Rename A">Rename</button></lm-option
    ><lm-option value="b">B</lm-option></lm-list
  >`,
  markdown: html`<lm-markdown
    .markdown=${'# Markdown\n\nHello **world**'}
    label="Markdown"
  ></lm-markdown>`,
  map: html`<lm-map label="Demo map" .center=${[-3.7, 40.4]} zoom="5"></lm-map>`,
  'media-player': html`<lm-media-player src="clip.mp4" label="Demo video"></lm-media-player>`,
  menu: html`<lm-menu
    ><button slot="trigger">Menu</button><lm-menu-item>Profile</lm-menu-item></lm-menu
  >`,
  'menu-item': html`<lm-menu-item value="profile">Profile</lm-menu-item>`,
  option: html`<lm-option value="a" label="A"></lm-option>`,
  'phone-input': html`<lm-phone-input label="Phone" country="ES"></lm-phone-input>`,
  'page-grid': html`<lm-page-grid><div>A</div></lm-page-grid>`,
  panel: html`<lm-panel heading="Inspector" closable><p>Body</p></lm-panel>`,
  'panel-zone': html`<lm-panel-zone name="zone" label="Panels"
    ><lm-panel name="one" heading="One">Body</lm-panel></lm-panel-zone
  >`,
  'panel-group': html`<lm-panel-group
    ><lm-panel-zone name="zone" label="Panels"
      ><lm-panel name="one" heading="One">Body</lm-panel></lm-panel-zone
    ></lm-panel-group
  >`,
  progress: html`<lm-progress label="Upload" value="40"></lm-progress>`,
  prompt: html`<lm-prompt .value=${'echo hi'} prompt="$"></lm-prompt>`,
  popover: html`<lm-popover
    ><button slot="trigger">Filters</button>
    <div>Content</div></lm-popover
  >`,
  pagination: html`<lm-pagination total="12" page="6"></lm-pagination>`,
  radio: html`<lm-radio value="a">A</lm-radio>`,
  'radio-group': html`<lm-radio-group label="Plan"
    ><lm-radio value="a">A</lm-radio><lm-radio value="b">B</lm-radio></lm-radio-group
  >`,
  'relative-time': html`<lm-relative-time date="2024-01-01T00:00:00Z"></lm-relative-time>`,
  scheduler: html`<lm-scheduler
    label="Schedule"
    view="week"
    date="2020-01-15"
    time-zone="UTC"
    locale="en-US"
    interactive
    cues
    .resources=${SCHEDULER_SSR_RESOURCES}
    .events=${SCHEDULER_SSR_EVENTS}
    .slots=${SCHEDULER_SSR_SLOTS}
  ></lm-scheduler>`,
  'scheduler-event': html`<lm-scheduler-event
    locale="en-US"
    time-zone="UTC"
    .event=${{
      id: 'consultation',
      title: 'Consultation',
      start: '2020-01-15T09:00:00Z',
      end: '2020-01-15T10:00:00Z',
      resourceId: 'room-a',
      status: 'confirmed',
      tone: 'primary',
    }}
  ></lm-scheduler-event>`,
  'scheduler-resource': html`<lm-scheduler-resource
    .resource=${{
      id: 'room-a',
      title: 'Room A',
      subtitle: 'Second floor',
      tone: 'neutral',
    }}
    ><p>Lane content</p></lm-scheduler-resource
  >`,
  'scheduler-slot': html`<lm-scheduler-slot
    locale="en-US"
    time-zone="UTC"
    .slot=${{
      id: 'booking-1',
      start: '2020-01-15T09:00:00Z',
      end: '2020-01-15T09:30:00Z',
      resourceId: 'room-a',
      status: 'available',
      title: 'Open booking',
    }}
  ></lm-scheduler-slot>`,
  scrollbar: html`<lm-scrollbar label="Log"><p>Entry</p></lm-scrollbar>`,
  select: html`<lm-select label="Plan" name="plan"
    ><option value="a">A</option>
    <option value="b">B</option></lm-select
  >`,
  skeleton: html`<lm-skeleton animated lines="3"></lm-skeleton>`,
  slider: html`<lm-slider label="Volume" value="40"></lm-slider>`,
  spinner: html`<lm-spinner></lm-spinner>`,
  column: html`<lm-column><span>A</span></lm-column>`,
  switch: html`<lm-switch>Notify</lm-switch>`,
  'svg-editor': html`<lm-svg-editor
    label="Icon source"
    .value=${'<svg viewBox="0 0 10 10"><rect width="10" height="10" /></svg>'}
  ></lm-svg-editor>`,
  'vector-editor': html`<lm-vector-editor
    label="Shapes"
    .value=${{
      width: 320,
      height: 200,
      objects: [{ id: 'box', type: 'rect', x: 24, y: 24, width: 96, height: 64 }],
    }}
  ></lm-vector-editor>`,
  table: html`<lm-table
    .columns=${[
      { key: 'name', label: 'Name' },
      { key: 'role', label: 'Role' },
    ]}
    .rows=${[{ name: 'Ada', role: 'Engineer' }]}
  ></lm-table>`,
  tabs: html`<lm-tabs selected="one"
    ><lm-tab name="one">One</lm-tab><lm-panel slot="panel" name="one">First</lm-panel
    ><lm-tab name="two">Two</lm-tab></lm-tabs
  >`,
  tab: html`<lm-tab name="one">One</lm-tab>`,
  terminal: html`<lm-terminal label="Terminal"></lm-terminal>`,
  sparkline: html`<lm-sparkline
    type="line"
    label="Revenue trend"
    .values=${[10, 20, 15, 30, 25]}
  ></lm-sparkline>`,
  textarea: html`<lm-textarea label="Note" name="note"></lm-textarea>`,
  'time-list': html`<lm-time-list value="09:30" locale="en-US"></lm-time-list>`,
  'time-picker': html`<lm-time-picker
    label="Start time"
    name="start"
    value="09:30"
  ></lm-time-picker>`,
  'timezone-list': html`<lm-timezone-list value="Europe/Madrid" locale="en-US"></lm-timezone-list>`,
  'timezone-picker': html`<lm-timezone-picker
    label="Time zone"
    name="zone"
    value="Europe/Madrid"
  ></lm-timezone-picker>`,
  toast: html`<lm-toast label="Notifications"></lm-toast>`,
  tooltip: html`<lm-tooltip content="Helpful text"><button>Trigger</button></lm-tooltip>`,
  tree: html`<lm-tree label="Files" editable drop-targets>
    <lm-tree-item value="src" label="src" expanded
      ><button slot="actions" type="button" aria-label="Rename src">Rename</button
      ><lm-tree-item value="index" label="index.ts"></lm-tree-item
    ></lm-tree-item>
  </lm-tree>`,
  'tree-item': html`<lm-tree-item value="src" label="src" expanded
    ><lm-tree-item value="index" label="index.ts"></lm-tree-item
  ></lm-tree-item>`,
  window: html`<lm-window open heading="Inspector"><p>Body</p></lm-window>`,
};

/**
 * Fixtures shared by the Node smoke test and the browser hydration test.
 *
 * Keep the markup representative: slotted content, form values and open
 * surfaces should be present in the server response when the component
 * supports them.
 */
export const SSR_FIXTURES: Record<string, SsrFixture> = Object.fromEntries(
  Object.entries(SSR_FIXTURE_MANIFEST).map(([name, fixture]) => {
    const template = templates[name];
    if (!template) throw new Error(`Missing SSR template for ${name}`);
    return [name, { ...fixture, template }];
  }),
);

/** OHLC data shared by the finance SSR fixture and its hydration test. */
export const FINANCE_SSR_OHLC = [
  { x: 10, open: 100, high: 108, low: 98, close: 105, volume: 1200 },
  { x: 20, open: 105, high: 106, low: 96, close: 99, volume: 900 },
  { x: 30, open: 99, high: 112, low: 99, close: 110, volume: 1500 },
] as const;

const FINANCE_FIXTURE = html`<lm-chart
  type="candlestick"
  label="ACME daily"
  .ohlc=${FINANCE_SSR_OHLC}
></lm-chart>`;

/** Renders a named fixture to declarative-shadow-DOM HTML for hydration tests. */
export function renderSsrFixture(name: string): string {
  if (name === 'chart-finance') {
    registerChartRenderer(candlestickChartRenderer);
    resetIdCounter();
    return collectResultSync(render(FINANCE_FIXTURE));
  }
  const fixture = SSR_FIXTURES[name];
  if (!fixture) throw new Error(`Unknown SSR fixture: ${name}`);
  resetIdCounter();
  return collectResultSync(render(fixture.template));
}
