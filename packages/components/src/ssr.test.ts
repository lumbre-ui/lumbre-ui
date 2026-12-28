// @vitest-environment node

import { beforeEach, describe, expect, it } from 'vitest';
import { html, type TemplateResult } from 'lit';
import { render } from '@lit-labs/ssr';
import { collectResultSync } from '@lit-labs/ssr/lib/render-result.js';
import { resetIdCounter } from '@lumbre-ui/core';
import { stripHtmlComments } from '@test-utils/ssr';
import { SSR_FIXTURES } from '@test-utils/ssr-fixtures';
import { registerChartRenderer, unregisterChartRenderer } from './chart/chart-renderer.js';
import { lineChartRenderer } from './chart/renderers/xy/index.js';
import { candlestickChartRenderer } from './chart/renderers/finance/index.js';
import { registerMarkdownDiagramRenderer } from './markdown/diagram-renderer.js';
import { mermaidRenderer } from './markdown/mermaid.js';

const cases: Array<[tag: string, template: TemplateResult]> = Object.values(SSR_FIXTURES).map(
  ({ tag, template }) => [tag, template],
);

describe('SSR smoke test', () => {
  beforeEach(() => {
    resetIdCounter();
  });

  it.each(cases)('renders %s with declarative shadow DOM', (tag, template) => {
    const output = collectResultSync(render(template));

    expect(output).toContain(`<${tag}`);
    expect(output).toContain('shadowrootmode="open"');
    expect(output).not.toContain('undefined');
  });

  it.each(cases)('renders %s deterministically', (_tag, template) => {
    resetIdCounter();
    const first = collectResultSync(render(template));
    resetIdCounter();
    const second = collectResultSync(render(template));

    expect(second).toBe(first);
  });

  it('renders scheduler resources, overlapping events, all-day rows and slots on the server', () => {
    const fixture = SSR_FIXTURES.scheduler;
    if (!fixture) throw new Error('Missing scheduler fixture');
    const output = collectResultSync(render(fixture.template));
    const text = stripHtmlComments(output);

    expect(text).toContain('Morning consultation');
    expect(text).toContain('Team stand-up');
    expect(text).toContain('Conference');
    expect(text).toContain('Room A');
    expect(text).toContain('Room B');
    expect(text).toContain('Available');
    expect(text).toContain('data-event-id="consultation"');
    expect(text).toContain('data-event-id="standup"');
    expect(text).toContain('data-slot-id="booking-1"');
    expect(text).toContain('part="resource"');
    expect(text).toContain('data-lane-index="0"');
    expect(text).not.toContain('undefined');
  });

  it('omits the current-time marker deterministically on the server until hydration', () => {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const template = html`<lm-scheduler
      view="day"
      date=${today}
      time-zone="UTC"
      show-current-time
    ></lm-scheduler>`;
    resetIdCounter();
    const first = collectResultSync(render(template));
    resetIdCounter();
    const second = collectResultSync(render(template));

    expect(second).toBe(first);
    expect(first).not.toContain('part="now"');
  });

  it('renders Markdown on the server', () => {
    const fixture = SSR_FIXTURES.markdown;
    if (!fixture) throw new Error('Missing markdown fixture');
    const output = collectResultSync(render(fixture.template));

    expect(output).toContain('<h1');
    expect(output).toContain('Markdown');
    expect(output).toContain('<strong');
    expect(output).toContain('world');
  });

  it('renders Mermaid diagrams deterministically on the server and keeps the code fallback', () => {
    const template = html`<lm-markdown
      .markdown=${'```mermaid\nflowchart TD\n  A[Start] --> B[Done]\n```'}
    ></lm-markdown>`;
    const dispose = registerMarkdownDiagramRenderer(mermaidRenderer);
    try {
      resetIdCounter();
      const first = collectResultSync(render(template));
      resetIdCounter();
      const second = collectResultSync(render(template));

      expect(second).toBe(first);
      expect(first).toContain('<svg');
      expect(first).toContain('role="img"');
      expect(first).toContain('<title');
      expect(first).toContain('Start');
      expect(first).not.toContain('<script');
    } finally {
      dispose();
    }

    const fallback = collectResultSync(render(template));
    expect(fallback).toContain('<lm-code');
    expect(fallback).not.toContain('role="img"');
  });

  it('renders chart geometry deterministically on the server', () => {
    const fixture = SSR_FIXTURES.chart;
    if (!fixture) throw new Error('Missing chart fixture');
    registerChartRenderer(lineChartRenderer);
    resetIdCounter();
    const first = collectResultSync(render(fixture.template));
    resetIdCounter();
    const second = collectResultSync(render(fixture.template));
    unregisterChartRenderer('line');

    expect(second).toBe(first);
    expect(first).toContain('<path');
    expect(first).toContain('<table');
    expect(first).toContain('Alpha');
  });

  it('renders finance OHLC geometry deterministically on the server', () => {
    registerChartRenderer(candlestickChartRenderer);
    const template = html`<lm-chart
      type="candlestick"
      label="ACME daily"
      .ohlc=${[
        { x: 10, open: 100, high: 108, low: 98, close: 105, volume: 1200 },
        { x: 20, open: 105, high: 106, low: 96, close: 99, volume: 900 },
      ]}
    ></lm-chart>`;
    resetIdCounter();
    const first = collectResultSync(render(template));
    resetIdCounter();
    const second = collectResultSync(render(template));
    unregisterChartRenderer('candlestick');

    expect(second).toBe(first);
    expect(first).toContain('part="description"');
    expect(first).toContain('Candlestick OHLC chart');
    expect(first).toContain('<path');
    expect(first).toContain('<table');
    expect(first).toContain('Open');
    expect(first).toContain('Volume');
  });

  it('renders the code editor value in the server markup', () => {
    const fixture = SSR_FIXTURES['code-editor'];
    if (!fixture) throw new Error('Missing code-editor fixture');
    const output = collectResultSync(render(fixture.template));

    expect(output).toContain('const answer = 42;');
    expect(output).toContain('<textarea');
  });

  it('keeps the inherited viewport in the initial markup', () => {
    const output = collectResultSync(
      render(
        html`<main data-viewport="mobile" data-viewport-mode="mobile">
          <lm-button>Save</lm-button>
        </main>`,
      ),
    );

    expect(output).toContain('data-viewport="mobile"');
    expect(output).toContain('data-viewport-mode="mobile"');
  });

  it('renders the select trigger and keeps the surface client-only', () => {
    const output = collectResultSync(
      render(
        html`<lm-select label="Plan" name="plan" value="a"
          ><option value="a">A</option></lm-select
        >`,
      ),
    );

    expect(output).toContain('role="combobox"');
    expect(output).toContain('aria-expanded="false"');
    const text = stripHtmlComments(output);
    expect(text).toMatch(/value-fallback[^>]*>\s*a\s*</);
    expect(output).not.toContain('Select an option');
    expect(output).not.toContain('role="listbox"');
  });

  it('renders the date trigger and keeps the calendar client-only', () => {
    const output = collectResultSync(
      render(
        html`<lm-date-picker
          label="Start date"
          name="start"
          value="2026-12-09"
          locale="en-US"
        ></lm-date-picker>`,
      ),
    );

    expect(output).toContain('aria-haspopup="dialog"');
    expect(output).toContain('aria-expanded="false"');
    expect(output).toContain('2026');
    expect(output).not.toContain('role="grid"');
  });

  it('renders the time trigger and keeps the columns client-only', () => {
    const output = collectResultSync(
      render(
        html`<lm-time-picker
          label="Start time"
          name="start"
          value="09:30"
          locale="en-US"
        ></lm-time-picker>`,
      ),
    );

    expect(output).toContain('aria-haspopup="dialog"');
    expect(output).toContain('aria-expanded="false"');
    expect(output).toContain('9:30');
    expect(output).not.toContain('role="listbox"');
  });

  it('renders the color trigger and keeps the controls client-only', () => {
    const output = collectResultSync(
      render(
        html`<lm-color-picker
          label="Brand color"
          name="brand"
          value="#112233"
          locale="en-US"
        ></lm-color-picker>`,
      ),
    );

    expect(output).toContain('aria-haspopup="dialog"');
    expect(output).toContain('aria-expanded="false"');
    expect(output).toContain('#112233');
    expect(output).not.toContain('role="slider"');
  });

  it('renders the timezone trigger and keeps the list client-only', () => {
    const output = collectResultSync(
      render(
        html`<lm-timezone-picker
          label="Time zone"
          name="zone"
          value="Europe/Madrid"
          offset-at="2026-07-15T12:00:00Z"
          locale="en-US"
        ></lm-timezone-picker>`,
      ),
    );

    expect(output).toContain('aria-haspopup="dialog"');
    expect(output).toContain('aria-expanded="false"');
    expect(output).toContain('Europe / Madrid');
    expect(output).not.toContain('role="listbox"');
  });

  it('renders a static dropzone region without drag state', () => {
    const output = collectResultSync(
      render(html`<lm-dropzone label="Uploads">Drop here</lm-dropzone>`),
    );

    expect(output).toContain('role="group"');
    expect(output).toContain('aria-label="Uploads"');
  });

  it('renders row actions and inline edit controls deterministically on the server', () => {
    const list = html`<lm-list editable label="Files"
      ><lm-option value="a" label="Alpha"
        ><button slot="actions" type="button" aria-label="Rename Alpha">Rename</button
        ></lm-option></lm-list
    >`;
    const tree = html`<lm-tree editable label="Files"
      ><lm-tree-item value="src" label="src" expanded
        ><button slot="actions" type="button" aria-label="Rename src">Rename</button
        ></lm-tree-item></lm-tree
    >`;

    resetIdCounter();
    const firstList = collectResultSync(render(list));
    resetIdCounter();
    expect(collectResultSync(render(list))).toBe(firstList);
    expect(firstList).toContain('slot="actions"');
    expect(firstList).toContain('part="actions"');
    expect(firstList).toContain('aria-label="Rename Alpha"');
    expect(firstList).not.toContain('undefined');

    resetIdCounter();
    const firstTree = collectResultSync(render(tree));
    resetIdCounter();
    expect(collectResultSync(render(tree))).toBe(firstTree);
    expect(firstTree).toContain('slot="actions"');
    expect(firstTree).toContain('part="actions"');
    expect(firstTree).toContain('aria-label="Rename src"');
    expect(firstTree).not.toContain('undefined');
  });

  it('renders row drop targets and live status regions deterministically on the server', () => {
    const list = html`<lm-list drop-targets label="Files"
      ><lm-option value="a" label="Alpha"></lm-option
    ></lm-list>`;
    const tree = html`<lm-tree drop-targets label="Files"
      ><lm-tree-item value="src" label="src"></lm-tree-item
    ></lm-tree>`;

    resetIdCounter();
    const firstList = collectResultSync(render(list));
    resetIdCounter();
    expect(collectResultSync(render(list))).toBe(firstList);
    expect(firstList).toContain('drop-targets');
    expect(firstList).toContain('part="status"');
    expect(firstList).toContain('aria-live="polite"');
    expect(firstList).not.toContain('undefined');

    resetIdCounter();
    const firstTree = collectResultSync(render(tree));
    resetIdCounter();
    expect(collectResultSync(render(tree))).toBe(firstTree);
    expect(firstTree).toContain('drop-targets');
    expect(firstTree).toContain('part="status"');
    expect(firstTree).toContain('aria-live="polite"');
    expect(firstTree).not.toContain('undefined');
  });

  it('does not touch browser globals while rendering', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');

    expect(() => collectResultSync(render(html`<lm-input label="Name"></lm-input>`))).not.toThrow();
  });

  it('renders virtual list and tree windows deterministically on the server', () => {
    const list = html`<lm-list
      virtual
      row-height="32"
      overscan="2"
      selection-mode="single"
      label="Files"
      >${Array.from(
        { length: 20 },
        (_, index) =>
          html`<lm-option value="i${index}" label="File ${index}">File ${index}</lm-option>`,
      )}</lm-list
    >`;
    const tree = html`<lm-tree
      virtual
      row-height="32"
      overscan="2"
      label="Project"
      ><lm-tree-item value="src" label="src" expanded
        ><lm-tree-item value="index" label="index.ts"></lm-tree-item></lm-tree-item
      >${Array.from(
        { length: 20 },
        (_, index) =>
          html`<lm-tree-item value="f${index}" label="File ${index}"></lm-tree-item>`,
      )}</lm-tree
    >`;

    resetIdCounter();
    const firstList = collectResultSync(render(list));
    resetIdCounter();
    const secondList = collectResultSync(render(list));
    expect(secondList).toBe(firstList);
    expect(firstList).toContain('virtual');
    expect(firstList).toContain('row-height="32"');
    expect(firstList).toContain('overscan="2"');
    expect(firstList).toContain('--lm-row-height: 32px');
    expect(firstList).toContain('File 19');
    expect(firstList).not.toContain('undefined');

    resetIdCounter();
    const firstTree = collectResultSync(render(tree));
    resetIdCounter();
    const secondTree = collectResultSync(render(tree));
    expect(secondTree).toBe(firstTree);
    expect(firstTree).toContain('virtual');
    expect(firstTree).toContain('--lm-row-height: 32px');
    expect(firstTree).toContain('index.ts');
    expect(firstTree).toContain('File 19');
    expect(firstTree).not.toContain('undefined');
  });
});
