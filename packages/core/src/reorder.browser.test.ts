import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReorderGesture } from './reorder.js';

function createList() {
  const main = document.createElement('main');
  const host = document.createElement('div');
  host.style.display = 'flex';
  host.style.flexDirection = 'column';
  host.style.inlineSize = '12rem';
  main.append(host);
  document.body.append(main);

  const items = ['one', 'two', 'three'].map((name) => {
    const item = document.createElement('div');
    item.dataset.name = name;
    item.style.blockSize = '2rem';
    item.textContent = name;
    const handle = document.createElement('span');
    handle.dataset.handle = '';
    handle.textContent = '⠿';
    item.append(handle);
    host.append(item);
    return item;
  });

  return { host, items };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('ReorderGesture in the browser', () => {
  it('reorders a vertical list from its handle', async () => {
    const { host, items } = createList();
    const onReorder = vi.fn();
    const controller = new ReorderGesture(host, {
      items: () => [...host.querySelectorAll<HTMLElement>('[data-name]')],
      handle: (item) => item.querySelector('[data-handle]'),
      axis: 'y',
      animateDragged: true,
      onReorder,
    });

    const from = items[0]!.getBoundingClientRect();
    const to = items[2]!.getBoundingClientRect();
    const handle = items[0]!.querySelector<HTMLElement>('[data-handle]')!;

    handle.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        composed: true,
        button: 0,
        clientX: from.left + 4,
        clientY: from.top + from.height / 2,
      }),
    );
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: to.left + 4,
        clientY: to.bottom - 2,
      }),
    );
    expect(items[0]!.getAnimations().length).toBeGreaterThan(0);
    document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));

    expect(
      [...host.querySelectorAll<HTMLElement>('[data-name]')].map((item) => item.dataset.name),
    ).toEqual(['two', 'three', 'one']);
    expect(onReorder).toHaveBeenCalledWith(expect.objectContaining({ from: 0, to: 2 }));

    controller.destroy();
  });

  it('auto-scrolls the container while dragging near an edge', async () => {
    const main = document.createElement('main');
    const host = document.createElement('div');
    host.style.cssText = 'display:flex;inline-size:12rem;overflow-x:auto;overflow-y:hidden';
    const items = Array.from({ length: 10 }, (_, index) => {
      const item = document.createElement('div');
      item.dataset.name = `item-${index}`;
      item.style.cssText = 'flex:none;inline-size:6rem;block-size:2rem';
      item.textContent = `Item ${index}`;
      host.append(item);
      return item;
    });
    main.append(host);
    document.body.append(main);
    host.scrollLeft = host.scrollWidth;

    const controller = new ReorderGesture(host, {
      items: () => [...host.querySelectorAll<HTMLElement>('[data-name]')],
      axis: 'x',
      scrollContainer: () => host,
    });

    const start = items[9]!.getBoundingClientRect();
    items[9]!.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        clientX: start.left + start.width / 2,
        clientY: start.top + start.height / 2,
      }),
    );
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: host.getBoundingClientRect().left + 2,
        clientY: host.getBoundingClientRect().top + 10,
      }),
    );

    const before = host.scrollLeft;
    await new Promise((resolve) => setTimeout(resolve, 120));
    document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));

    expect(host.scrollLeft).toBeLessThan(before - 20);
    controller.destroy();
  });
  it('keeps the gesture alive and resolves the target after manual scrolling', async () => {
    const main = document.createElement('main');
    const host = document.createElement('div');
    host.style.cssText = 'display:flex;inline-size:12rem;overflow-x:auto;overflow-y:hidden';
    const items = ['a', 'b', 'c', 'd'].map((name) => {
      const item = document.createElement('div');
      item.dataset.name = name;
      item.style.cssText = 'flex:none;inline-size:6rem;block-size:2rem';
      item.textContent = name;
      host.append(item);
      return item;
    });
    main.append(host);
    document.body.append(main);

    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();
    const onReorder = vi.fn();
    const controller = new ReorderGesture(host, {
      items: () => [...host.querySelectorAll<HTMLElement>('[data-name]')],
      axis: 'x',
      scrollContainer: () => host,
      onDragStart,
      onDragEnd,
      onReorder,
    });
    const first = items[0]!.getBoundingClientRect();
    const second = items[1]!.getBoundingClientRect();
    items[0]!.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        composed: true,
        button: 0,
        clientX: first.left + 10,
        clientY: first.top + 10,
      }),
    );
    const targetX = second.right - 5;
    const targetY = second.top + 10;
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: targetX,
        clientY: targetY,
      }),
    );
    expect([...host.children].map((item) => item.textContent)).toEqual(['b', 'a', 'c', 'd']);
    expect(onDragStart).toHaveBeenCalledTimes(1);
    expect(
      items.filter((item) => item !== items[0]).some((item) => item.getAnimations().length > 0),
    ).toBe(true);

    host.scrollLeft = 80;
    host.dispatchEvent(new Event('scroll'));
    expect(controller.dragging).toBe(true);
    expect(onDragEnd).not.toHaveBeenCalled();
    expect([...host.children].map((item) => item.textContent)).toEqual(['b', 'c', 'a', 'd']);
    expect(
      items.filter((item) => item !== items[0]).some((item) => item.getAnimations().length > 0),
    ).toBe(true);

    document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    expect(onReorder).toHaveBeenLastCalledWith(expect.objectContaining({ from: 0, to: 2 }));
    controller.destroy();
  });
  it('restores the initial order and skips onReorder when pointercancel ends a drag', () => {
    const host = document.createElement('div');
    host.style.cssText = 'display:flex;inline-size:12rem;overflow:hidden';
    const items = ['a', 'b', 'c'].map((name) => {
      const item = document.createElement('div');
      item.dataset.name = name;
      item.style.cssText = 'flex:none;inline-size:6rem;block-size:2rem';
      item.textContent = name;
      host.append(item);
      return item;
    });
    document.body.append(host);
    const onReorder = vi.fn();
    const onDragEnd = vi.fn();
    const controller = new ReorderGesture(host, {
      items: () => [...host.querySelectorAll<HTMLElement>('[data-name]')],
      axis: 'x',
      onReorder,
      onDragEnd,
    });
    const first = items[0]!.getBoundingClientRect();
    const second = items[1]!.getBoundingClientRect();
    items[0]!.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        composed: true,
        button: 0,
        clientX: first.left + 10,
        clientY: first.top + 10,
      }),
    );
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: second.right - 5,
        clientY: second.top + 10,
      }),
    );
    expect([...host.children].map((item) => item.textContent)).toEqual(['b', 'a', 'c']);
    document.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }));
    expect([...host.children].map((item) => item.textContent)).toEqual(['a', 'b', 'c']);
    expect(onReorder).not.toHaveBeenCalled();
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    expect(controller.dragging).toBe(false);
    controller.destroy();
  });
});
