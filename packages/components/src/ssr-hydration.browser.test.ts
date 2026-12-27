import '@lit-labs/ssr-client/lit-element-hydrate-support.js';
import { afterEach, describe, expect, it } from 'vitest';
import { resetIdCounter } from '@lumbre-ui/core';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import { resetViewport } from '@test-utils/viewport';
import { SSR_FIXTURE_MANIFEST } from '@test-utils/ssr-fixture-manifest';
import type { LmButton } from './button/button.js';
import type { LmInput } from './input/input.js';
import type { LmScheduler } from './scheduler/scheduler.js';
import type { LmSelect } from './select/select.js';
import type { LmTreeItem } from './tree/tree-item.js';
import { registerChartRenderer, unregisterChartRenderer } from './chart/chart-renderer.js';
import { candlestickChartRenderer } from './chart/renderers/finance/index.js';

const supportsDeclarativeShadowDom = typeof document.body.setHTMLUnsafe === 'function';

const componentLoaders = import.meta.glob('./*/index.ts');

async function serverFixture(name: string): Promise<string> {
  const response = await fetch(`/__ssr-fixture?name=${encodeURIComponent(name)}`);
  expect(response.ok).toBe(true);
  return response.text();
}

async function loadFixture(name: string): Promise<void> {
  const fixture = SSR_FIXTURE_MANIFEST[name];
  if (!fixture) throw new Error(`Unknown SSR fixture: ${name}`);

  for (const entry of [fixture.entry, ...(fixture.entries ?? [])]) {
    const load = componentLoaders[`./${entry}/index.ts`];
    expect(load, `Missing component entry for ${entry}`).toBeDefined();
    await load?.();
  }
}

async function hydrateFixture(
  name: string,
  markPart?: string,
  beforeLoad?: () => void,
): Promise<HTMLElement> {
  const fixture = SSR_FIXTURE_MANIFEST[name];
  if (!fixture) throw new Error(`Unknown SSR fixture: ${name}`);

  const markup = await serverFixture(name);
  resetIdCounter();
  document.documentElement.setAttribute('data-viewport', 'desktop');
  document.body.setHTMLUnsafe(markup);

  const element = document.body.querySelector<HTMLElement>(`:scope > ${fixture.tag}`);
  expect(element).not.toBeNull();
  if (!element) throw new Error(`Missing ${fixture.tag}`);

  const shadow = element.shadowRoot;
  expect(shadow).not.toBeNull();
  if (!shadow) throw new Error(`Missing shadow root for ${fixture.tag}`);

  const marked = markPart
    ? shadow.querySelector<HTMLElement>(`[part="${markPart}"]`)
    : (shadow.querySelector<HTMLElement>('[part]') ?? shadow.firstElementChild);
  marked?.setAttribute('data-server-node', 'true');
  const rootCount = shadow.childNodes.length;

  for (const [key, value] of Object.entries(fixture.properties ?? {})) {
    (element as unknown as Record<string, unknown>)[key] = value;
  }

  beforeLoad?.();
  await loadFixture(name);

  await (element as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
  await new Promise((resolve) => requestAnimationFrame(resolve));

  expect(shadow.childNodes.length).toBe(rootCount);
  if (marked) expect(shadow.querySelector('[data-server-node="true"]')).toBe(marked);
  return element;
}

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-lm-theme');
  resetViewport();
});

