import { afterEach, describe, expect, it } from 'vitest';
import './format-number.js';
import type { LmFormatNumber } from './format-number.js';

function createNumber(): LmFormatNumber {
  const element = document.createElement('lm-format-number') as LmFormatNumber;
  document.body.append(element);
  return element;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-format-number', () => {
  it('formats decimals with the locale grouping and separators', async () => {
    const element = createNumber();
    element.value = 1234.5;
    element.locale = 'en-US';
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('1,234.5');

    element.locale = 'es-ES';
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('1.234,5');
  });

  it('formats currency and percent values', async () => {
    const element = createNumber();
    element.value = 12.5;
    element.type = 'currency';
    element.currency = 'EUR';
    element.locale = 'en-US';
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('€12.50');

    element.type = 'percent';
    element.value = 0.25;
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('25%');
  });

  it('honors fraction limits and grouping', async () => {
    const element = createNumber();
    element.value = 1234.567;
    element.locale = 'en-US';
    element.minimumFractionDigits = 1;
    element.maximumFractionDigits = 1;
    element.noGrouping = true;
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('1234.6');
  });

  it('leaves currency output empty without a currency code', async () => {
    const element = createNumber();
    element.type = 'currency';
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('');
  });

  it('honors minimum integer digits', async () => {
    const element = createNumber();
    element.value = 1234.5;
    element.locale = 'en-US';
    element.minimumIntegerDigits = 5;
    await element.updateComplete;

    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('01,234.5');
  });

  it('falls back to an empty label when formatting options are invalid', async () => {
    const element = createNumber();
    element.value = 1;
    element.maximumFractionDigits = 101;
    await element.updateComplete;

    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('');
  });
});
