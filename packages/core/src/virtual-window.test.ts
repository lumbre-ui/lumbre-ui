import { afterEach, describe, expect, it, vi } from 'vitest';
import { VirtualWindowWatcher } from './virtual-window.js';

function createScroll(): HTMLElement {
  const scroll = document.createElement('div');
  Object.defineProperty(scroll, 'clientHeight', { value: 200, configurable: true });
  document.body.append(scroll);
  return scroll;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('VirtualWindowWatcher', () => {
  it('reports a bounded fixed-size window and track height', () => {
    const scroll = createScroll();
    const controller = new VirtualWindowWatcher({
      count: () => 1000,
      rowHeight: () => 20,
      windowSize: 40,
      scrollElement: () => scroll,
    });

    expect(controller.startIndex).toBe(0);
    expect(controller.endIndex).toBe(40);
    expect(controller.trackSize).toBe(20000);
    expect(controller.maxStart).toBe(960);

    controller.alignTo(500);
    expect(controller.startIndex).toBe(480);
    expect(controller.endIndex).toBe(520);

    controller.alignTo(0);
    expect(controller.startIndex).toBe(0);
    controller.destroy();
  });

  it('moves the window on scroll and notifies once per change', () => {
    const scroll = createScroll();
    const onChange = vi.fn();
    const controller = new VirtualWindowWatcher({
      count: () => 1000,
      rowHeight: () => 20,
      windowSize: 40,
      scrollElement: () => scroll,
      onChange,
    });

    scroll.scrollTop = 400;
    scroll.dispatchEvent(new Event('scroll'));
    expect(controller.startIndex).toBe(16);
    expect(onChange).toHaveBeenCalledTimes(1);

    scroll.dispatchEvent(new Event('scroll'));
    expect(onChange).toHaveBeenCalledTimes(1);

    scroll.scrollTop = 2000;
    scroll.dispatchEvent(new Event('scroll'));
    expect(controller.startIndex).toBe(96);
    expect(onChange).toHaveBeenCalledTimes(2);
    controller.destroy();
  });

  it('scrolls an index into view and stops listening after destroy', () => {
    const scroll = createScroll();
    const onChange = vi.fn();
    const controller = new VirtualWindowWatcher({
      count: () => 1000,
      rowHeight: () => 20,
      windowSize: 40,
      scrollElement: () => scroll,
      onChange,
    });

    controller.scrollToIndex(100);
    expect(scroll.scrollTop).toBe(100 * 20 - 100 + 10);

    controller.destroy();
    scroll.scrollTop = 400;
    scroll.dispatchEvent(new Event('scroll'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('supports a dynamic window size and configurable overscan', () => {
    const scroll = createScroll();
    let size = 10;
    const onChange = vi.fn();
    const controller = new VirtualWindowWatcher({
      count: () => 1000,
      rowHeight: () => 20,
      windowSize: () => size,
      overscan: () => 2,
      scrollElement: () => scroll,
      onChange,
    });

    expect(controller.size).toBe(10);
    expect(controller.overscanRows).toBe(2);
    expect(controller.endIndex).toBe(10);

    scroll.scrollTop = 50 * 20;
    scroll.dispatchEvent(new Event('scroll'));
    expect(controller.startIndex).toBe(48);
    expect(controller.endIndex).toBe(58);

    size = 15;
    expect(controller.endIndex).toBe(63);
    controller.destroy();
  });
});
