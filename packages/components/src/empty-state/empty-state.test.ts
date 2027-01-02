import { afterEach, describe, expect, it } from 'vitest';
import './empty-state.js';
import type { LmEmptyState } from './empty-state.js';

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-empty-state', () => {
  it('renders heading, description and slotted actions', async () => {
    const element = document.createElement('lm-empty-state') as LmEmptyState;
    element.heading = 'No results';
    element.description = 'Try another search.';
    element.innerHTML = '<button slot="actions">Clear</button>';
    document.body.append(element);
    await element.updateComplete;

    expect(element.shadowRoot?.querySelector('[part~="heading"]')?.textContent).toContain(
      'No results',
    );
    expect(element.shadowRoot?.querySelector('[part~="description"]')?.textContent).toContain(
      'Try another search.',
    );
    expect(element.querySelector('[slot="actions"]')).not.toBeNull();
  });

  it('supports compact mode', async () => {
    const element = document.createElement('lm-empty-state') as LmEmptyState;
    element.compact = true;
    document.body.append(element);
    await element.updateComplete;
    expect(element.hasAttribute('compact')).toBe(true);
  });

  it('renders empty headings and every documented part', async () => {
    const element = document.createElement('lm-empty-state') as LmEmptyState;
    document.body.append(element);
    await element.updateComplete;

    for (const part of ['base', 'icon', 'heading', 'description', 'actions']) {
      expect(element.shadowRoot?.querySelector(`[part~="${part}"]`)).not.toBeNull();
    }
    expect(element.heading).toBe('');
    expect(element.description).toBe('');
  });

  it('lets slotted content replace the heading and description', async () => {
    const element = document.createElement('lm-empty-state') as LmEmptyState;
    element.heading = 'Fallback';
    element.innerHTML = `
      <span slot="icon">★</span>
      <h2 slot="heading">Custom heading</h2>
      <p slot="description">Custom description</p>
    `;
    document.body.append(element);
    await element.updateComplete;

    expect(element.querySelector('[slot="heading"]')?.textContent).toBe('Custom heading');
    expect(element.querySelector('[slot="description"]')?.textContent).toBe('Custom description');
    expect(element.querySelector('[slot="icon"]')?.textContent).toBe('★');
  });

  it('toggles the compact reflection', async () => {
    const element = document.createElement('lm-empty-state') as LmEmptyState;
    document.body.append(element);
    element.compact = true;
    await element.updateComplete;
    expect(element.hasAttribute('compact')).toBe(true);

    element.compact = false;
    await element.updateComplete;
    expect(element.hasAttribute('compact')).toBe(false);
  });
});
