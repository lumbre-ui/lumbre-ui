import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean } from '@test-utils/axe';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { resetViewport, setViewport } from '@test-utils/viewport';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import './list.js';
import type { LmList } from './list.js';
import type { LmOption } from '../option/option.js';
import { listStyles } from './list.styles.js';
import { optionStyles } from '../option/option.styles.js';

function createList(): { list: LmList; items: LmOption[] } {
  const main = document.createElement('main');
  const list = document.createElement('lm-list') as LmList;
  list.label = 'Files';
  list.selectionMode = 'single';
  list.innerHTML = `
    <lm-option value="a">Alpha</lm-option>
    <lm-option value="b">Beta</lm-option>
    <lm-option value="c" disabled>Gamma</lm-option>
  `;
  main.append(list);
  document.body.append(main);
  return { list, items: [...list.querySelectorAll('lm-option')] };
}

function createEditableList(): { list: LmList; items: LmOption[] } {
  const main = document.createElement('main');
  const list = document.createElement('lm-list') as LmList;
  list.label = 'Files';
  list.selectionMode = 'single';
  list.editable = true;
  list.innerHTML = `
    <lm-option value="a" label="Alpha">
      <button slot="actions" type="button" aria-label="Rename Alpha">Rename</button>
      <button slot="actions" type="button" aria-label="Delete Alpha">Delete</button>
    </lm-option>
    <lm-option value="b" label="Beta">
      <button slot="actions" type="button" aria-label="Rename Beta">Rename</button>
    </lm-option>
    <lm-option value="c" label="Gamma" disabled></lm-option>
  `;
  main.append(list);
  document.body.append(main);
  return { list, items: [...list.querySelectorAll('lm-option')] };
}

async function settle(list: LmList, items: LmOption[]): Promise<void> {
  await list.updateComplete;
  await Promise.all(items.map((item) => item.updateComplete));
}

function dragEvent(
  type: string,
  clientY: number,
  dataTransfer: DataTransfer | null = null,
): DragEvent {
  const event = new Event(type, { bubbles: true, composed: true, cancelable: true });
  Object.defineProperty(event, 'clientY', { value: clientY });
  Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
  Object.defineProperty(event, 'relatedTarget', { value: null });
  return event as DragEvent;
}

function fakeTransfer(): DataTransfer {
  return {
    types: ['text/plain'],
    dropEffect: 'none',
    effectAllowed: 'all',
  } as unknown as DataTransfer;
}


function createVirtualBrowserList(): LmList {
  const main = document.createElement('main');
  const list = document.createElement('lm-list') as LmList;
  list.label = 'Project files';
  list.selectionMode = 'single';
  list.editable = true;
  list.dropTargets = true;
  list.virtual = true;
  list.rowHeight = 32;
  list.overscan = 2;
  list.style.maxBlockSize = '160px';
  list.innerHTML = Array.from({ length: 300 }, (_, index) => {
    const label = index === 290 ? 'Zebra 290' : `Item ${index}`;
    return `<lm-option value="i${index}" label="${label}"><span slot="label">${label}</span><button slot="actions" type="button" aria-label="Rename ${label}">Rename</button></lm-option>`;
  }).join('');
  main.append(list);
  document.body.append(main);
  return list;
}

async function settleVirtualBrowser(list: LmList): Promise<void> {
  await list.updateComplete;
  const scrollbar = list.shadowRoot?.querySelector('lm-scrollbar') as
    | (HTMLElement & { updateComplete?: Promise<unknown> })
    | null;
  await scrollbar?.updateComplete;
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await list.updateComplete;
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await list.updateComplete;
}

function virtualViewport(list: LmList): HTMLElement {
  const scrollbar = list.shadowRoot?.querySelector('lm-scrollbar');
  const viewport = scrollbar?.shadowRoot?.querySelector<HTMLElement>('[part~="viewport"]');
  if (!viewport) throw new Error('Missing list viewport');
  return viewport;
}

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-lm-theme');
  document.documentElement.removeAttribute('dir');
  resetViewport();
});

