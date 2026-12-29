import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean } from '@test-utils/axe';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { resetViewport, setViewport } from '@test-utils/viewport';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import './tree.js';
import type { LmTree } from './tree.js';
import type { LmTreeItem } from './tree-item.js';
import { treeItemStyles, treeStyles } from './tree.styles.js';

function createTree(): { tree: LmTree; root: LmTreeItem; file: LmTreeItem } {
  const main = document.createElement('main');
  const tree = document.createElement('lm-tree') as LmTree;
  tree.label = 'Files';
  tree.innerHTML = `
    <lm-tree-item value="src" label="src" expanded>
      <lm-tree-item value="index" label="index.ts"></lm-tree-item>
    </lm-tree-item>
    <lm-tree-item value="readme" label="README.md"></lm-tree-item>
  `;
  main.append(tree);
  document.body.append(main);
  return {
    tree,
    root: tree.querySelector('lm-tree-item') as LmTreeItem,
    file: [...tree.children][1] as LmTreeItem,
  };
}

function createEditableTree(): {
  tree: LmTree;
  root: LmTreeItem;
  child: LmTreeItem;
  file: LmTreeItem;
} {
  const main = document.createElement('main');
  const tree = document.createElement('lm-tree') as LmTree;
  tree.label = 'Files';
  tree.editable = true;
  tree.innerHTML = `
    <lm-tree-item value="src" label="src" expanded>
      <button slot="actions" type="button" aria-label="Rename src">Rename</button>
      <lm-tree-item value="index" label="index.ts"></lm-tree-item>
    </lm-tree-item>
    <lm-tree-item value="readme" label="README.md">
      <button slot="actions" type="button" aria-label="Rename README.md">Rename</button>
    </lm-tree-item>
  `;
  main.append(tree);
  document.body.append(main);
  return {
    tree,
    root: tree.querySelector('lm-tree-item') as LmTreeItem,
    child: tree.querySelector('lm-tree-item lm-tree-item') as LmTreeItem,
    file: [...tree.children][1] as LmTreeItem,
  };
}

async function settle(tree: LmTree): Promise<void> {
  const items = [...tree.querySelectorAll<LmTreeItem>('lm-tree-item')];
  await tree.updateComplete;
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


function createVirtualBrowserTree(): LmTree {
  const main = document.createElement('main');
  const tree = document.createElement('lm-tree') as LmTree;
  tree.label = 'Project files';
  tree.selectionMode = 'single';
  tree.editable = true;
  tree.dropTargets = true;
  tree.virtual = true;
  tree.rowHeight = 32;
  tree.overscan = 2;
  tree.style.maxBlockSize = '160px';
  tree.style.overflow = 'auto';
  const children = Array.from(
    { length: 5 },
    (_, index) =>
      `<lm-tree-item value="src-${index}" label="src-${index}"></lm-tree-item>`,
  ).join('');
  const files = Array.from(
    { length: 300 },
    (_, index) =>
      `<lm-tree-item value="f${index}" label="File ${index}"><button slot="actions" type="button" aria-label="Rename File ${index}">Rename</button></lm-tree-item>`,
  ).join('');
  tree.innerHTML = `<lm-tree-item value="src" label="src" expanded><button slot="actions" type="button" aria-label="Rename src">Rename</button>${children}</lm-tree-item>${files}`;
  main.append(tree);
  document.body.append(main);
  return tree;
}

function semantic(item: LmTreeItem): HTMLElement {
  const element = item.shadowRoot?.querySelector<HTMLElement>('[data-lm-semantic]');
  if (!element) throw new Error('Missing semantic treeitem surface');
  return element;
}

async function settleVirtualTreeBrowser(tree: LmTree): Promise<void> {
  await tree.updateComplete;
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await tree.updateComplete;
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await tree.updateComplete;
}

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-lm-theme');
  document.documentElement.removeAttribute('dir');
  resetViewport();
});

