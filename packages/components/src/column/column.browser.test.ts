import { afterEach, describe, expect, it } from 'vitest';
import axe from 'axe-core';
import { resetViewport, setViewport } from '@test-utils/viewport';
import '@lumbre-ui/tokens/tokens.css';
import './column.js';
import '../row/row.js';
import type { LmColumn } from './column.js';
import { columnStyles } from './column.styles.js';

function createColumn(children = 3): LmColumn {
  const main = document.createElement('main');
  main.style.inlineSize = '640px';
  const column = document.createElement('lm-column') as LmColumn;
  for (let index = 0; index < children; index += 1) {
    const item = document.createElement('div');
    item.textContent = `Item ${index + 1}`;
    column.append(item);
  }
  main.append(column);
  document.body.append(main);
  return column;
}

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('dir');
  resetViewport();
});

describe('lm-column in the browser', () => {
  it('lays out children in a column with the default gap', async () => {
    const column = createColumn();
    await column.updateComplete;

    const styles = getComputedStyle(column);
    expect(styles.display).toBe('flex');
    expect(styles.flexDirection).toBe('column');
    expect(styles.rowGap).toBe('16px');
    expect(styles.alignItems).toBe('stretch');
    expect(styles.containerType).toBe('inline-size');
  });

  it('applies gap, align and justify from attributes', async () => {
    const column = createColumn();
    column.gap = 'xl';
    column.align = 'center';
    column.justify = 'between';
    await column.updateComplete;

    const styles = getComputedStyle(column);
    expect(styles.rowGap).toBe('32px');
    expect(styles.alignItems).toBe('center');
    expect(styles.justifyContent).toBe('space-between');
  });

  it('does not leak its gap into a nested layout', async () => {
    const column = createColumn(1);
    column.gap = 'none';
    const row = document.createElement('lm-row');
    row.append(document.createElement('span'), document.createElement('span'));
    column.append(row);
    await column.updateComplete;

    await row.updateComplete;
    expect(getComputedStyle(row).columnGap).toBe('16px');
  });

  it('opts out of size containment when used as a flex item', async () => {
    const main = document.createElement('main');
    main.style.display = 'flex';
    main.style.inlineSize = '640px';
    const column = document.createElement('lm-column') as LmColumn;
    column.append(document.createTextNode('Intrinsic content'));
    main.append(column);
    document.body.append(main);
    await column.updateComplete;

    expect(column.getBoundingClientRect().width).toBeLessThan(2);

    column.container = 'none';
    await column.updateComplete;

    expect(getComputedStyle(column).containerType).toBe('normal');
    expect(column.getBoundingClientRect().width).toBeGreaterThan(10);
  });

  it('has no axe violations', async () => {
    const column = createColumn();
    await column.updateComplete;

    const results = await axe.run(document.body);
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });

  it('supports RTL and mobile widths without adding semantics or motion', async () => {
    document.documentElement.dir = 'rtl';
    setViewport('mobile');
    const column = createColumn();
    const main = column.parentElement;
    if (main) main.style.inlineSize = '100%';
    await column.updateComplete;

    expect(column.matches(':dir(rtl)')).toBe(true);
    expect(column.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth + 1);
    expect(column.getAttribute('role')).toBeNull();
    expect(column.tabIndex).toBe(-1);
    expect(column.shadowRoot?.querySelector('[part="base"]')).toBeNull();

    const styles = columnStyles.cssText;
    expect(styles).toContain('container-type: inline-size');
    expect(styles).toContain('min-inline-size: 0');
    expect(styles).not.toContain('animation:');
    expect(styles).not.toContain('transition: all');
    expect(styles).toContain('prefers-reduced-motion: reduce');
    expect(styles).toContain('forced-colors: active');
  });
});