describe('lm-list in the browser', () => {
  it('has no axe violations in light and dark themes', async () => {
    const { list } = createList();
    await list.updateComplete;

    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await list.updateComplete;
      await expectAxeClean();
    }
  });

  it('selects with the keyboard and skips disabled items', async () => {
    const { list, items } = createList();
    await list.updateComplete;
    const onChange = (): void => undefined;
    list.addEventListener('lm-change', onChange);

    items[0]?.focus();
    await userEvent.keyboard('{ArrowDown}');
    await list.updateComplete;

    expect(list.value).toBe('b');
    expect(items[1]?.shadowRoot?.querySelector('[aria-selected="true"]')).not.toBeNull();
    expect(document.activeElement).toBe(items[1]);

    await userEvent.keyboard('{ArrowDown}');
    await list.updateComplete;
    expect(list.value).toBe('a');
    expect(document.activeElement).toBe(items[0]);
  });

  it('supports RTL, localized labels, states and forced-colors CSS on mobile', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    document.documentElement.dir = 'rtl';
    setViewport('mobile');
    const { list, items } = createList();
    list.label = '';
    await list.updateComplete;

    const base = list.shadowRoot?.querySelector('.base');
    expect(base?.getAttribute('aria-label')).toBe('Lista');
    expect(list.matches(':dir(rtl)')).toBe(true);
    expect(list.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth + 1);

    list.selectionMode = 'multiple';
    await list.updateComplete;
    expect(base?.getAttribute('aria-multiselectable')).toBe('true');
    list.select('a');
    list.select('b');
    expect(list.selectedValues).toEqual(['a', 'b']);
    expect(getComputedStyle(items[0] as Element).direction).toBe('rtl');

    const styles = listStyles.cssText;
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('CanvasText');
    expect(styles).not.toContain('animation:');
    expect(styles).not.toContain('transition:');
    await expectAxeClean();
    await configureLumbreLocalization({ locale: 'en' });
  });

  it('exposes accessible row actions and inline editing across viewports', async () => {
    const { list, items } = createEditableList();
    await settle(list, items);

    const action = items[0]?.querySelector<HTMLButtonElement>('button[slot="actions"]');
    const semantic = items[0]?.shadowRoot?.querySelector<HTMLElement>('[data-lm-semantic]');
    expect(action?.closest('[role="option"]')).toBeNull();
    expect(semantic?.getAttribute('role')).toBe('gridcell');

    for (const viewport of ['desktop', 'tablet', 'mobile'] as const) {
      setViewport(viewport);
      await list.updateComplete;
      await expectAxeClean();
    }
    setViewport('mobile');

    action?.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(list.value).toBe('');
    action?.click();
    expect(list.value).toBe('');
    expect(action?.getAttribute('aria-label')).toBe('Rename Alpha');

    items[0]?.focus();
    await userEvent.keyboard('{F2}');
    await settle(list, items);
    expect(list.editingValue).toBe('a');
    const input = items[0]?.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    expect(input).not.toBeNull();
    await expectAxeClean();

    if (!input) return;
    input.value = 'Renamed';
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    input.dispatchEvent(new Event('compositionstart', { bubbles: true, composed: true }));
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
    );
    await settle(list, items);
    expect(list.editingValue).toBe('a');

    input.dispatchEvent(new Event('compositionend', { bubbles: true, composed: true }));
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
    );
    await settle(list, items);
    expect(list.editingValue).toBeNull();
    expect(document.activeElement).toBe(items[0]);
    expect(list.value).toBe('');

    list.select('a');
    await settle(list, items);
    expect(list.value).toBe('a');
    expect(items[0]?.shadowRoot?.querySelector('[aria-selected="true"]')).not.toBeNull();

    list.startEdit('a');
    await settle(list, items);
    const escapeInput = items[0]?.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    escapeInput?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    );
    await settle(list, items);
    expect(list.editingValue).toBeNull();
    expect(document.activeElement).toBe(items[0]);
    expect(list.value).toBe('a');
  });

  it('keeps actions and editor aligned in RTL, forced colors and reduced motion', async () => {
    document.documentElement.dir = 'rtl';
    const { list, items } = createEditableList();
    await settle(list, items);
    list.startEdit('a');
    await settle(list, items);

    expect(list.matches(':dir(rtl)')).toBe(true);
    expect(items[0]?.matches(':dir(rtl)')).toBe(true);
    const styles = `${listStyles.cssText}\n${optionStyles.cssText}`;
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('Highlight');
    expect(styles).toContain('inset-inline');
    expect(styles).not.toContain('animation:');
    expect(styles).not.toContain('transition:');
    await expectAxeClean();
  });

  it('shows row drop indicators, emits cancelable lm-drop and supports keyboard drops', async () => {
    document.documentElement.dir = 'rtl';
    const { list, items } = createList();
    list.dropTargets = true;
    await settle(list, items);
    const target = items[0] as LmOption;
    const rect = target.getBoundingClientRect();
    const drops: Array<{ position: string; source: string; value: string }> = [];
    list.addEventListener('lm-drop', (event) => {
      const detail = (event as CustomEvent).detail as {
        position: string;
        source: string;
        value: string;
      };
      drops.push({ position: detail.position, source: detail.source, value: detail.value });
    });
    const transfer = fakeTransfer();

    target.dispatchEvent(dragEvent('dragover', rect.top + rect.height * 0.1, transfer));
    expect(target.getAttribute('data-drop-position')).toBe('before');
    target.dispatchEvent(dragEvent('dragover', rect.top + rect.height * 0.5, transfer));
    expect(target.getAttribute('data-drop-position')).toBe('inside');
    target.dispatchEvent(dragEvent('dragover', rect.top + rect.height * 0.9, transfer));
    expect(target.getAttribute('data-drop-position')).toBe('after');
    await expectAxeClean();

    const drop = dragEvent('drop', rect.top + rect.height * 0.9, transfer);
    target.dispatchEvent(drop);
    await settle(list, items);
    expect(drop.defaultPrevented).toBe(true);
    expect(target.hasAttribute('data-drop-target')).toBe(false);
    expect(drops).toEqual([{ position: 'after', source: 'pointer', value: 'a' }]);
    expect(list.children).toHaveLength(3);
    expect(list.value).toBe('');

    target.focus();
    target.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        altKey: true,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    await settle(list, items);
    expect(drops[1]).toEqual({ position: 'after', source: 'keyboard', value: 'a' });
    expect(document.activeElement).toBe(target);
    expect(list.matches(':dir(rtl)')).toBe(true);
    const styles = `${listStyles.cssText}\n${optionStyles.cssText}`;
    expect(styles).toContain('data-drop-position');
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('Highlight');
    expect(list.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth + 1);
    await expectAxeClean();
  });

  it('announces keyboard drops in Spanish', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    const { list, items } = createList();
    list.dropTargets = true;
    await settle(list, items);
    const target = items[0] as LmOption;
    target.focus();
    target.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowUp',
        altKey: true,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    await list.updateComplete;
    expect(list.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Soltar antes de: Alpha',
    );
    await configureLumbreLocalization({ locale: 'en' });
  });

  it('reconciles rows without losing scroll, selection or focus', async () => {
    const main = document.createElement('main');
    const list = document.createElement('lm-list') as LmList;
    list.label = 'Files';
    list.selectionMode = 'single';
    list.style.maxBlockSize = '110px';
    list.innerHTML = Array.from(
      { length: 8 },
      (_, index) => `<lm-option value="i${index}" label="Item ${index}">Item ${index}</lm-option>`,
    ).join('');
    main.append(list);
    document.body.append(main);
    const items = [...list.querySelectorAll<LmOption>('lm-option')];
    await settle(list, items);
    list.select('i1');
    await settle(list, items);
    const active = list.querySelector<LmOption>('lm-option[value="i1"]') as LmOption;
    active.focus();
    const viewport = list.shadowRoot
      ?.querySelector('lm-scrollbar')
      ?.shadowRoot?.querySelector<HTMLElement>('[part~="viewport"]');
    if (!viewport) throw new Error('Missing list viewport');
    viewport.scrollTop = 60;
    expect(viewport.scrollTop).toBeGreaterThan(0);

    const result = list.reconcile([
      ...items
        .slice()
        .reverse()
        .map((item) => ({ key: item.value })),
      { key: 'i8', update: (option) => (option.label = 'Item 8') },
    ]);
    await settle(list, [...result.elements]);

    expect(result.elements[0]).toBe(items[7]);
    expect(list.querySelector('lm-option[value="i1"]')).toBe(active);
    expect(active.selected).toBe(true);
    expect(list.value).toBe('i1');
    expect(document.activeElement).toBe(active);
    expect(viewport.scrollTop).toBe(60);
    expect(list.querySelector<LmOption>('lm-option[value="i8"]')?.label).toBe('Item 8');
    await expectAxeClean();
  });

  it('virtualizes a large list across viewports, RTL, forced colors and axe', async () => {
    const list = createVirtualBrowserList();
    await settleVirtualBrowser(list);
    const viewport = virtualViewport(list);
    expect(viewport.clientHeight).toBeGreaterThan(0);
    const initial = [...list.querySelectorAll<LmOption>('lm-option')];
    expect(initial.length).toBeGreaterThan(0);
    expect(initial.length).toBeLessThan(20);
    expect(initial.length).toBeLessThan(300 / 10);
    const first = initial[0] as LmOption;
    expect(first.getAttribute('role')).toBe('row');
    expect(first.getAttribute('aria-setsize')).toBe('300');
    expect(first.getAttribute('aria-posinset')).toBe('1');
    expect(list.querySelector('lm-option[value="i250"]')).toBeNull();

    for (const viewportMode of ['desktop', 'tablet', 'mobile'] as const) {
      setViewport(viewportMode);
      await settleVirtualBrowser(list);
      await expectAxeClean();
    }

    document.documentElement.dir = 'rtl';
    await settleVirtualBrowser(list);
    expect(list.matches(':dir(rtl)')).toBe(true);
    expect(list.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth + 1);
    const styles = `${listStyles.cssText}\n${optionStyles.cssText}`;
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('--lm-row-height');
    expect(styles).toContain('Highlight');
    await expectAxeClean();

    viewport.scrollTop = 180 * 32;
    viewport.dispatchEvent(new Event('scroll'));
    await settleVirtualBrowser(list);
    const scrolled = [...list.querySelectorAll<LmOption>('lm-option')];
    expect(scrolled[0]?.value).not.toBe(first.value);
    const posinset = Number(scrolled[0]?.getAttribute('aria-posinset') ?? 0);
    expect(posinset).toBeGreaterThan(100);
    expect(list.querySelector('lm-option[value="i10"]')).toBeNull();

    const target = scrolled[0] as LmOption;
    target.focus();
    await userEvent.keyboard('{End}');
    await settleVirtualBrowser(list);
    const last = list.querySelector<LmOption>('lm-option[value="i299"]');
    expect(last).not.toBeNull();
    expect(document.activeElement).toBe(last);
    expect(viewport.scrollTop).toBeGreaterThan(180 * 32);

    last?.focus();
    await userEvent.keyboard('z');
    await settleVirtualBrowser(list);
    const zebra = list.querySelector<LmOption>('lm-option[value="i290"]');
    expect(zebra).not.toBeNull();
    expect(document.activeElement).toBe(zebra);

    const visible = [...list.querySelectorAll<LmOption>('lm-option')].find(
      (item) => item.value !== 'i290',
    ) as LmOption;
    const action = visible.querySelector<HTMLButtonElement>('button[slot="actions"]');
    expect(action).not.toBeNull();
    const selectedBeforeAction = list.value;
    action?.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(list.value).toBe(selectedBeforeAction);
    action?.click();
    expect(list.value).toBe(selectedBeforeAction);

    expect(list.startEdit(visible.value)).toBe(true);
    await settleVirtualBrowser(list);
    const input = list
      .querySelector<LmOption>(`lm-option[value="${visible.value}"]`)
      ?.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    expect(input).not.toBeNull();
    await expectAxeClean();
    input?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    );
    await settleVirtualBrowser(list);

    const row = list.querySelector<LmOption>(`lm-option[value="${visible.value}"]`);
    if (!row) throw new Error('Missing virtual row');
    const rect = row.getBoundingClientRect();
    const transfer = fakeTransfer();
    row.dispatchEvent(dragEvent('dragover', rect.top + rect.height * 0.9, transfer));
    expect(row.getAttribute('data-drop-position')).toBe('after');
    let dropped = '';
    list.addEventListener('lm-drop', (event) => {
      dropped = (event as CustomEvent<{ value: string }>).detail.value;
    });
    const drop = dragEvent('drop', rect.top + rect.height * 0.9, transfer);
    row.dispatchEvent(drop);
    expect(drop.defaultPrevented).toBe(true);
    expect(dropped).toBe(row.value);
    expect(list.children.length).toBeLessThan(20);
  });
});