describe('lm-tree in the browser', () => {
  it('has no axe violations in light and dark themes', async () => {
    const { tree } = createTree();
    await tree.updateComplete;
    await Promise.all(
      [...tree.querySelectorAll('lm-tree-item')].map((item) => item.updateComplete),
    );

    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await tree.updateComplete;
      await expectAxeClean();
    }
  });

  it('expands, selects and navigates with the keyboard', async () => {
    const { tree, root, file } = createTree();
    await tree.updateComplete;
    const changes: string[] = [];
    tree.addEventListener('lm-change', (event) => {
      changes.push((event as CustomEvent<{ value: string }>).detail.value);
    });

    root.focus();
    await userEvent.keyboard('{ArrowLeft}');
    await tree.updateComplete;
    expect(root.expanded).toBe(false);

    await userEvent.keyboard('{ArrowRight}');
    await tree.updateComplete;
    expect(root.expanded).toBe(true);

    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{Enter}');
    await tree.updateComplete;
    expect(tree.value).toBe('readme');
    expect(file.selected).toBe(true);
    expect(changes).toEqual(['readme']);
  });

  it('requests lazy children from the toggle', async () => {
    const main = document.createElement('main');
    const tree = document.createElement('lm-tree') as LmTree;
    tree.label = 'Workspace';
    tree.innerHTML = '<lm-tree-item value="lazy" label="Remote" has-children></lm-tree-item>';
    main.append(tree);
    document.body.append(main);
    await tree.updateComplete;
    const item = tree.querySelector('lm-tree-item') as LmTreeItem;
    const expanded: string[] = [];
    tree.addEventListener('lm-expand', (event) => {
      expanded.push((event as CustomEvent<{ value: string }>).detail.value);
    });

    item.shadowRoot?.querySelector<HTMLButtonElement>('[part~="toggle"]')?.click();
    await tree.updateComplete;
    expect(expanded).toEqual(['lazy']);
  });

  it('supports RTL, localized names, forced colors and reduced motion', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    document.documentElement.dir = 'rtl';
    const { tree, root } = createTree();
    tree.label = '';
    await tree.updateComplete;
    await root.updateComplete;

    const base = tree.shadowRoot?.querySelector('.base');
    expect(base?.getAttribute('aria-label')).toBe('Árbol');
    expect(tree.matches(':dir(rtl)')).toBe(true);

    const collapse = root.shadowRoot?.querySelector<HTMLButtonElement>('[part~="toggle"]');
    expect(collapse?.getAttribute('aria-label')).toBe('Contraer');
    root.expanded = false;
    await root.updateComplete;
    const expand = root.shadowRoot?.querySelector<HTMLButtonElement>('[part~="toggle"]');
    expect(expand?.getAttribute('aria-label')).toBe('Expandir');

    const styles = `${treeStyles.cssText}\n${treeItemStyles.cssText}`;
    expect(styles).toContain('prefers-reduced-motion: reduce');
    expect(styles).toContain('transition: none');
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('HighlightText');
    expect(styles).toContain('GrayText');
    expect(styles).toContain('margin-inline-start');
    await expectAxeClean();
    await configureLumbreLocalization({ locale: 'en' });
  });

  it('exposes accessible row actions and inline editing across viewports', async () => {
    const { tree, root, child, file } = createEditableTree();
    await settle(tree);

    const action = root.querySelector<HTMLButtonElement>('button[slot="actions"]');
    const semantic = root.shadowRoot?.querySelector<HTMLElement>('[data-lm-semantic]');
    expect(action?.closest('[role="treeitem"]')).toBeNull();
    expect(semantic?.getAttribute('role')).toBe('treeitem');
    await settle(tree);

    for (const viewport of ['desktop', 'tablet', 'mobile'] as const) {
      setViewport(viewport);
      await tree.updateComplete;
      await expectAxeClean();
    }
    setViewport('mobile');

    action?.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(tree.value).toBe('');
    action?.click();
    expect(tree.value).toBe('');
    expect(action?.getAttribute('aria-label')).toBe('Rename src');

    root.focus();
    await userEvent.keyboard('{F2}');
    await settle(tree);
    expect(tree.editingValue).toBe('src');
    const input = root.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    expect(input).not.toBeNull();
    await expectAxeClean();

    if (!input) return;
    input.value = 'Source';
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    input.dispatchEvent(new Event('compositionstart', { bubbles: true, composed: true }));
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
    );
    await settle(tree);
    expect(tree.editingValue).toBe('src');

    input.dispatchEvent(new Event('compositionend', { bubbles: true, composed: true }));
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
    );
    await settle(tree);
    expect(tree.editingValue).toBeNull();
    expect(document.activeElement).toBe(root);
    expect(tree.value).toBe('');

    tree.select('src');
    await settle(tree);
    expect(tree.value).toBe('src');
    expect(child.selected).toBe(false);
    expect(file.selected).toBe(false);

    tree.startEdit('src');
    await settle(tree);
    const escapeInput = root.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    escapeInput?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    );
    await settle(tree);
    expect(tree.editingValue).toBeNull();
    expect(document.activeElement).toBe(root);
    expect(tree.value).toBe('src');
  });

  it('keeps actions and editor aligned in RTL, forced colors and reduced motion', async () => {
    document.documentElement.dir = 'rtl';
    const { tree, root } = createEditableTree();
    await settle(tree);
    tree.startEdit('src');
    await settle(tree);

    expect(tree.matches(':dir(rtl)')).toBe(true);
    expect(root.matches(':dir(rtl)')).toBe(true);
    const styles = `${treeStyles.cssText}\n${treeItemStyles.cssText}`;
    expect(styles).toContain('prefers-reduced-motion: reduce');
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('Highlight');
    expect(styles).toContain('CanvasText');
    expect(styles).toContain('margin-inline-start');
    await expectAxeClean();
  });

  it('shows row drop indicators, emits cancelable lm-drop and supports keyboard drops', async () => {
    document.documentElement.dir = 'rtl';
    const { tree, root, file } = createEditableTree();
    tree.dropTargets = true;
    await settle(tree);
    const row = file.shadowRoot?.querySelector<HTMLElement>('[part~="row"]');
    if (!row) throw new Error('Missing tree row');
    const rect = row.getBoundingClientRect();
    const drops: Array<{ position: string; source: string; value: string }> = [];
    tree.addEventListener('lm-drop', (event) => {
      const detail = (event as CustomEvent).detail as {
        position: string;
        source: string;
        value: string;
      };
      drops.push({ position: detail.position, source: detail.source, value: detail.value });
    });
    const transfer = fakeTransfer();

    file.dispatchEvent(dragEvent('dragover', rect.top + rect.height * 0.1, transfer));
    expect(file.getAttribute('data-drop-position')).toBe('before');
    file.dispatchEvent(dragEvent('dragover', rect.top + rect.height * 0.5, transfer));
    expect(file.getAttribute('data-drop-position')).toBe('inside');
    file.dispatchEvent(dragEvent('dragover', rect.top + rect.height * 0.9, transfer));
    expect(file.getAttribute('data-drop-position')).toBe('after');
    await expectAxeClean();

    const drop = dragEvent('drop', rect.top + rect.height * 0.5, transfer);
    file.dispatchEvent(drop);
    await settle(tree);
    expect(drop.defaultPrevented).toBe(true);
    expect(file.hasAttribute('data-drop-target')).toBe(false);
    expect(drops).toEqual([{ position: 'inside', source: 'pointer', value: 'readme' }]);
    expect(root.expanded).toBe(true);

    root.focus();
    root.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        altKey: true,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    await settle(tree);
    expect(drops[1]).toEqual({ position: 'inside', source: 'keyboard', value: 'src' });
    expect(document.activeElement).toBe(root);
    expect(root.expanded).toBe(true);
    const styles = `${treeStyles.cssText}\n${treeItemStyles.cssText}`;
    expect(styles).toContain('data-drop-position');
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('Highlight');
    await expectAxeClean();
  });

  it('announces keyboard drops in Spanish', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    const { tree, root } = createEditableTree();
    tree.dropTargets = true;
    await settle(tree);
    root.focus();
    root.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        altKey: true,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    await tree.updateComplete;
    expect(tree.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Soltar después de: src',
    );
    await configureLumbreLocalization({ locale: 'en' });
  });

  it('reconciles nodes without losing scroll, selection, focus or expansion', async () => {
    const main = document.createElement('main');
    const tree = document.createElement('lm-tree') as LmTree;
    tree.label = 'Files';
    tree.style.maxBlockSize = '96px';
    tree.style.overflow = 'auto';
    tree.innerHTML = Array.from(
      { length: 8 },
      (_, index) =>
        `<lm-tree-item value="i${index}" label="Item ${index}"></lm-tree-item>`,
    ).join('');
    main.append(tree);
    document.body.append(main);
    await settle(tree);
    const items = [...tree.querySelectorAll<LmTreeItem>('lm-tree-item')];
    tree.select('i1');
    await settle(tree);
    items[1]?.focus();
    tree.scrollTop = 50;
    expect(tree.scrollTop).toBeGreaterThan(0);

    const result = tree.reconcile([
      ...items
        .slice()
        .reverse()
        .map((item) => ({ key: item.value })),
      { key: 'i8', update: (item) => (item.label = 'Item 8') },
    ]);
    await settle(tree);

    expect(result.elements[0]).toBe(items[7]);
    expect(tree.querySelector('lm-tree-item[value="i1"]')).toBe(items[1]);
    expect(items[1]?.selected).toBe(true);
    expect(tree.value).toBe('i1');
    expect(document.activeElement).toBe(items[1]);
    expect(tree.scrollTop).toBe(50);
    expect(
      tree.querySelector<LmTreeItem>('lm-tree-item[value="i8"]')?.label,
    ).toBe('Item 8');

    const parent = tree.querySelector<LmTreeItem>('lm-tree-item[value="i8"]') as LmTreeItem;
    parent.expanded = true;
    parent.hasChildren = true;
    await settle(tree);
    tree.reconcile(
      [{ key: 'nested', update: (item) => (item.label = 'Nested') }],
      parent,
    );
    await settle(tree);
    expect(parent.expanded).toBe(true);
    expect(parent.querySelector('lm-tree-item[value="nested"]')).not.toBeNull();
    await expectAxeClean();
  });

  it('virtualizes a large tree across viewports, RTL, forced colors and axe', async () => {
    const tree = createVirtualBrowserTree();
    await settleVirtualTreeBrowser(tree);
    expect(tree.clientHeight).toBeGreaterThan(0);
    const initial = [...tree.querySelectorAll<LmTreeItem>('lm-tree-item')];
    expect(initial.length).toBeGreaterThan(0);
    expect(initial.length).toBeLessThan(20);
    expect(initial.length).toBeLessThan(306 / 10);
    const root = initial[0] as LmTreeItem;
    expect(root.value).toBe('src');
    expect(root.hasAttribute('data-lm-virtual-children')).toBe(true);
    expect(semantic(root).getAttribute('aria-setsize')).toBe('306');
    expect(semantic(root).getAttribute('aria-posinset')).toBe('1');
    expect(semantic(initial[1] as LmTreeItem).getAttribute('aria-level')).toBe('2');
    expect(initial[1]?.style.getPropertyValue('--lm-tree-depth')).toBe('1');
    expect(tree.querySelector('lm-tree-item[value="f250"]')).toBeNull();

    for (const viewportMode of ['desktop', 'tablet', 'mobile'] as const) {
      setViewport(viewportMode);
      await settleVirtualTreeBrowser(tree);
      await expectAxeClean();
    }

    document.documentElement.dir = 'rtl';
    await settleVirtualTreeBrowser(tree);
    expect(tree.matches(':dir(rtl)')).toBe(true);
    expect(root.matches(':dir(rtl)')).toBe(true);
    const styles = `${treeStyles.cssText}\n${treeItemStyles.cssText}`;
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('--lm-tree-depth');
    expect(styles).toContain('Highlight');
    await expectAxeClean();

    root.focus();
    await userEvent.keyboard('{ArrowLeft}');
    await settleVirtualTreeBrowser(tree);
    expect(root.expanded).toBe(false);
    expect(semantic(root).getAttribute('aria-setsize')).toBe('301');
    expect(tree.querySelector('lm-tree-item[value="src-0"]')).toBeNull();
    await userEvent.keyboard('{ArrowRight}');
    await settleVirtualTreeBrowser(tree);
    expect(root.expanded).toBe(true);
    expect(semantic(root).getAttribute('aria-setsize')).toBe('306');
    expect(tree.querySelector('lm-tree-item[value="src-0"]')).not.toBeNull();

    tree.scrollTop = 200 * 32;
    tree.dispatchEvent(new Event('scroll'));
    await settleVirtualTreeBrowser(tree);
    const scrolled = [...tree.querySelectorAll<LmTreeItem>('lm-tree-item')];
    expect(scrolled[0]?.value).not.toBe(root.value);
    expect(tree.querySelector('lm-tree-item[value="src"]')).toBeNull();

    const active = scrolled[0] as LmTreeItem;
    active.focus();
    await userEvent.keyboard('{End}');
    await settleVirtualTreeBrowser(tree);
    const last = tree.querySelector<LmTreeItem>('lm-tree-item[value="f299"]');
    expect(last).not.toBeNull();
    expect(document.activeElement).toBe(last);
    expect(tree.scrollTop).toBeGreaterThan(200 * 32);

    last?.focus();
    await userEvent.keyboard('{ArrowLeft}');
    await settleVirtualTreeBrowser(tree);
    expect(last?.expanded).toBe(false);

    const action = tree.querySelector<HTMLButtonElement>('button[slot="actions"]');
    expect(action).not.toBeNull();
    const selectedBeforeAction = tree.value;
    action?.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(tree.value).toBe(selectedBeforeAction);
    action?.click();
    expect(tree.value).toBe(selectedBeforeAction);

    const visible = tree.querySelector<LmTreeItem>('lm-tree-item[value="f299"]') as LmTreeItem;
    expect(tree.startEdit(visible.value)).toBe(true);
    await settleVirtualTreeBrowser(tree);
    const input = visible.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    expect(input).not.toBeNull();
    await expectAxeClean();
    input?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    );
    await settleVirtualTreeBrowser(tree);

    const row = visible.shadowRoot?.querySelector<HTMLElement>('[part~="row"]');
    if (!row) throw new Error('Missing tree row');
    const rect = row.getBoundingClientRect();
    const transfer = fakeTransfer();
    visible.dispatchEvent(dragEvent('dragover', rect.top + rect.height * 0.9, transfer));
    expect(visible.getAttribute('data-drop-position')).toBe('after');
    let dropped = '';
    tree.addEventListener('lm-drop', (event) => {
      dropped = (event as CustomEvent<{ value: string }>).detail.value;
    });
    const drop = dragEvent('drop', rect.top + rect.height * 0.9, transfer);
    visible.dispatchEvent(drop);
    expect(drop.defaultPrevented).toBe(true);
    expect(dropped).toBe(visible.value);
    expect(tree.children.length).toBeLessThan(20);
  });
});
