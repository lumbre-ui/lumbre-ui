import { afterEach, describe, expect, it } from 'vitest';
import { LitElement } from 'lit';
import { defineElement } from './define-element.js';
import { ItemCollectionController } from './item-collection.js';
import { LumbreItemElement } from './item-element.js';

class TestItem extends LumbreItemElement {}

class TestCollection extends LitElement {
  readonly collection = new ItemCollectionController(this);
}

defineElement('test-item-element', TestItem);
defineElement('test-item-collection', TestCollection);

function createCollection(): TestCollection {
  const collection = document.createElement('test-item-collection') as TestCollection;
  document.body.append(collection);
  return collection;
}

function createItem(value: string, label: string, disabled = false): TestItem {
  const item = document.createElement('test-item-element') as TestItem;
  item.value = value;
  item.label = label;
  item.disabled = disabled;
  return item;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('ItemCollectionController', () => {
  it('normalizes native options and rich items', () => {
    const collection = createCollection();
    const native = document.createElement('option');
    native.value = 'free';
    native.textContent = 'Free';
    collection.append(native, createItem('pro', 'Pro'), createItem('team', 'Team', true));

    const { items } = collection.collection;
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({ value: 'free', label: 'Free', disabled: false });
    expect(items[1]).toMatchObject({ value: 'pro', label: 'Pro', disabled: false });
    expect(items[2]).toMatchObject({ value: 'team', label: 'Team', disabled: true });
    expect(collection.collection.enabledItems).toHaveLength(2);
  });

  it('finds values and navigates enabled items', () => {
    const collection = createCollection();
    collection.append(createItem('a', 'A'), createItem('b', 'B', true), createItem('c', 'C'));

    expect(collection.collection.findByValue('c')?.label).toBe('C');
    expect(collection.collection.indexOf('c')).toBe(2);
    expect(collection.collection.firstEnabled()?.value).toBe('a');
    expect(collection.collection.lastEnabled()?.value).toBe('c');
    expect(collection.collection.nextEnabled('a', 1)?.value).toBe('c');
    expect(collection.collection.nextEnabled('a', -1)?.value).toBe('c');
  });

  it('starts at the first or last enabled item when the value is unknown', () => {
    const collection = createCollection();
    collection.append(createItem('a', 'A'), createItem('b', 'B', true), createItem('c', 'C'));

    expect(collection.collection.nextEnabled('missing', 1)?.value).toBe('a');
    expect(collection.collection.nextEnabled('missing', -1)?.value).toBe('c');
  });

  it('uses label, then text, then value for the item text', () => {
    const item = createItem('value', '');
    expect(item.text).toBe('value');
    item.textContent = 'Visible';
    expect(item.text).toBe('Visible');
    item.innerHTML = 'Visible <button slot="actions">Delete</button>';
    expect(item.text).toBe('Visible');
    item.label = 'Label';
    expect(item.text).toBe('Label');
  });

  it('requests an update when items change', async () => {
    const collection = createCollection();
    await collection.updateComplete;

    collection.append(createItem('a', 'A'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    await collection.updateComplete;

    expect(collection.collection.items).toHaveLength(1);
  });
});
