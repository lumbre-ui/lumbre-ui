import { afterEach, describe, expect, it } from 'vitest';
import './badge.js';
import type { LmBadge } from './badge.js';

function createBadge(content = 'New'): LmBadge {
  const badge = document.createElement('lm-badge') as LmBadge;
  badge.textContent = content;
  document.body.append(badge);
  return badge;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-badge', () => {
  it('renders its content with soft neutral defaults', async () => {
    const badge = createBadge('Beta');
    await badge.updateComplete;

    expect(badge.textContent).toBe('Beta');
    expect(badge.tone).toBe('neutral');
    expect(badge.variant).toBe('soft');
    expect(badge.size).toBe('md');
    expect(badge.hasAttribute('pill')).toBe(false);
    expect(badge.shadowRoot?.querySelector('[part="base"]')).not.toBeNull();
  });

  it('reflects tone, variant, size and pill', async () => {
    const badge = createBadge('Failed');
    badge.tone = 'danger';
    badge.variant = 'solid';
    badge.size = 'lg';
    badge.pill = true;
    await badge.updateComplete;

    expect(badge.getAttribute('tone')).toBe('danger');
    expect(badge.getAttribute('variant')).toBe('solid');
    expect(badge.getAttribute('size')).toBe('lg');
    expect(badge.hasAttribute('pill')).toBe(true);
  });

  it('initializes tone, variant, size and pill from attributes', async () => {
    const badge = document.createElement('lm-badge') as LmBadge;
    badge.setAttribute('tone', 'warning');
    badge.setAttribute('variant', 'outline');
    badge.setAttribute('size', 'sm');
    badge.setAttribute('pill', '');
    document.body.append(badge);
    await badge.updateComplete;

    expect(badge.tone).toBe('warning');
    expect(badge.variant).toBe('outline');
    expect(badge.size).toBe('sm');
    expect(badge.pill).toBe(true);
  });

  it('keeps non-interactive semantics with a single base part', async () => {
    const badge = createBadge('Draft');
    await badge.updateComplete;

    expect(badge.shadowRoot?.querySelectorAll('[part~="base"]')).toHaveLength(1);
    expect(badge.hasAttribute('tabindex')).toBe(false);
    expect(badge.getAttribute('role')).toBeNull();
  });

  it('updates its content and removes reflected attributes', async () => {
    const badge = createBadge('One');
    badge.pill = true;
    await badge.updateComplete;
    expect(badge.hasAttribute('pill')).toBe(true);

    badge.textContent = 'Two';
    badge.pill = false;
    await badge.updateComplete;
    expect(badge.textContent).toBe('Two');
    expect(badge.hasAttribute('pill')).toBe(false);
  });
});
