import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './toast.js';
import type { LmToast } from './toast.js';

function createRegion(): LmToast {
  const region = document.createElement('lm-toast') as LmToast;
  document.body.append(region);
  return region;
}

function event(type: string): Event {
  return new Event(type, { bubbles: true });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('lm-toast', () => {
  it('creates an announced toast in the region', async () => {
    const region = createRegion();
    await region.updateComplete;

    const item = region.show({ message: 'Saved', tone: 'success' });
    await item.updateComplete;
    await region.updateComplete;

    expect(region.toasts).toHaveLength(1);
    expect(item.shadowRoot?.querySelector('[part="content"]')?.textContent).toContain('Saved');
    expect(item.getAttribute('tone')).toBe('success');
    expect(item.hasAttribute('open')).toBe(true);
    expect(item.shadowRoot?.querySelector('[part="base"]')?.getAttribute('role')).toBe('status');
    expect(region.shadowRoot?.querySelector('[part="region"]')?.getAttribute('role')).toBe(
      'region',
    );

    const text = region.show('String toast');
    await text.updateComplete;
    expect(text.message).toBe('String toast');
  });

  it('uses alert for danger and warning tones', async () => {
    const region = createRegion();
    const danger = region.show({ message: 'Failed', tone: 'danger' });
    const warning = region.show({ message: 'Careful', tone: 'warning' });
    await danger.updateComplete;
    await warning.updateComplete;

    expect(danger.shadowRoot?.querySelector('[part="base"]')?.getAttribute('role')).toBe('alert');
    expect(warning.shadowRoot?.querySelector('[part="base"]')?.getAttribute('role')).toBe('alert');

    const plain = region.show({ tone: 'warning' });
    const noClose = region.show({ message: 'No close', dismissible: false });
    await Promise.all([plain.updateComplete, noClose.updateComplete, region.updateComplete]);
    expect(plain.message).toBe('');
    expect(noClose.shadowRoot?.querySelector('[part="close"]')).toBeNull();
  });

  it('auto-dismisses and emits the reason', async () => {
    const region = createRegion();
    const onClose = vi.fn();
    region.addEventListener('lm-close', onClose);
    const item = region.show({ message: 'Saved', duration: 1000 });

    vi.advanceTimersByTime(999);
    expect(region.toasts).toHaveLength(1);

    vi.advanceTimersByTime(1);
    expect(region.toasts).toHaveLength(0);
    expect(onClose).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { reason: 'timeout' } }),
    );
    item.dismiss();
    region.dispatchEvent(new CustomEvent('lm-close', { bubbles: true }));
  });

  it('pauses on hover and resumes after leaving', async () => {
    const region = createRegion();
    const item = region.show({ message: 'Saved', duration: 1000 });

    vi.advanceTimersByTime(500);
    item.dispatchEvent(event('pointerenter'));
    vi.advanceTimersByTime(1000);
    expect(region.toasts).toHaveLength(1);

    item.dispatchEvent(event('pointerleave'));
    vi.advanceTimersByTime(499);
    expect(region.toasts).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(region.toasts).toHaveLength(0);

    const expired = region.show({ message: 'Expire', duration: 1000 });
    const internal = expired as unknown as { paused: boolean; remaining: number; resume(): void };
    internal.paused = true;
    internal.remaining = 0;
    internal.resume();
    expect(region.toasts).toHaveLength(0);

    const unpaused = region.show({ message: 'Unpaused', duration: 1000 });
    (unpaused as unknown as { resume(): void }).resume();
    vi.advanceTimersByTime(1000);
    expect(region.toasts).toHaveLength(0);
  });

  it('pauses on focus and resumes after blur', async () => {
    const region = createRegion();
    const item = region.show({ message: 'Saved', duration: 1000 });

    vi.advanceTimersByTime(400);
    item.dispatchEvent(event('focusin'));
    vi.advanceTimersByTime(1000);
    expect(region.toasts).toHaveLength(1);

    item.dispatchEvent(event('pointerleave'));
    item.dispatchEvent(event('pointerenter'));
    item.dispatchEvent(event('focusout'));
    item.dispatchEvent(event('pointerleave'));
    vi.advanceTimersByTime(600);
    expect(region.toasts).toHaveLength(0);

    const focusOnly = region.show({ message: 'Focus', duration: 1000 });
    focusOnly.dispatchEvent(event('focusin'));
    focusOnly.dispatchEvent(event('focusout'));
    vi.advanceTimersByTime(1000);
    expect(region.toasts).toHaveLength(0);
  });

  it('does not restart the timer when only the tone changes', async () => {
    const region = createRegion();
    const item = region.show({ message: 'Saved', duration: 1000 });
    await item.updateComplete;

    vi.advanceTimersByTime(600);
    item.tone = 'danger';
    await item.updateComplete;

    vi.advanceTimersByTime(399);
    expect(region.toasts).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(region.toasts).toHaveLength(0);
  });

  it('renders rich content and keeps the plain message as fallback', async () => {
    const region = createRegion();
    const strong = document.createElement('strong');
    strong.textContent = 'Saved';
    const item = region.show({
      message: 'Fallback',
      content: [strong, ' at 10:42'],
      duration: 0,
    });
    await item.updateComplete;

    expect(item.textContent).toContain('Saved at 10:42');
    const slot = item.shadowRoot?.querySelector<HTMLSlotElement>('slot');
    expect(slot?.assignedNodes()).toHaveLength(2);
  });

  it('ignores empty content and keeps the message fallback', async () => {
    const region = createRegion();
    for (const content of [[], ''] as const) {
      const item = region.show({ message: 'Saved', content, duration: 0 });
      await item.updateComplete;
      expect(item.shadowRoot?.querySelector('[part="content"]')?.textContent).toContain('Saved');
      expect(item.childNodes).toHaveLength(0);
      item.dismiss();
    }
  });

  it('keeps a toast with duration 0 until dismissal', async () => {
    const region = createRegion();
    const item = region.show({ message: 'Persistent', duration: 0 });
    await item.updateComplete;

    vi.advanceTimersByTime(10000);
    expect(region.toasts).toHaveLength(1);

    const internal = item as unknown as {
      paused: boolean;
      pause(): void;
      startFreshTimer(): void;
    };
    internal.paused = true;
    internal.startFreshTimer();
    internal.pause();
    internal.paused = false;

    item.shadowRoot?.querySelector<HTMLButtonElement>('[part="close"]')?.click();
    expect(region.toasts).toHaveLength(0);
  });

  it('enforces max and closes the oldest with reason queue', async () => {
    const region = createRegion();
    region.max = 2;
    await region.updateComplete;
    const onClose = vi.fn();
    region.addEventListener('lm-close', onClose);

    region.show({ message: 'One' });
    region.show({ message: 'Two' });
    region.show({ message: 'Three' });
    await Promise.all(region.toasts.map((toast) => toast.updateComplete));

    expect(region.toasts).toHaveLength(2);
    expect(region.toasts[0]?.shadowRoot?.querySelector('[part="content"]')?.textContent).toContain(
      'Two',
    );
    expect(onClose).toHaveBeenCalledWith(expect.objectContaining({ detail: { reason: 'queue' } }));
  });

  it('runs an action and closes the toast', async () => {
    const region = createRegion();
    const onSelect = vi.fn();
    const item = region.show({
      message: 'Archived',
      action: { label: 'Undo', onSelect },
    });
    await item.updateComplete;

    item.shadowRoot?.querySelector<HTMLButtonElement>('[part="action"]')?.click();
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(region.toasts).toHaveLength(0);
  });

  it('dismisses all toasts', () => {
    const region = createRegion();
    region.show({ message: 'One' });
    region.show({ message: 'Two' });
    expect(region.toasts).toHaveLength(2);

    region.dismissAll();
    expect(region.toasts).toHaveLength(0);
  });
});
