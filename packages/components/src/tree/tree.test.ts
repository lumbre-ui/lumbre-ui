import { afterEach, describe, expect, it, vi } from 'vitest';
import './tree.js';
import './tree-item.js';
import type { LmTree } from './tree.js';
import type { LmTreeItem } from './tree-item.js';

function createTree(): { tree: LmTree; root: LmTreeItem; child: LmTreeItem; file: LmTreeItem } {
  const tree = document.createElement('lm-tree') as LmTree;
  tree.label = 'Files';
  tree.innerHTML = `
    <lm-tree-item value="src" label="src" expanded>
      <lm-tree-item value="index" label="index.ts"></lm-tree-item>
    </lm-tree-item>
    <lm-tree-item value="readme" label="README.md"></lm-tree-item>
  `;
  document.body.append(tree);
  return {
    tree,
    root: tree.querySelector('lm-tree-item') as LmTreeItem,
    child: tree.querySelector('lm-tree-item lm-tree-item') as LmTreeItem,
    file: [...tree.children][1] as LmTreeItem,
  };
}

async function settle(tree: LmTree): Promise<LmTreeItem[]> {
  const items = [...tree.querySelectorAll<LmTreeItem>('lm-tree-item')];
  await tree.updateComplete;
  await Promise.all(items.map((item) => item.updateComplete));
  return items;
}

