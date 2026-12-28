import { afterEach, describe, expect, it, vi } from 'vitest';
import './list.js';
import type { LmList, ListDropDetail } from './list.js';
import type { LmOption } from '../option/option.js';

function rect(top: number, height: number): DOMRect {
  return {
    x: 0,
    y: top,
    top,
    bottom: top + height,
    left: 0,
    right: 120,
    width: 120,
    height,
    toJSON: () => ({}),
  } as DOMRect;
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

function createList(mode: 'none' | 'single' | 'multiple' = 'single'): {
  list: LmList;
  items: LmOption[];
} {
  const list = document.createElement('lm-list') as LmList;
  list.selectionMode = mode;
  list.innerHTML = `
    <lm-option value="a">Alpha</lm-option>
    <lm-option value="b">Beta</lm-option>
    <lm-option value="c" disabled>Gamma</lm-option>
  `;
  document.body.append(list);
  return { list, items: [...list.querySelectorAll('lm-option')] };
}

async function settle(list: LmList, items: LmOption[]): Promise<void> {
  await list.updateComplete;
  await Promise.all(items.map((item) => item.updateComplete));
}

function semantic(item: LmOption): HTMLElement {
  const element = item.shadowRoot?.querySelector<HTMLElement>('[data-lm-semantic]');
  if (!element) throw new Error('Missing semantic option surface');
  return element;
}


function createVirtualList(
  count = 120,
  options: { editable?: boolean; dropTargets?: boolean; labels?: (index: number) => string } = {},
): LmList {
  const list = document.createElement('lm-list') as LmList;
  list.label = 'Files';
  list.selectionMode = 'single';
  list.virtual = true;
  list.rowHeight = 32;
  list.overscan = 2;
  list.editable = options.editable ?? false;
  list.dropTargets = options.dropTargets ?? false;
  list.innerHTML = Array.from({ length: count }, (_, index) => {
    const label = options.labels?.(index) ?? `Item ${index}`;
    const actions = options.editable
      ? `<button slot="actions" type="button" aria-label="Rename ${label}">Rename</button>`
      : '';
    return `<lm-option value="i${index}" label="${label}">${label}${actions}</lm-option>`;
  }).join('');
  document.body.append(list);
  return list;
}

async function settleVirtual(list: LmList): Promise<LmOption[]> {
  await list.updateComplete;
  const scrollbar = list.shadowRoot?.querySelector('lm-scrollbar') as
    | (HTMLElement & { updateComplete?: Promise<unknown> })
    | null;
  await scrollbar?.updateComplete;
  await Promise.resolve();
  const rendered = [...list.children].filter(
    (child): child is LmOption => child.localName === 'lm-option',
  );
  await Promise.all(rendered.map((item) => item.updateComplete));
  await list.updateComplete;
  return [...list.children].filter(
    (child): child is LmOption => child.localName === 'lm-option',
  );
}

function listViewport(list: LmList): HTMLElement {
  const scrollbar = list.shadowRoot?.querySelector('lm-scrollbar');
  const viewport = scrollbar?.shadowRoot?.querySelector<HTMLElement>('[part~="viewport"]');
  if (!viewport) throw new Error('Missing list viewport');
  return viewport;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-list', () => {
  it('assigns listbox roles and a roving tabindex to the semantic surface', async () => {
    const { list, items } = createList();
    await settle(list, items);

    expect(items[0]?.getAttribute('role')).toBeNull();
    expect(semantic(items[0] as LmOption).getAttribute('role')).toBe('option');
    expect(semantic(items[0] as LmOption).getAttribute('tabindex')).toBe('0');
    expect(semantic(items[1] as LmOption).getAttribute('tabindex')).toBe('-1');
    expect(semantic(items[2] as LmOption).getAttribute('aria-disabled')).toBe('true');
  });

  it('selects with click and emits lm-change', async () => {
    const { list, items } = createList();
    await settle(list, items);
    const onChange = vi.fn();
    list.addEventListener('lm-change', onChange);

    items[1]?.click();
    await settle(list, items);

    expect(items[1]?.selected).toBe(true);
    expect(items[0]?.selected).toBe(false);
    expect(list.value).toBe('b');
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { value: 'b', values: ['b'] } }),
    );
  });

  it('supports multiple selection', async () => {
    const { list, items } = createList('multiple');
    await settle(list, items);

    items[0]?.click();
    items[1]?.click();
    await settle(list, items);

    expect(list.selectedValues).toEqual(['a', 'b']);
    expect(semantic(items[0] as LmOption).getAttribute('aria-selected')).toBe('true');
    expect(semantic(items[1] as LmOption).getAttribute('aria-selected')).toBe('true');
  });

  it('navigates with the keyboard and skips disabled items', async () => {
    const { list, items } = createList();
    await settle(list, items);
    items[1]?.focus();
    items[1]?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, composed: true }),
    );
    await settle(list, items);

    expect(list.value).toBe('a');
    expect(document.activeElement).toBe(items[0]);
  });

  it('jumps to an item by its initial letter without changing selection', async () => {
    const { list, items } = createList();
    await settle(list, items);
    const onChange = vi.fn();
    list.addEventListener('lm-change', onChange);
    items[0]?.focus();

    items[0]?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'b', bubbles: true, composed: true }),
    );
    await settle(list, items);

    expect(document.activeElement).toBe(items[1]);
    expect(list.value).toBe('');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('uses list semantics without selection', async () => {
    const { list, items } = createList('none');
    await settle(list, items);

    expect(semantic(items[0] as LmOption).getAttribute('role')).toBe('listitem');
    expect(semantic(items[0] as LmOption).hasAttribute('aria-selected')).toBe(false);
    items[0]?.click();
    await settle(list, items);
    expect(items[0]?.selected).toBe(false);
  });

  it('keeps row actions accessible in grid cells and ignores their events', async () => {
    const list = document.createElement('lm-list') as LmList;
    list.selectionMode = 'single';
    list.innerHTML = `
      <lm-option value="a" label="Alpha">
        <button slot="actions" type="button" aria-label="Rename Alpha">Rename</button>
      </lm-option>
      <lm-option value="b" label="Beta"></lm-option>
    `;
    document.body.append(list);
    const [first, second] = [...list.querySelectorAll<LmOption>('lm-option')];
    await settle(list, [first as LmOption, second as LmOption]);

    const action = first?.querySelector<HTMLButtonElement>('button[slot="actions"]');
    expect(action?.closest('[role="option"]')).toBeNull();
    expect(semantic(first as LmOption).querySelector('button')).toBeNull();
    expect(first?.hasAttribute('has-actions')).toBe(true);

    const onChange = vi.fn();
    list.addEventListener('lm-change', onChange);
    action?.click();
    await settle(list, [first as LmOption, second as LmOption]);
    expect(list.value).toBe('');
    expect(onChange).not.toHaveBeenCalled();

    first?.focus();
    action?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, composed: true }),
    );
    await settle(list, [first as LmOption, second as LmOption]);
    expect(document.activeElement).toBe(first);
    expect(list.value).toBe('');
  });

  it('starts editing by value, emits events and preserves selection and focus', async () => {
    const list = document.createElement('lm-list') as LmList;
    list.selectionMode = 'single';
    list.editable = true;
    list.innerHTML = `
      <lm-option value="a" label="Alpha">
        <button slot="actions" type="button" aria-label="Rename Alpha">Rename</button>
      </lm-option>
      <lm-option value="b" label="Beta"></lm-option>
    `;
    document.body.append(list);
    const [first, second] = [...list.querySelectorAll<LmOption>('lm-option')];
    const items = [first as LmOption, second as LmOption];
    await settle(list, items);
    list.select('a');
    await settle(list, items);

    const events: string[] = [];
    const commits: unknown[] = [];
    const cancels: unknown[] = [];
    list.addEventListener('lm-edit-start', () => events.push('start'));
    list.addEventListener('lm-edit-commit', (event) => {
      events.push('commit');
      commits.push((event as CustomEvent).detail);
    });
    list.addEventListener('lm-edit-cancel', (event) => {
      events.push('cancel');
      cancels.push((event as CustomEvent).detail);
    });

    expect(list.startEdit('a')).toBe(true);
    await settle(list, items);
    expect(list.editingValue).toBe('a');
    expect(events).toEqual(['start']);
    expect(first?.editing).toBe(true);

    const input = first?.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    expect(input?.value).toBe('Alpha');
    expect(first?.shadowRoot?.activeElement).toBe(input);
    input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', bubbles: true, composed: true }));
    expect(list.editingValue).toBe('a');

    if (input) input.value = 'Renamed';
    input?.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    input?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
    );
    await settle(list, items);

    expect(events).toEqual(['start', 'commit']);
    expect(commits).toEqual([
      expect.objectContaining({ item: first, value: 'a', label: 'Renamed' }),
    ]);
    expect(list.editingValue).toBeNull();
    expect(first?.editing).toBe(false);
    expect(document.activeElement).toBe(first);
    expect(list.value).toBe('a');
    expect(first?.selected).toBe(true);
    expect(semantic(first as LmOption).getAttribute('tabindex')).toBe('0');

    expect(list.startEdit('a')).toBe(true);
    await settle(list, items);
    const secondInput = first?.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    if (secondInput) secondInput.value = 'Discarded';
    secondInput?.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    secondInput?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    );
    await settle(list, items);

    expect(events).toEqual(['start', 'commit', 'start', 'cancel']);
    expect(cancels).toEqual([
      expect.objectContaining({ item: first, value: 'a', label: 'Alpha' }),
    ]);
    expect(list.editingValue).toBeNull();
    expect(document.activeElement).toBe(first);
    expect(list.value).toBe('a');
  });

  it('starts editing with F2 when editable and respects IME composition', async () => {
    const list = document.createElement('lm-list') as LmList;
    list.editable = true;
    list.innerHTML = '<lm-option value="a" label="Alpha"></lm-option>';
    document.body.append(list);
    const option = list.querySelector<LmOption>('lm-option') as LmOption;
    await settle(list, [option]);

    const commits: unknown[] = [];
    list.addEventListener('lm-edit-commit', (event) => {
      commits.push((event as CustomEvent).detail);
    });

    option.focus();
    option.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true }));
    await settle(list, [option]);
    expect(list.editingValue).toBe('a');

    const input = option.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    if (!input) throw new Error('Missing edit input');
    input.value = 'Nuevo';
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    input.dispatchEvent(new Event('compositionstart', { bubbles: true, composed: true }));
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
    );
    await settle(list, [option]);
    expect(list.editingValue).toBe('a');
    expect(commits).toHaveLength(0);

    input.dispatchEvent(new Event('compositionend', { bubbles: true, composed: true }));
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
    );
    await settle(list, [option]);
    expect(list.editingValue).toBeNull();
    expect(commits).toEqual([expect.objectContaining({ value: 'a', label: 'Nuevo' })]);
  });

  it('marks per-row drop targets and emits cancelable lm-drop on pointer drop', async () => {
    const list = document.createElement('lm-list') as LmList;
    list.selectionMode = 'single';
    list.dropTargets = true;
    list.innerHTML = `
      <lm-option value="a" label="Alpha"></lm-option>
      <lm-option value="b" label="Beta"></lm-option>
      <lm-option value="c" label="Gamma" disabled></lm-option>
    `;
    document.body.append(list);
    const [first, second, disabled] = [...list.querySelectorAll<LmOption>('lm-option')];
    const items = [first as LmOption, second as LmOption, disabled as LmOption];
    await settle(list, items);
    vi.spyOn(first as LmOption, 'getBoundingClientRect').mockReturnValue(rect(0, 40));

    const drops: CustomEvent<ListDropDetail>[] = [];
    list.addEventListener('lm-drop', (event) => {
      drops.push(event as CustomEvent<ListDropDetail>);
    });
    const transfer = fakeTransfer();

    const before = dragEvent('dragover', 5, transfer);
    first?.dispatchEvent(before);
    expect(before.defaultPrevented).toBe(true);
    expect(first?.getAttribute('data-drop-target')).toBe('');
    expect(first?.getAttribute('data-drop-position')).toBe('before');

    first?.dispatchEvent(dragEvent('dragover', 20, transfer));
    expect(first?.getAttribute('data-drop-position')).toBe('inside');
    first?.dispatchEvent(dragEvent('dragover', 35, transfer));
    expect(first?.getAttribute('data-drop-position')).toBe('after');

    const drop = dragEvent('drop', 5, transfer);
    first?.dispatchEvent(drop);
    await settle(list, items);

    expect(drop.defaultPrevented).toBe(true);
    expect(first?.hasAttribute('data-drop-target')).toBe(false);
    expect(first?.hasAttribute('data-drop-position')).toBe(false);
    expect(drops).toHaveLength(1);
    expect(drops[0]?.cancelable).toBe(true);
    expect(drops[0]?.detail).toEqual({
      item: first,
      value: 'a',
      position: 'before',
      source: 'pointer',
      dataTransfer: transfer,
    });
    expect(list.children).toHaveLength(3);
    expect(list.value).toBe('');

    const overDisabled = dragEvent('dragover', 20, transfer);
    disabled?.dispatchEvent(overDisabled);
    expect(overDisabled.defaultPrevented).toBe(false);
    expect(disabled?.hasAttribute('data-drop-target')).toBe(false);
  });

  it('supports menu and keyboard drop requests with announcements and cancellation', async () => {
    const list = document.createElement('lm-list') as LmList;
    list.dropTargets = true;
    list.innerHTML = `
      <lm-option value="a" label="Alpha"></lm-option>
      <lm-option value="b" label="Beta"></lm-option>
    `;
    document.body.append(list);
    const [first, second] = [...list.querySelectorAll<LmOption>('lm-option')];
    const items = [first as LmOption, second as LmOption];
    await settle(list, items);

    const drops: CustomEvent<ListDropDetail>[] = [];
    list.addEventListener('lm-drop', (event) => {
      drops.push(event as CustomEvent<ListDropDetail>);
    });

    expect(list.requestDrop('a', 'before')).toBe(true);
    expect(drops[0]?.detail).toEqual({
      item: first,
      value: 'a',
      position: 'before',
      source: 'api',
      dataTransfer: null,
    });

    expect(list.requestDrop('a', 'after', { source: 'menu' })).toBe(true);
    await settle(list, items);
    expect(drops[1]?.detail).toMatchObject({ position: 'after', source: 'menu' });
    expect(list.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Drop after: Alpha',
    );

    first?.focus();
    const keyboard = new KeyboardEvent('keydown', {
      key: 'ArrowUp',
      altKey: true,
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    first?.dispatchEvent(keyboard);
    expect(keyboard.defaultPrevented).toBe(true);
    expect(drops[2]?.detail).toMatchObject({ value: 'a', position: 'before', source: 'keyboard' });
    first?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        altKey: true,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    first?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        altKey: true,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    await settle(list, items);
    expect(drops.slice(2).map((event) => event.detail.position)).toEqual([
      'before',
      'after',
      'inside',
    ]);
    expect(list.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Drop inside: Alpha',
    );
    expect(document.activeElement).toBe(first);
    expect(list.value).toBe('');
    expect(list.children).toHaveLength(2);

    list.addEventListener('lm-drop', (event) => event.preventDefault());
    expect(list.requestDrop('a', 'inside', { source: 'menu' })).toBe(false);
    expect(list.requestDrop('missing', 'inside')).toBe(false);

    list.dropTargets = false;
    await list.updateComplete;
    expect(list.requestDrop('a', 'inside')).toBe(false);
  });

  it('reconciles list children by value while preserving selection, focus and fallback', async () => {
    const list = document.createElement('lm-list') as LmList;
    list.selectionMode = 'single';
    list.innerHTML = `
      <lm-option value="a" label="Alpha"></lm-option>
      <lm-option value="b" label="Beta"></lm-option>
      <lm-option value="c" label="Gamma"></lm-option>
    `;
    document.body.append(list);
    const [a, b, c] = [...list.querySelectorAll<LmOption>('lm-option')];
    await settle(list, [a as LmOption, b as LmOption, c as LmOption]);
    list.select('a');
    await settle(list, [a as LmOption, b as LmOption, c as LmOption]);
    (a as LmOption).focus();
    expect(document.activeElement).toBe(a);

    const updates: string[] = [];
    const result = list.reconcile([
      { key: 'c' },
      { key: 'a' },
      {
        key: 'd',
        update: (option) => {
          updates.push(option.value);
          option.label = 'Delta';
        },
      },
    ]);
    await settle(list, [...result.elements]);

    expect(result.reused).toEqual(['c', 'a']);
    expect(result.created).toEqual(['d']);
    expect(result.removed).toEqual(['b']);
    expect([...list.querySelectorAll('lm-option')].map((item) => item.value)).toEqual([
      'c',
      'a',
      'd',
    ]);
    expect(result.elements[1]).toBe(a);
    expect(result.elements[0]).toBe(c);
    expect(result.elements[2]?.value).toBe('d');
    expect(result.elements[2]?.label).toBe('Delta');
    expect(updates).toEqual(['d']);
    expect((a as LmOption).selected).toBe(true);
    expect(list.value).toBe('a');
    expect(document.activeElement).toBe(a);
    expect(list.querySelector('lm-option[value="b"]')).toBeNull();

    const plain = document.createElement('lm-list') as LmList;
    plain.selectionMode = 'none';
    plain.innerHTML = `
      <lm-option value="a" label="Alpha"></lm-option>
      <lm-option value="b" label="Beta"></lm-option>
      <lm-option value="c" label="Gamma"></lm-option>
    `;
    document.body.append(plain);
    const plainItems = [...plain.querySelectorAll<LmOption>('lm-option')];
    await settle(plain, plainItems);
    plainItems[1]?.click();
    expect(document.activeElement).toBe(plainItems[1]);

    plain.reconcile([{ key: 'a' }, { key: 'c' }]);
    await settle(plain, [...plain.querySelectorAll<LmOption>('lm-option')]);
    expect(document.activeElement).toBe(plain.querySelector('lm-option[value="a"]'));
    const activeSurface = plain
      .querySelector<LmOption>('lm-option[value="a"]')
      ?.shadowRoot?.querySelector('[data-lm-semantic]');
    expect(activeSurface?.getAttribute('tabindex')).toBe('0');
  });

  it('virtualizes large lists with configurable row height and overscan', async () => {
    const list = createVirtualList(120);
    let rendered = await settleVirtual(list);

    expect(rendered).toHaveLength(12);
    expect(rendered.map((item) => item.value)).toEqual(
      Array.from({ length: 12 }, (_, index) => `i${index}`),
    );
    const first = rendered[0] as LmOption;
    expect(semantic(first).getAttribute('aria-setsize')).toBe('120');
    expect(semantic(first).getAttribute('aria-posinset')).toBe('1');
    expect(first.hasAttribute('data-lm-virtual')).toBe(true);
    expect(list.querySelector('lm-option[value="i50"]')).toBeNull();
    const base = list.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    expect(base?.getAttribute('style')).toContain('--lm-row-height: 32px');
    expect(base?.getAttribute('style')).toContain(`padding-block-end: ${(120 - 12) * 32}px`);

    const viewport = listViewport(list);
    viewport.scrollTop = 50 * 32;
    viewport.dispatchEvent(new Event('scroll'));
    rendered = await settleVirtual(list);

    expect(rendered[0]?.value).toBe('i48');
    expect(semantic(rendered[0] as LmOption).getAttribute('aria-posinset')).toBe('49');
    expect(list.querySelector('lm-option[value="i0"]')).toBeNull();
    expect(list.querySelector('lm-option[value="i50"]')).toBe(rendered[2]);
  });

  it('navigates, selects and typeaheads across the full virtual list', async () => {
    const list = createVirtualList(100, {
      labels: (index) => (index === 90 ? 'Zebra 90' : `Item ${index}`),
    });
    let rendered = await settleVirtual(list);
    const first = rendered[0] as LmOption;
    first.focus();

    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', bubbles: true }));
    rendered = await settleVirtual(list);
    const zebra = list.querySelector<LmOption>('lm-option[value="i90"]');
    expect(zebra).not.toBeNull();
    expect(document.activeElement).toBe(zebra);
    expect(list.value).toBe('');
    expect(semantic(zebra as LmOption).getAttribute('aria-posinset')).toBe('91');

    (document.activeElement as LmOption).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
    );
    rendered = await settleVirtual(list);
    const last = list.querySelector<LmOption>('lm-option[value="i99"]');
    expect(last).not.toBeNull();
    expect(document.activeElement).toBe(last);
    expect(list.value).toBe('i99');
    expect(semantic(last as LmOption).getAttribute('aria-setsize')).toBe('100');
    expect(listViewport(list).scrollTop).toBeGreaterThan(0);

    last?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    rendered = await settleVirtual(list);
    expect(document.activeElement).toBe(rendered[0]);
    expect(list.value).toBe('i0');
  });

  it('keeps actions, inline editing and drop targets working in virtual rows', async () => {
    const list = createVirtualList(80, { editable: true, dropTargets: true });
    await settleVirtual(list);
    const action = list.children[0]?.querySelector<HTMLButtonElement>('button[slot="actions"]');
    expect(action?.getAttribute('aria-label')).toBe('Rename Item 0');
    action?.click();
    await settleVirtual(list);
    expect(list.value).toBe('');

    expect(list.startEdit('i50')).toBe(true);
    await settleVirtual(list);
    expect(list.editingValue).toBe('i50');
    const editing = list.querySelector<LmOption>('lm-option[value="i50"]');
    expect(editing).not.toBeNull();
    const input = editing?.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    expect(input).not.toBeNull();
    if (input) input.value = 'Renamed';
    expect(list.commitEdit()).toBe(true);
    await settleVirtual(list);
    expect(list.editingValue).toBeNull();

    const target = list.children[0] as LmOption;
    const transfer = fakeTransfer();
    const over = dragEvent('dragover', 0, transfer);
    target.dispatchEvent(over);
    expect(over.defaultPrevented).toBe(true);
    expect(target.hasAttribute('data-drop-target')).toBe(true);
    const drops: Array<{ value: string; position: string; source: string }> = [];
    list.addEventListener('lm-drop', (event) => {
      const detail = (event as CustomEvent<ListDropDetail>).detail;
      drops.push({ value: detail.value, position: detail.position, source: detail.source });
    });
    const drop = dragEvent('drop', 0, transfer);
    target.dispatchEvent(drop);
    await settleVirtual(list);
    expect(drop.defaultPrevented).toBe(true);
    expect(drops).toEqual([{ value: target.value, position: 'inside', source: 'pointer' }]);
    expect(list.requestDrop('i79', 'after', { source: 'menu' })).toBe(true);
    expect(drops[1]).toEqual({ value: 'i79', position: 'after', source: 'menu' });
    const current = list.children[0] as LmOption;
    current.focus();
    current.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        altKey: true,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    await settleVirtual(list);
    expect(drops[2]).toEqual({
      value: current.value,
      position: 'after',
      source: 'keyboard',
    });
  });

  it('reconciles virtual rows preserving state and restores the full DOM when disabled', async () => {
    const list = createVirtualList(100);
    await settleVirtual(list);
    const viewport = listViewport(list);
    viewport.scrollTop = 48 * 32;
    viewport.dispatchEvent(new Event('scroll'));
    let rendered = await settleVirtual(list);
    list.select('i50');
    await settleVirtual(list);
    const active = list.querySelector<LmOption>('lm-option[value="i50"]');
    expect(active).not.toBeNull();
    active?.focus();
    const scrollTop = viewport.scrollTop;

    const result = list.reconcile([
      { key: 'new', update: (item) => (item.label = 'New file') },
      ...[...Array.from({ length: 100 }, (_, index) => `i${index}`)].reverse().map((key) => ({
        key,
      })),
    ]);
    rendered = await settleVirtual(list);
    expect(result.created).toEqual(['new']);
    expect(result.elements).toHaveLength(101);
    expect(result.elements[50]).toBe(active);
    expect(list.querySelector('lm-option[value="i50"]')).toBe(active);
    expect(active?.selected).toBe(true);
    expect(list.value).toBe('i50');
    expect(document.activeElement).toBe(active);
    expect(viewport.scrollTop).toBe(scrollTop);
    expect(list.querySelector<LmOption>('lm-option[value="i50"]')?.label).toBe('Item 50');

    list.virtual = false;
    await list.updateComplete;
    const all = [...list.querySelectorAll<LmOption>('lm-option')];
    expect(all).toHaveLength(101);
    expect(all[0]?.value).toBe('new');
    expect(all[0]?.label).toBe('New file');
    expect(active?.hasAttribute('data-lm-virtual')).toBe(false);
    expect(active?.parentElement).toBe(list);
  });
});
