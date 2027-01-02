import { afterEach, describe, expect, it } from 'vitest';
import './breadcrumb.js';
import './breadcrumb-item.js';
import type { LmBreadcrumb } from './breadcrumb.js';
import type { LmBreadcrumbItem } from './breadcrumb-item.js';

function createBreadcrumb(): { breadcrumb: LmBreadcrumb; items: LmBreadcrumbItem[] } {
  const breadcrumb = document.createElement('lm-breadcrumb') as LmBreadcrumb;
  breadcrumb.innerHTML = `
    <lm-breadcrumb-item href="/">Home</lm-breadcrumb-item>
    <lm-breadcrumb-item href="/library">Library</lm-breadcrumb-item>
    <lm-breadcrumb-item current>Data</lm-breadcrumb-item>
  `;
  document.body.append(breadcrumb);
  return {
    breadcrumb,
    items: [...breadcrumb.querySelectorAll('lm-breadcrumb-item')] as LmBreadcrumbItem[],
  };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-breadcrumb', () => {
  it('renders a labelled navigation landmark with a list', async () => {
    const { breadcrumb } = createBreadcrumb();
    await breadcrumb.updateComplete;

    const nav = breadcrumb.shadowRoot?.querySelector('nav');
    expect(nav?.getAttribute('aria-label')).toBe('Breadcrumb');
    expect(breadcrumb.shadowRoot?.querySelector('[part="list"]')).not.toBeNull();
  });

  it('uses a custom label', async () => {
    const { breadcrumb } = createBreadcrumb();
    breadcrumb.label = 'Ruta';
    await breadcrumb.updateComplete;

    expect(breadcrumb.shadowRoot?.querySelector('nav')?.getAttribute('aria-label')).toBe('Ruta');
  });

  it('marks the last item as current by default', async () => {
    const breadcrumb = document.createElement('lm-breadcrumb') as LmBreadcrumb;
    breadcrumb.innerHTML = `
      <lm-breadcrumb-item href="/">Home</lm-breadcrumb-item>
      <lm-breadcrumb-item href="/library">Library</lm-breadcrumb-item>
      <lm-breadcrumb-item>Data</lm-breadcrumb-item>
    `;
    document.body.append(breadcrumb);
    await breadcrumb.updateComplete;
    const items = [...breadcrumb.querySelectorAll('lm-breadcrumb-item')] as LmBreadcrumbItem[];
    await Promise.all(items.map((item) => item.updateComplete));

    expect(items[2]?.current).toBe(true);
    expect(items[2]?.shadowRoot?.querySelector('[aria-current="page"]')).not.toBeNull();
  });

  it('applies the parent separator and lets items override it', async () => {
    const breadcrumb = document.createElement('lm-breadcrumb') as LmBreadcrumb;
    breadcrumb.separator = '/';
    breadcrumb.innerHTML = `
      <lm-breadcrumb-item href="/">Home</lm-breadcrumb-item>
      <lm-breadcrumb-item href="/library" separator="·">Library</lm-breadcrumb-item>
      <lm-breadcrumb-item>Data</lm-breadcrumb-item>
    `;
    document.body.append(breadcrumb);
    await breadcrumb.updateComplete;
    const items = [...breadcrumb.querySelectorAll('lm-breadcrumb-item')] as LmBreadcrumbItem[];
    await Promise.all(items.map((item) => item.updateComplete));

    expect(items[0]?.separator).toBe('/');
    expect(items[1]?.separator).toBe('·');
  });

  it('can opt out of automatic current', async () => {
    const breadcrumb = document.createElement('lm-breadcrumb') as LmBreadcrumb;
    breadcrumb.autoCurrent = false;
    breadcrumb.innerHTML = `
      <lm-breadcrumb-item href="/">Home</lm-breadcrumb-item>
      <lm-breadcrumb-item>Data</lm-breadcrumb-item>
    `;
    document.body.append(breadcrumb);
    await breadcrumb.updateComplete;
    const items = [...breadcrumb.querySelectorAll('lm-breadcrumb-item')] as LmBreadcrumbItem[];
    await Promise.all(items.map((item) => item.updateComplete));

    expect(items[1]?.current).toBe(false);
  });
});

describe('lm-breadcrumb-item', () => {
  it('renders links, plain text and the current page', async () => {
    const { items } = createBreadcrumb();
    await Promise.all(items.map((item) => item.updateComplete));

    expect(items[0]?.getAttribute('role')).toBe('listitem');
    expect(items[0]?.shadowRoot?.querySelector('a')?.getAttribute('href')).toBe('/');
    expect(items[2]?.shadowRoot?.querySelector('a')).toBeNull();
    expect(items[2]?.shadowRoot?.querySelector('[aria-current="page"]')).not.toBeNull();
    expect(items[0]?.shadowRoot?.querySelector('[part="separator"]')?.textContent).toContain('›');
  });

  it('accepts a custom separator', async () => {
    const { items } = createBreadcrumb();
    items[1]!.separator = '/';
    await items[1]!.updateComplete;

    expect(items[1]?.shadowRoot?.querySelector('[part="separator"]')?.textContent).toBe('/');
  });

  it('honors an explicit current item and clears it when disabled', async () => {
    const { breadcrumb, items } = createBreadcrumb();
    await breadcrumb.updateComplete;
    expect(items[2]?.current).toBe(true);

    items[2]!.current = false;
    items[0]!.current = true;
    await breadcrumb.updateComplete;
    await Promise.all(items.map((item) => item.updateComplete));
    expect(items[0]?.current).toBe(true);
    expect(items[2]?.current).toBe(false);

    items[0]!.current = false;
    breadcrumb.autoCurrent = false;
    await breadcrumb.updateComplete;
    breadcrumb.autoCurrent = true;
    await breadcrumb.updateComplete;
    expect(items[2]?.current).toBe(true);

    breadcrumb.autoCurrent = false;
    await breadcrumb.updateComplete;
    expect(items[2]?.current).toBe(false);
  });

  it('moves the automatic current marker when the last item changes', async () => {
    const breadcrumb = document.createElement('lm-breadcrumb') as LmBreadcrumb;
    breadcrumb.innerHTML = '<lm-breadcrumb-item>One</lm-breadcrumb-item>';
    document.body.append(breadcrumb);
    await breadcrumb.updateComplete;
    const first = breadcrumb.querySelector('lm-breadcrumb-item') as LmBreadcrumbItem;
    expect(first.current).toBe(true);

    const second = document.createElement('lm-breadcrumb-item') as LmBreadcrumbItem;
    second.textContent = 'Two';
    breadcrumb.append(second);
    await breadcrumb.updateComplete;
    await second.updateComplete;
    expect(first.current).toBe(false);
    expect(second.current).toBe(true);

    first.current = true;
    breadcrumb.requestUpdate();
    await breadcrumb.updateComplete;
    await Promise.all([first.updateComplete, second.updateComplete]);
    expect(second.current).toBe(false);

    breadcrumb.shadowRoot?.querySelector('slot')?.dispatchEvent(new Event('slotchange'));
    await breadcrumb.updateComplete;
    Object.defineProperty(breadcrumb, 'children', { configurable: true, value: undefined });
    try {
      expect(breadcrumb.items).toEqual([]);
    } finally {
      delete (breadcrumb as { children?: HTMLCollection }).children;
    }
  });

  it('stays empty without items', async () => {
    const breadcrumb = document.createElement('lm-breadcrumb') as LmBreadcrumb;
    document.body.append(breadcrumb);
    await breadcrumb.updateComplete;

    expect(breadcrumb.items).toEqual([]);
  });
});
