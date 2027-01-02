import { afterEach, describe, expect, it, vi } from 'vitest';
import './drawer.js';
import type { LmDrawer } from './drawer.js';

function createDrawer(): { drawer: LmDrawer; trigger: HTMLButtonElement } {
  const main = document.createElement('main');
  const trigger = document.createElement('button');
  trigger.textContent = 'Open';
  const drawer = document.createElement('lm-drawer') as LmDrawer;
  drawer.label = 'Filters';
  drawer.innerHTML = '<p>Body</p>';
  main.append(trigger, drawer);
  document.body.append(main);
  return { drawer, trigger };
}

afterEach(() => {
  document.body.replaceChildren();
  document.body.style.overflow = '';
});

describe('lm-drawer', () => {
  it('opens with placement and size details', async () => {
    const { drawer, trigger } = createDrawer();
    drawer.placement = 'start';
    drawer.size = 'sm';
    const onOpen = vi.fn();
    drawer.addEventListener('lm-open', onOpen);
    await drawer.updateComplete;

    trigger.focus();
    drawer.show();
    await drawer.updateComplete;

    expect(drawer.open).toBe(true);
    expect(drawer.dataset.placement).toBe('start');
    expect(drawer.shadowRoot?.querySelector('dialog')?.open).toBe(true);
    expect(onOpen).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { placement: 'start', size: 'sm' } }),
    );
  });

  it('closes, restores focus and emits the reason', async () => {
    const { drawer, trigger } = createDrawer();
    const onClose = vi.fn();
    drawer.addEventListener('lm-close', onClose);
    await drawer.updateComplete;

    trigger.focus();
    drawer.show();
    await drawer.updateComplete;
    drawer.hide();
    await drawer.updateComplete;

    expect(drawer.open).toBe(false);
    expect(onClose).toHaveBeenCalledWith(expect.objectContaining({ detail: { reason: 'api' } }));
    expect(document.activeElement).toBe(trigger);
  });

  it('closes on Escape', async () => {
    const { drawer } = createDrawer();
    const onClose = vi.fn();
    drawer.addEventListener('lm-close', onClose);
    await drawer.updateComplete;

    drawer.show();
    await drawer.updateComplete;
    drawer.shadowRoot?.querySelector('dialog')?.dispatchEvent(new Event('cancel'));
    await drawer.updateComplete;

    expect(drawer.open).toBe(false);
    expect(onClose).toHaveBeenCalledWith(expect.objectContaining({ detail: { reason: 'escape' } }));
  });

  it('defaults to an end-anchored medium drawer', async () => {
    const { drawer } = createDrawer();
    await drawer.updateComplete;

    expect(drawer.placement).toBe('end');
    expect(drawer.size).toBe('md');
    expect(drawer.dataset.placement).toBe('end');
    drawer.show();
    await drawer.updateComplete;
    expect(drawer.shadowRoot?.querySelector('[part~="dialog"]')).not.toBeNull();
    expect(drawer.shadowRoot?.querySelector('[part~="close"]')?.getAttribute('aria-label')).toBe(
      'Close',
    );
  });

  it('lets the host cancel a close with lm-before-close', async () => {
    const { drawer } = createDrawer();
    await drawer.updateComplete;
    drawer.show();
    await drawer.updateComplete;

    drawer.addEventListener('lm-before-close', (event) => event.preventDefault());
    const onClose = vi.fn();
    drawer.addEventListener('lm-close', onClose);

    drawer.hide();
    await drawer.updateComplete;
    expect(drawer.open).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });
});
