import { afterEach, describe, expect, it } from 'vitest';
import './format-bytes.js';
import type { LmFormatBytes } from './format-bytes.js';

function createBytes(): LmFormatBytes {
  const element = document.createElement('lm-format-bytes') as LmFormatBytes;
  element.locale = 'en-US';
  document.body.append(element);
  return element;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-format-bytes', () => {
  it('scales bytes with binary units', async () => {
    const element = createBytes();
    element.value = 1536;
    element.display = 'long';
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('1.5 kilobytes');
  });

  it('formats bits and respects the fraction limit', async () => {
    const element = createBytes();
    element.value = 1500;
    element.unit = 'bit';
    element.maximumFractionDigits = 0;
    await element.updateComplete;
    const text = element.shadowRoot?.querySelector('[part="base"]')?.textContent;
    expect(text).toContain('1');
    expect(text?.toLowerCase()).toContain('kb');
  });

  it('formats small values without scaling', async () => {
    const element = createBytes();
    element.value = 512;
    element.display = 'long';
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('512 bytes');
  });

  it('renders an empty base for non-finite values', async () => {
    const element = createBytes();
    element.value = Number.NaN;
    await element.updateComplete;

    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('');
  });

  it('falls back to an empty label when formatting fails', async () => {
    const element = createBytes();
    element.value = 1024;
    element.locale = '!!!';
    await element.updateComplete;

    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('');
  });

  it('caps large values at the largest unit', async () => {
    const element = createBytes();
    element.value = 1024 ** 6;
    element.display = 'long';
    await element.updateComplete;

    expect(
      element.shadowRoot?.querySelector('[part="base"]')?.textContent?.toLowerCase(),
    ).toContain('petabyte');
  });

  it('formats sub-byte values without scaling', async () => {
    const element = createBytes();
    element.value = 0.5;
    element.display = 'long';
    await element.updateComplete;

    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toContain('byte');
  });
});
