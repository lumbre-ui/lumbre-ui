import { afterEach, describe, expect, it } from 'vitest';
import './page-grid.js';
import type { LmPageGrid } from './page-grid.js';

function createGrid(): LmPageGrid {
  const grid = document.createElement('lm-page-grid') as LmPageGrid;
  document.body.append(grid);
  return grid;
}

afterEach(() => {
  document.body.replaceChildren();
  delete document.documentElement.dataset.viewport;
  delete document.documentElement.dataset.viewportMode;
});

describe('lm-page-grid', () => {
  it('exposes defaults and renders a slot', async () => {
    const grid = createGrid();
    await grid.updateComplete;

    expect(grid.gap).toBeUndefined();
    expect(grid.container).toBe('inline-size');
    expect(grid.shadowRoot?.querySelector('slot')).not.toBeNull();
  });

  it('reflects the inherited viewport mode', async () => {
    document.documentElement.dataset.viewport = 'mobile';
    const grid = createGrid();
    await grid.updateComplete;

    expect(grid.dataset.viewport).toBe('mobile');
  });

  it('reflects spacing and container attributes', async () => {
    const grid = createGrid();
    grid.gap = 'sm';
    grid.container = 'none';
    await grid.updateComplete;

    expect(grid.getAttribute('gap')).toBe('sm');
    expect(grid.getAttribute('container')).toBe('none');
  });

  it('reflects the tablet viewport mode', async () => {
    document.documentElement.dataset.viewport = 'tablet';
    const grid = createGrid();
    await grid.updateComplete;

    expect(grid.dataset.viewport).toBe('tablet');
  });

  it('reflects the desktop viewport mode', async () => {
    document.documentElement.dataset.viewport = 'desktop';
    const grid = createGrid();
    await grid.updateComplete;

    expect(grid.dataset.viewport).toBe('desktop');
    expect(grid.shadowRoot?.querySelector('slot')).not.toBeNull();
  });

  it('removes reflected gap and container attributes when cleared', async () => {
    const grid = createGrid();
    grid.gap = 'lg';
    grid.container = 'none';
    await grid.updateComplete;
    expect(grid.getAttribute('gap')).toBe('lg');

    grid.gap = undefined;
    grid.container = 'inline-size';
    await grid.updateComplete;
    expect(grid.hasAttribute('gap')).toBe(false);
    expect(grid.getAttribute('container')).toBe('inline-size');
  });
});
