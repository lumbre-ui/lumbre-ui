import { afterEach, describe, expect, it } from 'vitest';
import './skeleton.js';
import type { LmSkeleton } from './skeleton.js';

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-skeleton', () => {
  it('renders the requested number of text lines', async () => {
    const element = document.createElement('lm-skeleton') as LmSkeleton;
    element.lines = 3;
    document.body.append(element);
    await element.updateComplete;

    expect(element.shadowRoot?.querySelectorAll('.skeleton')).toHaveLength(3);
    expect(element.shadowRoot?.querySelector('.lines')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('renders a single shape for rect and circle variants', async () => {
    const element = document.createElement('lm-skeleton') as LmSkeleton;
    element.variant = 'circle';
    element.width = '3rem';
    document.body.append(element);
    await element.updateComplete;

    expect(element.shadowRoot?.querySelectorAll('.skeleton')).toHaveLength(1);
    expect(
      element.shadowRoot?.querySelector<HTMLElement>('.lines')?.getAttribute('style'),
    ).toContain('--lm-skeleton-width:3rem');
  });

  it('generalizes count, direction and custom shape tokens', async () => {
    const element = document.createElement('lm-skeleton') as LmSkeleton;
    element.variant = 'rect';
    element.count = 3;
    element.direction = 'row';
    element.radius = '1rem';
    element.aspectRatio = '16 / 9';
    element.lastWidth = '25%';
    document.body.append(element);
    await element.updateComplete;

    expect(element.shadowRoot?.querySelectorAll('.skeleton')).toHaveLength(3);
    const lines = element.shadowRoot?.querySelector<HTMLElement>('.lines');
    expect(lines?.getAttribute('style')).toContain('--lm-skeleton-radius:1rem');
    expect(lines?.getAttribute('style')).toContain('--lm-skeleton-aspect:16 / 9');
    expect(
      element.shadowRoot?.querySelectorAll<HTMLElement>('.skeleton')[2]?.getAttribute('style'),
    ).toContain('--lm-skeleton-width:25%');
  });

  it('keeps the skeleton decorative unless a label is provided', async () => {
    const element = document.createElement('lm-skeleton') as LmSkeleton;
    element.label = 'Loading profile';
    element.animation = 'pulse';
    document.body.append(element);
    await element.updateComplete;

    const container = element.shadowRoot?.querySelector<HTMLElement>('.lines');
    expect(container?.getAttribute('role')).toBe('status');
    expect(container?.getAttribute('aria-label')).toBe('Loading profile');
    expect(container?.hasAttribute('aria-hidden')).toBe(false);
    expect(element.shadowRoot?.querySelector('.skeleton')?.getAttribute('data-animation')).toBe(
      'pulse',
    );
  });

  it('renders shimmer when animated overrides none and labels the status', async () => {
    const element = document.createElement('lm-skeleton') as LmSkeleton;
    element.variant = 'text';
    element.lines = 2;
    element.animated = true;
    element.animation = 'none';
    element.label = 'Loading results';
    document.body.append(element);
    await element.updateComplete;

    const lines = element.shadowRoot?.querySelector('.lines');
    expect(lines?.getAttribute('role')).toBe('status');
    expect(lines?.getAttribute('aria-label')).toBe('Loading results');
    expect(lines?.hasAttribute('aria-hidden')).toBe(false);
    const spans = [...(element.shadowRoot?.querySelectorAll('.skeleton') ?? [])];
    expect(spans.map((span) => span.getAttribute('data-animation'))).toEqual([
      'shimmer',
      'shimmer',
    ]);
    expect(spans[1]?.getAttribute('style')).toContain('--lm-skeleton-width:60%');
  });

  it('uses the full width for multi-line non-text variants and honors height', async () => {
    const element = document.createElement('lm-skeleton') as LmSkeleton;
    element.variant = 'rect';
    element.lines = 2;
    element.height = '1rem';
    document.body.append(element);
    await element.updateComplete;

    const last = [...(element.shadowRoot?.querySelectorAll('.skeleton') ?? [])].at(-1);
    expect(last?.getAttribute('style')).toContain('--lm-skeleton-width:100%');
    expect(element.shadowRoot?.querySelector('.lines')?.getAttribute('style')).toContain(
      '--lm-skeleton-height:1rem',
    );
  });
});
