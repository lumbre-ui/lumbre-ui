import { afterEach, describe, expect, it } from 'vitest';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import './spinner.js';
import type { LmSpinner } from './spinner.js';

function createSpinner(): LmSpinner {
  const spinner = document.createElement('lm-spinner') as LmSpinner;
  document.body.append(spinner);
  return spinner;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-spinner', () => {
  it('exposes a status with a default label', async () => {
    const spinner = createSpinner();
    await spinner.updateComplete;

    const base = spinner.shadowRoot?.querySelector('.base');
    expect(base?.getAttribute('role')).toBe('status');
    expect(base?.getAttribute('aria-label')).toBe('Loading');
  });

  it('accepts a custom label and size', async () => {
    const spinner = createSpinner();
    spinner.label = 'Saving';
    spinner.size = 'lg';
    await spinner.updateComplete;

    const base = spinner.shadowRoot?.querySelector('.base');
    expect(base?.getAttribute('aria-label')).toBe('Saving');
    expect(spinner.getAttribute('size')).toBe('lg');
  });

  it('renders the localized default label in Spanish', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    const spinner = createSpinner();
    await spinner.updateComplete;
    await spinner.updateComplete;

    expect(spinner.shadowRoot?.querySelector('[part~="base"]')?.getAttribute('aria-label')).toBe(
      'Cargando',
    );
    await configureLumbreLocalization({ locale: 'en' });
  });

  it('supports small and medium sizes', async () => {
    const spinner = createSpinner();
    spinner.size = 'sm';
    await spinner.updateComplete;
    expect(spinner.getAttribute('size')).toBe('sm');

    spinner.size = 'md';
    await spinner.updateComplete;
    expect(spinner.getAttribute('size')).toBe('md');
  });

  it('exposes a single status part', async () => {
    const spinner = createSpinner();
    await spinner.updateComplete;

    const parts = spinner.shadowRoot?.querySelectorAll('[part~="base"]');
    expect(parts).toHaveLength(1);
    expect(parts?.[0]?.getAttribute('role')).toBe('status');
  });
});