describe.skipIf(!supportsDeclarativeShadowDom)('SSR hydration in the browser', () => {
  it.each(Object.keys(SSR_FIXTURE_MANIFEST))(
    'hydrates %s without replacing server nodes',
    async (name) => {
      const element = await hydrateFixture(name);
      expect(element.shadowRoot).not.toBeNull();
    },
  );

  it('hydrates scheduler data and interactive controls without replacing server nodes', async () => {
    const scheduler = (await hydrateFixture('scheduler', 'base')) as LmScheduler;
    expect(scheduler.resources).toHaveLength(2);
    expect(scheduler.events).toHaveLength(3);
    expect(scheduler.slots).toHaveLength(1);
    expect(scheduler.interactive).toBe(true);
    expect(scheduler.cues).toBe(true);
    expect(
      scheduler.shadowRoot?.querySelectorAll('lm-scheduler-event[data-event-id]').length,
    ).toBeGreaterThanOrEqual(3);
    expect(
      scheduler.shadowRoot?.querySelector('lm-scheduler-resource[data-resource-id]'),
    ).not.toBeNull();
    expect(scheduler.shadowRoot?.querySelector('lm-scheduler-slot[data-slot-id]')).not.toBeNull();
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')).not.toBeNull();
  });

  it('hydrates a server-rendered finance chart without replacing its marks', async () => {
    const markup = await serverFixture('chart-finance');
    resetIdCounter();
    document.documentElement.setAttribute('data-viewport', 'desktop');
    document.body.setHTMLUnsafe(markup);
    const element = document.body.querySelector<HTMLElement>(':scope > lm-chart');
    expect(element).not.toBeNull();
    if (!element) return;
    (element as unknown as Record<string, unknown>).ohlc = [
      { x: 10, open: 100, high: 108, low: 98, close: 105, volume: 1200 },
      { x: 20, open: 105, high: 106, low: 96, close: 99, volume: 900 },
      { x: 30, open: 99, high: 112, low: 99, close: 110, volume: 1500 },
    ];
    const shadow = element.shadowRoot;
    expect(shadow).not.toBeNull();
    if (!shadow) return;
    const mark = shadow.querySelector('path[part="mark"]');
    expect(mark).not.toBeNull();
    mark?.setAttribute('data-server-node', 'true');
    const rootCount = shadow.childNodes.length;
    registerChartRenderer(candlestickChartRenderer);
    try {
      await import('./chart/index.js');
      await (element as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
      await new Promise((resolve) => requestAnimationFrame(resolve));
      expect(shadow.childNodes.length).toBe(rootCount);
      const hydrated = shadow.querySelector('path[part="mark"]');
      expect(hydrated?.getAttribute('data-server-node')).toBe('true');
      expect(hydrated?.getAttribute('d')).toBe(mark?.getAttribute('d'));
    } finally {
      unregisterChartRenderer('candlestick');
    }
  });

  it('hydrates form values without moving focus', async () => {
    const outside = document.createElement('button');
    outside.textContent = 'Outside';

    const input = (await hydrateFixture('input', 'input', () => {
      document.body.append(outside);
      outside.focus();
    })) as LmInput;

    expect(input.value).toBe('Ada');
    expect(document.activeElement).toBe(outside);
  });

  it('hydrates lm-button without replacing the server nodes', async () => {
    const button = (await hydrateFixture('button', 'base')) as LmButton;
    let clicks = 0;
    button.addEventListener('click', () => {
      clicks += 1;
    });

    button.click();

    expect(button.textContent).toContain('Save');
    expect(button.shadowRoot?.querySelector('[part="label"]')).not.toBeNull();
    expect(clicks).toBe(1);
  });

  it('hydrates lm-select and mounts the listbox only after opening', async () => {
    const markup = await serverFixture('select');
    expect(markup).not.toContain('part="listbox"');

    const select = (await hydrateFixture('select', 'trigger')) as LmSelect;
    expect(select.shadowRoot?.querySelector('[part="listbox"]')).toBeNull();

    select.click();
    await select.updateComplete;

    expect(select.open).toBe(true);
    expect(select.shadowRoot?.querySelector('[part="listbox"]')).not.toBeNull();
  });

  it('discovers nested tree items after hydration', async () => {
    const tree = await hydrateFixture('tree');
    const root = tree.querySelector<LmTreeItem>('lm-tree-item');
    if (!root) throw new Error('Missing root tree item');

    await root.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));

    expect(root.expanded).toBe(true);
    expect(root.shadowRoot?.querySelector('[part~="toggle"]')).not.toBeNull();
  });
});
