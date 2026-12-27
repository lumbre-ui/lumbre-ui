import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { expectAxeClean } from '@test-utils/axe';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { resetViewport, setViewport } from '@test-utils/viewport';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import './window.js';
import type { LmWindow } from './window.js';
import { windowStyles } from './window.styles.js';

function createWindow(x = 20, y = 20): LmWindow {
  const windowElement = document.createElement('lm-window') as LmWindow;
  windowElement.open = true;
  windowElement.heading = 'Inspector';
  windowElement.x = x;
  windowElement.y = y;
  windowElement.width = 200;
  windowElement.height = 120;
  windowElement.minWidth = 100;
  windowElement.minHeight = 80;
  windowElement.innerHTML = '<p>Window body</p>';
  document.body.append(windowElement);
  return windowElement;
}

function createOpenerWindow(): { opener: HTMLButtonElement; windowElement: LmWindow } {
  const opener = document.createElement('button');
  opener.textContent = 'Open';
  const windowElement = document.createElement('lm-window') as LmWindow;
  windowElement.heading = 'Inspector';
  windowElement.x = 20;
  windowElement.y = 20;
  windowElement.width = 200;
  windowElement.height = 120;
  windowElement.minWidth = 100;
  windowElement.minHeight = 80;
  windowElement.innerHTML = '<p>Window body</p><input aria-label="Name" />';
  document.body.append(opener, windowElement);
  return { opener, windowElement };
}

