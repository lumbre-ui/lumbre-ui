import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetViewport, setViewport } from '@test-utils/viewport';
import './dialog.js';
import type { LmDialog } from './dialog.js';

function createDialog(): { dialog: LmDialog; trigger: HTMLButtonElement } {
  const main = document.createElement('main');
  const trigger = document.createElement('button');
  trigger.textContent = 'Open';
  const dialog = document.createElement('lm-dialog') as LmDialog;
  dialog.label = 'Confirm';
  dialog.innerHTML = '<p>Body</p><button slot="footer">OK</button>';
  main.append(trigger, dialog);
  document.body.append(main);
  return { dialog, trigger };
}

afterEach(() => {
  document.body.replaceChildren();
  document.body.style.overflow = '';
  resetViewport();
});

describe('lm-dialog', () => {
  it('opens the native dialog and reflects open', async () => {
    const { dialog, trigger } = createDialog();
    const onOpen = vi.fn();
    dialog.addEventListener('lm-open', onOpen);
    await dialog.updateComplete;

    trigger.focus();
    dialog.show();
    await dialog.updateComplete;

    const native = dialog.shadowRoot?.querySelector('dialog');
    expect(dialog.open).toBe(true);
    expect(native?.open).toBe(true);
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(native?.getAttribute('aria-modal')).toBe('true');
    expect(native?.getAttribute('aria-labelledby')).toBe(native?.querySelector('.title')?.id);
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ detail: { layout: 'dialog' } }));
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('closes with hide, restores focus and unlocks scroll', async () => {
    const { dialog, trigger } = createDialog();
    const onClose = vi.fn();
    dialog.addEventListener('lm-close', onClose);
    await dialog.updateComplete;

    trigger.focus();
    dialog.show();
    await dialog.updateComplete;
    dialog.hide();
    await dialog.updateComplete;

    expect(dialog.open).toBe(false);
    expect(dialog.shadowRoot?.querySelector('dialog')?.open).toBe(false);
    expect(onClose).toHaveBeenCalledWith(expect.objectContaining({ detail: { reason: 'api' } }));
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(trigger);
  });

  it('closes on Escape and backdrop clicks', async () => {
    const { dialog } = createDialog();
    const onClose = vi.fn();
    dialog.addEventListener('lm-close', onClose);
    await dialog.updateComplete;

    dialog.show();
    await dialog.updateComplete;
    dialog.shadowRoot?.querySelector('dialog')?.dispatchEvent(new Event('cancel'));
    await dialog.updateComplete;
    expect(onClose).toHaveBeenLastCalledWith(
      expect.objectContaining({ detail: { reason: 'escape' } }),
    );

    dialog.show();
    await dialog.updateComplete;
    dialog.shadowRoot?.querySelector('dialog')?.click();
    await dialog.updateComplete;
    expect(onClose).toHaveBeenLastCalledWith(
      expect.objectContaining({ detail: { reason: 'backdrop' } }),
    );
    expect(dialog.open).toBe(false);
  });

  it('does not close when lm-before-close is prevented', async () => {
    const { dialog } = createDialog();
    dialog.addEventListener('lm-before-close', (event) => event.preventDefault());
    await dialog.updateComplete;

    dialog.show();
    await dialog.updateComplete;
    dialog.shadowRoot?.querySelector('dialog')?.dispatchEvent(new Event('cancel'));
    await dialog.updateComplete;

    expect(dialog.open).toBe(true);
  });

  it('hides the close button and ignores dismissal when not dismissible', async () => {
    const { dialog } = createDialog();
    dialog.dismissible = false;
    await dialog.updateComplete;

    dialog.show();
    await dialog.updateComplete;
    expect(dialog.shadowRoot?.querySelector('[part="close"]')).toBeNull();

    dialog.shadowRoot?.querySelector('dialog')?.dispatchEvent(new Event('cancel'));
    await dialog.updateComplete;
    expect(dialog.open).toBe(true);
  });

  it('resolves task to fullscreen in mobile mode', async () => {
    setViewport('mobile');
    const { dialog } = createDialog();
    dialog.layout = 'task';
    await dialog.updateComplete;

    expect(dialog.resolvedLayout).toBe('fullscreen');
    expect(dialog.dataset.layout).toBe('fullscreen');
  });

  it('responds to ResizeObserver updates for narrow and wide containers', async () => {
    setViewport('desktop');
    const original = globalThis.ResizeObserver;
    Object.defineProperty(globalThis, 'ResizeObserver', {
      configurable: true,
      value: undefined,
    });
    try {
      const unobserved = createDialog();
      unobserved.dialog.layout = 'task';
      await unobserved.dialog.updateComplete;
      expect(unobserved.dialog.resolvedLayout).toBe('task');
    } finally {
      Object.defineProperty(globalThis, 'ResizeObserver', {
        configurable: true,
        value: original,
      });
    }
    let callback: ResizeObserverCallback | undefined;
    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        callback = cb;
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    }
    Object.defineProperty(globalThis, 'ResizeObserver', {
      configurable: true,
      value: MockResizeObserver,
    });
    try {
      const { dialog } = createDialog();
      dialog.layout = 'task';
      await dialog.updateComplete;
      expect(callback).toBeDefined();
      callback?.([] as unknown as ResizeObserverEntry[], {} as ResizeObserver);
      await dialog.updateComplete;
      callback?.(
        [{ contentRect: { width: 800 } } as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      );
      await dialog.updateComplete;
      expect(dialog.resolvedLayout).toBe('task');
    } finally {
      Object.defineProperty(globalThis, 'ResizeObserver', {
        configurable: true,
        value: original,
      });
    }
  });
});