function semantic(item: LmTreeItem): HTMLElement {
  const element = item.shadowRoot?.querySelector<HTMLElement>('[data-lm-semantic]');
  if (!element) throw new Error('Missing semantic treeitem surface');
  return element;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-tree', () => {
  it('assigns tree roles, levels and expanded state to the semantic surface', async () => {
    const { tree, root, child, file } = createTree();
    await settle(tree);

    expect(root.getAttribute('role')).toBeNull();
    expect(semantic(root).getAttribute('role')).toBe('treeitem');
    expect(semantic(root).getAttribute('aria-level')).toBe('1');
    expect(semantic(root).getAttribute('aria-expanded')).toBe('true');
    expect(semantic(child).getAttribute('aria-level')).toBe('2');
    expect(semantic(file).getAttribute('aria-level')).toBe('1');
    expect(semantic(root).getAttribute('tabindex')).toBe('0');
  });

  it('selects a node with click and emits lm-change', async () => {
    const { tree, file } = createTree();
    await settle(tree);
    const onChange = vi.fn();
    tree.addEventListener('lm-change', onChange);

    file.click();
    await settle(tree);

    expect(file.selected).toBe(true);
    expect(tree.value).toBe('readme');
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { value: 'readme', values: ['readme'] } }),
    );
  });

  it('navigates visible nodes with the keyboard', async () => {
    const { tree, root, child } = createTree();
    await settle(tree);
    root.focus();
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await settle(tree);
    expect(document.activeElement).toBe(child);

    child.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await settle(tree);
    expect(document.activeElement).toBe(root);
  });

  it('collapses with ArrowLeft and expands with ArrowRight', async () => {
    const { tree, root, child } = createTree();
    await settle(tree);
    root.focus();
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await settle(tree);
    expect(root.expanded).toBe(false);

    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle(tree);
    expect(root.expanded).toBe(true);

    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle(tree);
    expect(document.activeElement).toBe(child);
  });

  it('skips disabled items during keyboard navigation', async () => {
    const tree = document.createElement('lm-tree') as LmTree;
    tree.label = 'Files';
    tree.innerHTML = `
      <lm-tree-item value="root" label="root" expanded>
        <lm-tree-item value="disabled" label="disabled" disabled></lm-tree-item>
        <lm-tree-item value="child" label="child"></lm-tree-item>
      </lm-tree-item>
      <lm-tree-item value="last" label="last"></lm-tree-item>
    `;
    document.body.append(tree);
    await settle(tree);
    const root = tree.querySelector('lm-tree-item[value="root"]') as LmTreeItem;
    const child = tree.querySelector('lm-tree-item[value="child"]') as LmTreeItem;
    const last = tree.querySelector('lm-tree-item[value="last"]') as LmTreeItem;
    const disabled = tree.querySelector('lm-tree-item[value="disabled"]') as LmTreeItem;

    root.focus();
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await settle(tree);
    expect(document.activeElement).toBe(child);
    expect(semantic(disabled).getAttribute('tabindex')).toBe('-1');

    child.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await settle(tree);
    expect(document.activeElement).toBe(last);

    last.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    await settle(tree);
    expect(document.activeElement).toBe(root);
  });

  it('emits lm-expand for lazy nodes', async () => {
    const tree = document.createElement('lm-tree') as LmTree;
    tree.innerHTML = '<lm-tree-item value="lazy" label="Lazy" has-children></lm-tree-item>';
    document.body.append(tree);
    await settle(tree);
    const item = tree.querySelector('lm-tree-item') as LmTreeItem;
    const onExpand = vi.fn();
    tree.addEventListener('lm-expand', onExpand);

    const toggle = item.shadowRoot?.querySelector<HTMLButtonElement>('[part~="toggle"]');
    toggle?.click();
    await settle(tree);

    expect(item.expanded).toBe(true);
    expect(onExpand).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { item, value: 'lazy' } }),
    );
  });

  it('supports multiple selection', async () => {
    const { tree, root, file } = createTree();
    tree.selectionMode = 'multiple';
    await settle(tree);
    root.click();
    file.click();
    await settle(tree);

    expect(tree.selectedValues).toEqual(['src', 'readme']);
    expect(semantic(root).getAttribute('aria-selected')).toBe('true');
    expect(semantic(file).getAttribute('aria-selected')).toBe('true');
  });

  it('keeps row actions outside the treeitem semantics and ignores their events', async () => {
    const tree = document.createElement('lm-tree') as LmTree;
    tree.innerHTML = `
      <lm-tree-item value="src" label="src">
        <button slot="actions" type="button" aria-label="Rename src">Rename</button>
      </lm-tree-item>
      <lm-tree-item value="readme" label="README.md"></lm-tree-item>
    `;
    document.body.append(tree);
    await settle(tree);
    const [root, file] = [...tree.querySelectorAll<LmTreeItem>('lm-tree-item')];
    const action = root?.querySelector<HTMLButtonElement>('button[slot="actions"]');

    expect(action?.closest('[role="treeitem"]')).toBeNull();
    expect(semantic(root as LmTreeItem).querySelector('button')).toBeNull();
    expect(root?.hasAttribute('has-actions')).toBe(true);

    const onChange = vi.fn();
    tree.addEventListener('lm-change', onChange);
    action?.click();
    await settle(tree);
    expect(tree.value).toBe('');
    expect(onChange).not.toHaveBeenCalled();

    root?.focus();
    action?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, composed: true }),
    );
    await settle(tree);
    expect(document.activeElement).toBe(root);
    expect(file?.selected).toBe(false);
  });

  it('starts editing by value, emits events and preserves selection and active node', async () => {
    const tree = document.createElement('lm-tree') as LmTree;
    tree.editable = true;
    tree.innerHTML = `
      <lm-tree-item value="src" label="src" expanded>
        <button slot="actions" type="button" aria-label="Rename src">Rename</button>
        <lm-tree-item value="index" label="index.ts"></lm-tree-item>
      </lm-tree-item>
      <lm-tree-item value="readme" label="README.md"></lm-tree-item>
    `;
    document.body.append(tree);
    await settle(tree);
    const root = tree.querySelector<LmTreeItem>('lm-tree-item[value="src"]') as LmTreeItem;
    const file = tree.querySelector<LmTreeItem>('lm-tree-item[value="readme"]') as LmTreeItem;
    tree.select('src');
    await settle(tree);

    const events: string[] = [];
    const commits: unknown[] = [];
    const cancels: unknown[] = [];
    tree.addEventListener('lm-edit-start', () => events.push('start'));
    tree.addEventListener('lm-edit-commit', (event) => {
      events.push('commit');
      commits.push((event as CustomEvent).detail);
    });
    tree.addEventListener('lm-edit-cancel', (event) => {
      events.push('cancel');
      cancels.push((event as CustomEvent).detail);
    });

    expect(tree.startEdit('src')).toBe(true);
    await settle(tree);
    expect(tree.editingValue).toBe('src');
    expect(root.editing).toBe(true);
    expect(events).toEqual(['start']);

    const input = root.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    expect(input?.value).toBe('src');
    if (input) input.value = 'Source';
    input?.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    input?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
    );
    await settle(tree);

    expect(events).toEqual(['start', 'commit']);
    expect(commits).toEqual([
      expect.objectContaining({ item: root, value: 'src', label: 'Source' }),
    ]);
    expect(tree.editingValue).toBeNull();
    expect(document.activeElement).toBe(root);
    expect(tree.value).toBe('src');
    expect(root.selected).toBe(true);
    expect(semantic(root).getAttribute('tabindex')).toBe('0');
    expect(semantic(file).getAttribute('tabindex')).toBe('-1');

    expect(tree.startEdit('src')).toBe(true);
    await settle(tree);
    const secondInput = root.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    if (secondInput) secondInput.value = 'Discarded';
    secondInput?.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    secondInput?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    );
    await settle(tree);

    expect(events).toEqual(['start', 'commit', 'start', 'cancel']);
    expect(cancels).toEqual([expect.objectContaining({ item: root, value: 'src', label: 'src' })]);
    expect(tree.editingValue).toBeNull();
    expect(document.activeElement).toBe(root);
    expect(tree.value).toBe('src');
  });

  it('starts editing with F2 when editable and respects IME composition', async () => {
    const tree = document.createElement('lm-tree') as LmTree;
    tree.editable = true;
    tree.innerHTML = '<lm-tree-item value="a" label="Alpha"></lm-tree-item>';
    document.body.append(tree);
    await settle(tree);
    const item = tree.querySelector<LmTreeItem>('lm-tree-item') as LmTreeItem;

    const commits: unknown[] = [];
    tree.addEventListener('lm-edit-commit', (event) => {
      commits.push((event as CustomEvent).detail);
    });

    item.focus();
    item.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true }));
    await settle(tree);
    expect(tree.editingValue).toBe('a');

    const input = item.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    if (!input) throw new Error('Missing edit input');
    input.value = 'Nuevo';
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    input.dispatchEvent(new Event('compositionstart', { bubbles: true, composed: true }));
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
    );
    await settle(tree);
    expect(tree.editingValue).toBe('a');
    expect(commits).toHaveLength(0);

    input.dispatchEvent(new Event('compositionend', { bubbles: true, composed: true }));
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
    );
    await settle(tree);
    expect(tree.editingValue).toBeNull();
    expect(commits).toEqual([expect.objectContaining({ value: 'a', label: 'Nuevo' })]);
  });
});