function deepActive(): Element | null {
  let active: Element | null = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

async function settledFrames(): Promise<void> {
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

afterEach(async () => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('dir');
  resetViewport();
  await page.viewport(414, 896);
});

describe('lm-window in the browser', () => {
  it('drags from the header and clamps inside the viewport', async () => {
    await page.viewport(900, 700);
    const windowElement = createWindow();
    await windowElement.updateComplete;
    const header = windowElement.shadowRoot?.querySelector<HTMLElement>('[part~="header"]');
    if (!header) throw new Error('Missing header');
    const rect = header.getBoundingClientRect();
    const onMove = vi.fn();
    const onDrag = vi.fn();
    windowElement.addEventListener('lm-move', onMove);
    windowElement.addEventListener('lm-drag', onDrag);

    header.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        composed: true,
        button: 0,
        clientX: rect.left + 20,
        clientY: rect.top + 10,
      }),
    );
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: rect.left + 50,
        clientY: rect.top + 40,
      }),
    );
    document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));

    expect(windowElement.x).toBe(50);
    expect(windowElement.y).toBe(50);
    expect(windowElement.width).toBe(200);
    expect(windowElement.height).toBe(120);
    expect((onMove.mock.lastCall?.[0] as CustomEvent).detail).toEqual({ x: 50, y: 50 });
    expect((onDrag.mock.lastCall?.[0] as CustomEvent).detail).toMatchObject({
      x: 50,
      y: 50,
      clientX: expect.any(Number),
      clientY: expect.any(Number),
    });
  });

  it('resizes from a corner handle', async () => {
    await page.viewport(900, 700);
    const windowElement = createWindow();
    await windowElement.updateComplete;
    const handle = windowElement.shadowRoot?.querySelector<HTMLElement>('[part~="resize-se"]');
    if (!handle) throw new Error('Missing resize handle');
    const rect = handle.getBoundingClientRect();
    const onResize = vi.fn();
    windowElement.addEventListener('lm-resize', onResize);

    handle.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        composed: true,
        button: 0,
        clientX: rect.left + 2,
        clientY: rect.top + 2,
      }),
    );
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: rect.left + 32,
        clientY: rect.top + 22,
      }),
    );
    document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));

    expect(windowElement.width).toBe(230);
    expect(windowElement.height).toBe(140);
    expect((onResize.mock.lastCall?.[0] as CustomEvent).detail).toMatchObject({
      width: 230,
      height: 140,
    });
  });

  it('maximizes to the viewport and restores the previous box', async () => {
    await page.viewport(900, 700);
    const windowElement = createWindow(40, 60);
    await windowElement.updateComplete;
    const surface = windowElement.shadowRoot?.querySelector<HTMLElement>('[part~="window"]');
    if (!surface) throw new Error('Missing surface');

    windowElement.shadowRoot?.querySelector<HTMLButtonElement>('[part~="maximize"]')?.click();
    await windowElement.updateComplete;

    expect(windowElement.maximizedEffective).toBe(true);
    expect(surface.getBoundingClientRect().toJSON()).toMatchObject({
      x: 0,
      y: 0,
      width: 900,
      height: 700,
    });

    windowElement.shadowRoot?.querySelector<HTMLButtonElement>('[part~="restore"]')?.click();
    await windowElement.updateComplete;

    expect(windowElement.maximizedEffective).toBe(false);
    expect(surface.getBoundingClientRect().toJSON()).toMatchObject({
      x: 40,
      y: 60,
      width: 240,
      height: 160,
    });
  });

  it('stacks minimized windows horizontally', async () => {
    await page.viewport(900, 700);
    const first = createWindow(20, 20);
    const second = createWindow(400, 40);
    await Promise.all([first.updateComplete, second.updateComplete]);

    first.shadowRoot?.querySelector<HTMLButtonElement>('[part~="minimize"]')?.click();
    second.shadowRoot?.querySelector<HTMLButtonElement>('[part~="minimize"]')?.click();
    await Promise.all([first.updateComplete, second.updateComplete]);
    await settledFrames();
    await Promise.all([first.updateComplete, second.updateComplete]);

    const firstRect = first.shadowRoot
      ?.querySelector<HTMLElement>('[part~="window"]')
      ?.getBoundingClientRect();
    const secondRect = second.shadowRoot
      ?.querySelector<HTMLElement>('[part~="window"]')
      ?.getBoundingClientRect();
    if (!firstRect || !secondRect) throw new Error('Missing minimized surfaces');

    expect(firstRect.top).toBeCloseTo(secondRect.top, 0);
    expect(secondRect.left).toBeGreaterThan(firstRect.right);
    expect(firstRect.width).toBe(secondRect.width);
    expect(Math.round(firstRect.bottom)).toBe(692);
  });

  it('is maximized on mobile and disables drag and resize', async () => {
    setViewport('mobile');
    const windowElement = createWindow(40, 60);
    windowElement.width = 120;
    windowElement.height = 80;
    await windowElement.updateComplete;

    const surface = windowElement.shadowRoot?.querySelector<HTMLElement>('[part~="window"]');
    const header = windowElement.shadowRoot?.querySelector<HTMLElement>('[part~="header"]');
    if (!surface || !header) throw new Error('Missing surface');

    expect(windowElement.maximizedEffective).toBe(true);
    expect(windowElement.hasAttribute('data-maximized')).toBe(true);
    expect(surface.getBoundingClientRect().width).toBe(window.innerWidth);

    const rect = header.getBoundingClientRect();
    header.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        composed: true,
        button: 0,
        clientX: rect.left + 20,
        clientY: rect.top + 10,
      }),
    );
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: rect.left + 80,
        clientY: rect.top + 60,
      }),
    );
    document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    await windowElement.updateComplete;

    expect(windowElement.x).toBe(40);
    expect(windowElement.y).toBe(60);
    expect(windowElement.width).toBe(120);
    expect(windowElement.height).toBe(80);
  });

  it('keeps focus on the close control when canceled and restores the opener after keyboard close', async () => {
    await page.viewport(900, 700);
    const { opener, windowElement } = createOpenerWindow();
    await windowElement.updateComplete;

    opener.focus();
    windowElement.open = true;
    await windowElement.updateComplete;
    const close = windowElement.shadowRoot?.querySelector<HTMLButtonElement>('[part~="close"]');
    if (!close) throw new Error('Missing close button');
    const onBeforeClose = vi.fn((event: Event) => event.preventDefault());
    const onClose = vi.fn();
    windowElement.addEventListener('lm-before-close', onBeforeClose);
    windowElement.addEventListener('lm-close', onClose);

    close.focus();
    expect(deepActive()).toBe(close);
    await userEvent.keyboard('{Enter}');
    await windowElement.updateComplete;

    expect(windowElement.open).toBe(true);
    expect(windowElement.shadowRoot?.activeElement).toBe(close);
    expect(deepActive()).toBe(close);
    expect(onBeforeClose).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
    await expectAxeClean();

    windowElement.removeEventListener('lm-before-close', onBeforeClose);
    await userEvent.keyboard(' ');
    await windowElement.updateComplete;

    expect(windowElement.open).toBe(false);
    expect(onClose).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(opener);
  });

  it('preserves an active control when close() is canceled and restores the opener after closing', async () => {
    await page.viewport(900, 700);
    const { opener, windowElement } = createOpenerWindow();
    await windowElement.updateComplete;

    opener.focus();
    windowElement.open = true;
    await windowElement.updateComplete;
    const input = windowElement.querySelector<HTMLInputElement>('input');
    if (!input) throw new Error('Missing input');
    const onBeforeClose = vi.fn((event: Event) => event.preventDefault());
    const onClose = vi.fn();
    windowElement.addEventListener('lm-before-close', onBeforeClose);
    windowElement.addEventListener('lm-close', onClose);

    input.focus();
    expect(deepActive()).toBe(input);
    windowElement.close();
    await windowElement.updateComplete;

    expect(windowElement.open).toBe(true);
    expect(deepActive()).toBe(input);
    expect(onBeforeClose).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();

    windowElement.removeEventListener('lm-before-close', onBeforeClose);
    windowElement.close();
    await windowElement.updateComplete;

    expect(windowElement.open).toBe(false);
    expect(onClose).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(opener);
  });

  it('does not restore focus when the opener is disconnected', async () => {
    await page.viewport(900, 700);
    const { opener, windowElement } = createOpenerWindow();
    await windowElement.updateComplete;

    opener.focus();
    windowElement.open = true;
    await windowElement.updateComplete;
    opener.remove();
    windowElement.close();
    await windowElement.updateComplete;

    expect(windowElement.open).toBe(false);
    expect(document.activeElement).not.toBe(opener);
  });

  it('has no axe violations', async () => {
    await page.viewport(900, 700);
    const windowElement = createWindow();
    await windowElement.updateComplete;
    await expectAxeClean();
  });

  it('updates localized labels and supports RTL, mobile sizing and forced-colors CSS', async () => {
    await page.viewport(900, 700);
    document.documentElement.dir = 'rtl';
    const windowElement = createWindow();
    windowElement.heading = '';
    windowElement.label = '';
    await windowElement.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    await windowElement.updateComplete;
    await configureLumbreLocalization({ locale: 'es' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    await windowElement.updateComplete;

    const surface = windowElement.shadowRoot?.querySelector<HTMLElement>('[part~="window"]');
    expect(surface?.getAttribute('aria-label')).toBe('Ventana');
    expect(
      windowElement.shadowRoot?.querySelector('[part~="minimize"]')?.getAttribute('aria-label'),
    ).toBe('Minimizar');
    expect(
      windowElement.shadowRoot?.querySelector('[part~="maximize"]')?.getAttribute('aria-label'),
    ).toBe('Maximizar');
    expect(
      windowElement.shadowRoot?.querySelector('[part~="close"]')?.getAttribute('aria-label'),
    ).toBe('Cerrar');
    expect(windowElement.matches(':dir(rtl)')).toBe(true);
    expect(surface?.getBoundingClientRect().right ?? 0).toBeLessThanOrEqual(window.innerWidth + 1);

    const styles = windowStyles.cssText;
    expect(styles).toContain('padding-inline');
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('CanvasText');
    expect(styles).toContain('Highlight');
    expect(styles).not.toContain('animation:');
    expect(styles).not.toContain('transition:');
    await expectAxeClean();
    await configureLumbreLocalization({ locale: 'en' });
  });
});
