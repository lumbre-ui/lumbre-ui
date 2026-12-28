import { afterEach, describe, expect, it, vi } from 'vitest';
import { reconcileKeyedChildren, resolveActiveKey } from './reconcile.js';

function createParent(keys: string[]): HTMLDivElement {
  const parent = document.createElement('div');
  for (const key of keys) {
    const element = document.createElement('span');
    element.dataset.key = key;
    element.textContent = key;
    parent.append(element);
  }
  document.body.append(parent);
  return parent;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('reconcileKeyedChildren', () => {
  it('reuses keyed elements, creates new ones, removes missing ones and moves minimally', () => {
    const parent = createParent(['a', 'b', 'c']);
    const [a, b, c] = [...parent.children] as HTMLElement[];
    const insertBefore = vi.spyOn(parent, 'insertBefore');
    const updated: Array<[string, number]> = [];

    const result = reconcileKeyedChildren<HTMLElement>(parent, [
      {
        key: 'a',
        update: (element, index) => {
          updated.push([element.textContent ?? '', index]);
        },
      },
      {
        key: 'd',
        create: () => {
          const element = document.createElement('span');
          element.textContent = 'd';
          return element;
        },
        update: (element, index) => {
          updated.push([element.textContent ?? '', index]);
        },
      },
      { key: 'c' },
    ]);

    expect([...parent.children].map((element) => element.textContent)).toEqual(['a', 'd', 'c']);
    expect(result.elements.map((element) => element.textContent)).toEqual(['a', 'd', 'c']);
    expect(result.created).toEqual(['d']);
    expect(result.reused).toEqual(['a', 'c']);
    expect(result.removed).toEqual(['b']);
    expect(result.elements[0]).toBe(a);
    expect(result.elements[2]).toBe(c);
    expect(b?.isConnected).toBe(false);
    expect(result.elements[1]?.getAttribute('data-key')).toBe('d');
    expect(insertBefore).toHaveBeenCalledTimes(1);
    expect(updated).toEqual([
      ['a', 0],
      ['d', 1],
    ]);
  });

  it('does not move elements when whitespace text nodes separate them', () => {
    const parent = document.createElement('div');
    parent.innerHTML = `
      <span data-key="a">a</span>
      <span data-key="b">b</span>
    `;
    document.body.append(parent);
    const insertBefore = vi.spyOn(parent, 'insertBefore');

    const result = reconcileKeyedChildren<HTMLElement>(parent, [{ key: 'a' }, { key: 'b' }]);

    expect(result.reused).toEqual(['a', 'b']);
    expect(insertBefore).not.toHaveBeenCalled();
  });

  it('removes duplicate existing children and ignores duplicate descriptors', () => {
    const parent = document.createElement('div');
    parent.innerHTML = `
      <span data-key="a">first</span>
      <span data-key="a">duplicate</span>
      <span data-key="b">b</span>
    `;
    document.body.append(parent);

    const result = reconcileKeyedChildren<HTMLElement>(parent, [
      { key: 'a' },
      { key: 'a' },
      { key: 'b' },
    ]);

    expect(result.elements.map((element) => element.textContent)).toEqual(['first', 'b']);
    expect(result.reused).toEqual(['a', 'b']);
    expect(result.created).toEqual([]);
    expect(result.removed).toEqual(['a']);
    expect(parent.children).toHaveLength(2);
  });

  it('reads default keys from data-key, value and id', () => {
    const parent = document.createElement('div');
    parent.innerHTML = `
      <div data-key="data">Data</div>
      <div value="value">Value</div>
      <div id="id">Id</div>
    `;
    document.body.append(parent);

    const result = reconcileKeyedChildren<HTMLElement>(parent, [
      { key: 'id' },
      { key: 'value' },
      { key: 'data' },
      { key: 'new', create: () => document.createElement('div') },
    ]);

    expect(result.elements.map((element) => element.textContent)).toEqual(['Id', 'Value', 'Data', '']);
    expect(result.elements[3]?.getAttribute('data-key')).toBe('new');
    expect(result.reused).toEqual(['id', 'value', 'data']);
    expect(result.created).toEqual(['new']);
  });

  it('honors custom keyOf and match filters', () => {
    const parent = document.createElement('div');
    parent.innerHTML = `
      <span class="keep" data-id="one">1</span>
      <span class="skip" data-id="ignored">ignored</span>
      <span class="keep" data-id="two">2</span>
    `;
    document.body.append(parent);

    const result = reconcileKeyedChildren<HTMLElement>(
      parent,
      [{ key: 'two' }, { key: 'one' }],
      {
        keyOf: (element) => element.getAttribute('data-id'),
        match: (element) => element.classList.contains('keep'),
      },
    );

    expect(result.reused).toEqual(['two', 'one']);
    expect([...parent.children].map((element) => element.getAttribute('data-id'))).toEqual([
      'ignored',
      'two',
      'one',
    ]);
  });

  it('throws when a new key has no element or factory', () => {
    const parent = document.createElement('div');
    document.body.append(parent);
    expect(() => reconcileKeyedChildren(parent, [{ key: 'missing' }])).toThrow(
      'Missing element factory for key "missing"',
    );
  });
});

describe('resolveActiveKey', () => {
  it('keeps the active key when present', () => {
    expect(resolveActiveKey('b', ['a', 'b'], ['a'])).toBe('b');
  });

  it('falls back to the preferred key, then the first key', () => {
    expect(resolveActiveKey('removed', ['a', 'b'], ['missing', 'b'])).toBe('b');
    expect(resolveActiveKey('removed', ['a', 'b'], ['missing'])).toBe('a');
    expect(resolveActiveKey('', [], ['a'])).toBe('');
  });
});
