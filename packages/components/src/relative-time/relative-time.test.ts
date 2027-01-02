import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './relative-time.js';
import type { LmRelativeTime } from './relative-time.js';

function createRelativeTime(date: string): LmRelativeTime {
  const element = document.createElement('lm-relative-time') as LmRelativeTime;
  element.date = date;
  element.locale = 'en-US';
  element.numeric = 'always';
  document.body.append(element);
  return element;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2024-01-10T12:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('lm-relative-time', () => {
  it('formats past and future values', async () => {
    const element = createRelativeTime('2024-01-07T12:00:00Z');
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('3 days ago');

    element.date = '2024-01-10T14:00:00Z';
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('in 2 hours');
  });

  it('uses the locale and numeric style', async () => {
    const element = createRelativeTime('2024-01-09T12:00:00Z');
    element.locale = 'es-ES';
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('hace 1 día');

    element.numeric = 'auto';
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('ayer');
  });

  it('renders nothing for an invalid date', async () => {
    const element = createRelativeTime('invalid');
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('');
  });

  it('refreshes while connected when sync is enabled', async () => {
    const element = createRelativeTime('2024-01-10T11:59:30Z');
    element.sync = true;
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('30 seconds ago');

    vi.advanceTimersByTime(60_000);
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('1 minute ago');
  });

  it('formats month and week thresholds', async () => {
    const month = createRelativeTime('2023-11-10T12:00:00Z');
    await month.updateComplete;
    expect(month.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('2 months ago');

    const week = createRelativeTime('2024-01-01T12:00:00Z');
    await week.updateComplete;
    expect(week.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('1 week ago');
  });

  it('starts the sync timer on connection and falls back for an invalid locale', async () => {
    const element = createRelativeTime('2024-01-10T11:59:30Z');
    element.sync = true;
    document.body.append(element);
    await element.updateComplete;

    element.remove();
    element.locale = '!!!';
    document.body.append(element);
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"]')?.textContent).toBe('');
  });

  it('stops the sync timer when window is unavailable', async () => {
    const element = createRelativeTime('2024-01-10T11:59:30Z');
    element.sync = true;
    await element.updateComplete;
    const internal = element as unknown as { timer?: number; stopTimer(): void };
    expect(internal.timer).toBeDefined();

    const win = globalThis.window;
    Object.defineProperty(globalThis, 'window', { configurable: true, value: undefined });
    try {
      internal.stopTimer();
    } finally {
      Object.defineProperty(globalThis, 'window', { configurable: true, value: win });
    }
    expect(internal.timer).toBeUndefined();
    element.remove();
  });
});
