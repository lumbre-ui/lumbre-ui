import { afterEach, describe, expect, it } from 'vitest';
import './progress.js';
import type { LmProgress } from './progress.js';

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-progress', () => {
  it('clamps the value and exposes progressbar attributes', async () => {
    const progress = document.createElement('lm-progress') as LmProgress;
    progress.value = 150;
    progress.label = 'Upload';
    document.body.append(progress);
    await progress.updateComplete;

    expect(progress.percent).toBe(100);
    const bar = progress.shadowRoot?.querySelector('[part~="base"]');
    expect(bar?.getAttribute('role')).toBe('progressbar');
    expect(bar?.getAttribute('aria-valuenow')).toBe('100');
    expect(bar?.getAttribute('aria-valuemax')).toBe('100');
  });

  it('shows the percentage when requested', async () => {
    const progress = document.createElement('lm-progress') as LmProgress;
    progress.value = 25;
    progress.showValue = true;
    document.body.append(progress);
    await progress.updateComplete;

    expect(progress.shadowRoot?.querySelector('[part~="value"]')?.textContent).toBe('25%');
  });

  it('supports circular and indeterminate modes', async () => {
    const progress = document.createElement('lm-progress') as LmProgress;
    progress.type = 'circular';
    progress.indeterminate = true;
    document.body.append(progress);
    await progress.updateComplete;

    const svg = progress.shadowRoot?.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.hasAttribute('aria-valuenow')).toBe(false);
    expect(progress.hasAttribute('indeterminate')).toBe(true);
  });

  it('clamps non-positive max and negative values', async () => {
    const progress = document.createElement('lm-progress') as LmProgress;
    progress.max = 0;
    progress.value = 10;
    document.body.append(progress);
    await progress.updateComplete;
    expect(progress.percent).toBe(0);

    progress.max = 100;
    progress.value = -10;
    await progress.updateComplete;
    expect(
      progress.shadowRoot?.querySelector('[part~="base"]')?.getAttribute('aria-valuenow'),
    ).toBe('0');
  });

  it('omits the value label when indeterminate and renders determinate circular progress', async () => {
    const progress = document.createElement('lm-progress') as LmProgress;
    progress.showValue = true;
    progress.indeterminate = true;
    document.body.append(progress);
    await progress.updateComplete;
    expect(progress.shadowRoot?.querySelector('[part~="value"]')).toBeNull();

    progress.type = 'circular';
    progress.indeterminate = false;
    progress.value = 40;
    await progress.updateComplete;
    const svg = progress.shadowRoot?.querySelector('svg');
    expect(svg?.getAttribute('aria-valuenow')).toBe('40');
    expect(progress.shadowRoot?.querySelector('[part~="bar"]')?.getAttribute('style')).toContain(
      'stroke-dasharray:40 100',
    );
  });
});
