import { afterEach, describe, expect, it } from 'vitest';
import './format-date.js';
import type { LmFormatDate } from './format-date.js';

function createDate(): LmFormatDate {
  const element = document.createElement('lm-format-date') as LmFormatDate;
  element.date = '2024-03-05T12:00:00Z';
  element.timeZone = 'UTC';
  element.locale = 'en-US';
  document.body.append(element);
  return element;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-format-date', () => {
  it('formats a date with the locale default parts', async () => {
    const element = createDate();
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('3/5/2024');
  });

  it('formats long month and weekday names', async () => {
    const element = createDate();
    element.month = 'long';
    element.weekday = 'long';
    element.year = 'numeric';
    element.locale = 'es-ES';
    await element.updateComplete;
    const text = element.shadowRoot?.querySelector('[part="base"]')?.textContent;
    expect(text).toContain('marzo');
    expect(text).toContain('martes');
  });

  it('formats a time with 24-hour clock', async () => {
    const element = createDate();
    element.year = '';
    element.month = '';
    element.day = '';
    element.hour = '2-digit';
    element.minute = '2-digit';
    element.hourFormat = '24';
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('12:00');
  });

  it('renders nothing for an invalid date', async () => {
    const element = createDate();
    element.date = 'not-a-date';
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('');
  });

  it('renders an empty base for an invalid date', async () => {
    const element = createDate();
    element.date = 'not-a-date';
    await element.updateComplete;

    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('');
  });

  it('uses a 12-hour clock and falls back for an invalid time zone', async () => {
    const element = createDate();
    element.hour = 'numeric';
    element.hourFormat = '12';
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toContain('12');

    element.timeZone = 'Invalid/Zone';
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('');
  });

  it('formats era, seconds and time zone name without an explicit zone', async () => {
    const element = createDate();
    element.era = 'short';
    element.second = '2-digit';
    element.timeZoneName = 'short';
    element.timeZone = '';
    await element.updateComplete;

    const text = element.shadowRoot?.querySelector('[part="base"]')?.textContent ?? '';
    expect(text).toContain('AD');
    expect(text).toMatch(/\d{2}/);
  });
});
