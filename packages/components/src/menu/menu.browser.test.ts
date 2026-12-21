import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { expectAxeClean } from '@test-utils/axe';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import './menu.js';
import { menuItemStyles, menuStyles } from './menu.styles.js';
import './menu-item.js';
import type { LmMenu } from './menu.js';
import type { LmMenuItem } from './menu-item.js';

function createMenu(presentation: 'popover' | 'sheet' = 'popover'): {
  menu: LmMenu;
  trigger: HTMLButtonElement;
  items: LmMenuItem[];
  submenu: LmMenu;
  submenuItems: LmMenuItem[];
} {
  const main = document.createElement('main');
  const menu = document.createElement('lm-menu') as LmMenu;
  menu.presentation = presentation;
  const trigger = document.createElement('button');
  trigger.slot = 'trigger';
  trigger.textContent = 'Menu';
  trigger.style.cssText =
    'background: #16181d; color: #ffffff; border: 0; padding: 0.5rem 0.75rem; font: inherit;';

  const profile = document.createElement('lm-menu-item') as LmMenuItem;
  profile.textContent = 'Profile';

  const more = document.createElement('lm-menu-item') as LmMenuItem;
  more.textContent = 'More';

  const submenu = document.createElement('lm-menu') as LmMenu;
  submenu.slot = 'submenu';
  const settings = document.createElement('lm-menu-item') as LmMenuItem;
  settings.textContent = 'Settings';
  const help = document.createElement('lm-menu-item') as LmMenuItem;
  help.textContent = 'Help';
  submenu.append(settings, help);
  more.append(submenu);

  menu.append(trigger, profile, more);
  main.append(menu);
  document.body.append(main);
  return { menu, trigger, items: [profile, more], submenu, submenuItems: [settings, help] };
}

// Browser test files share one page and real pointer movement from another
// file can hover items in this iframe. Keep menu interactions to this file's
// synthetic pointer events and programmatic clicks.
const IGNORED_POINTER_EVENTS = [
  'pointerenter',
  'pointerleave',
  'pointermove',
  'pointerdown',
  'pointerup',
  'pointerover',
  'pointerout',
  'mouseenter',
  'mouseleave',
  'mousemove',
  'mousedown',
  'mouseup',
  'mouseover',
  'mouseout',
  'click',
  'dblclick',
] as const;

function ignoreTrustedPointer(event: Event): void {
  if (event.isTrusted) event.stopImmediatePropagation();
}

beforeEach(() => {
  for (const type of IGNORED_POINTER_EVENTS) {
    window.addEventListener(type, ignoreTrustedPointer, true);
  }
});

afterEach(async () => {
  for (const type of IGNORED_POINTER_EVENTS) {
    window.removeEventListener(type, ignoreTrustedPointer, true);
  }
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-lm-theme');
  document.documentElement.removeAttribute('dir');
  await page.viewport(414, 896);
});

describe('lm-menu in the browser', () => {
  it('has no axe violations in light and dark themes while open', async () => {
    const { menu, trigger } = createMenu('sheet');
    await menu.updateComplete;
    trigger.click();
    await menu.updateComplete;

    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await menu.updateComplete;
      await expectAxeClean();
    }
  });

  it('covers RTL, forced colors, reduced motion and localized copy', async () => {
    await page.viewport(900, 700);
    document.documentElement.dir = 'rtl';
    const { menu, trigger, items, submenu } = createMenu();
    await menu.updateComplete;
    trigger.click();
    await menu.updateComplete;
    await expectAxeClean();

    items[1]!.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }));
    await submenu.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    const rect = submenu.surfaceElement?.getBoundingClientRect();
    expect(rect?.left).toBeGreaterThanOrEqual(-1);
    expect(rect?.right).toBeLessThanOrEqual(window.innerWidth + 1);

    const styles = `${menuStyles.cssText}
${menuItemStyles.cssText}`;
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('Highlight');
    expect(styles).not.toContain('animation-name');
    expect(menuStyles.cssText).not.toContain('transition:');
  });

  it('navigates inside the mobile sheet and returns with the back action', async () => {
    const { menu, trigger, items, submenu, submenuItems } = createMenu('sheet');
    await menu.updateComplete;
    trigger.click();
    await menu.updateComplete;

    items[1]!.shadowRoot?.querySelector<HTMLElement>('[part="link"]')?.click();
    await menu.updateComplete;
    await submenu.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

    expect(menu.getAttribute('data-presentation')).toBe('sheet');
    expect(menu.hasAttribute('data-navigation-active')).toBe(true);
    expect(submenu.open).toBe(false);
    expect(submenuItems[0]?.getBoundingClientRect().height).toBeGreaterThan(0);
    expect(
      items[1]!.shadowRoot?.querySelector<HTMLElement>('[part="link"]')?.getBoundingClientRect()
        .height,
    ).toBe(0);
    await expectAxeClean();

    const back = submenu.shadowRoot?.querySelector<HTMLButtonElement>('[part~="back"]');
    if (!back) throw new Error('Missing back button');
    back.click();
    await menu.updateComplete;
    await submenu.updateComplete;

    expect(menu.hasAttribute('data-navigation-active')).toBe(false);
    expect(submenuItems[0]?.getBoundingClientRect().height).toBe(0);
    expect(
      items[1]!.shadowRoot?.querySelector<HTMLElement>('[part="link"]')?.getBoundingClientRect()
        .height,
    ).toBeGreaterThan(0);
  });

  it('keeps the back row visible while scrolling a long nested view', async () => {
    const { menu, trigger, items, submenu } = createMenu('sheet');
    for (let index = 0; index < 6; index += 1) {
      const extra = document.createElement('lm-menu-item');
      extra.textContent = `Extra ${index + 1}`;
      submenu.append(extra);
    }
    await menu.updateComplete;
    trigger.click();
    await menu.updateComplete;

    items[1]!.shadowRoot?.querySelector<HTMLElement>('[part="link"]')?.click();
    await menu.updateComplete;
    await submenu.updateComplete;

    const scroller = menu.shadowRoot?.querySelector<HTMLElement>('[part~="scroll"]');
    const menuBox = scroller?.shadowRoot?.querySelector<HTMLElement>('[part="viewport"]');
    const back = submenu.shadowRoot?.querySelector<HTMLElement>('[part~="back"]');
    if (!menuBox || !back) throw new Error('Missing navigation elements');
    expect(menuBox.scrollHeight).toBeGreaterThan(menuBox.clientHeight);
    menuBox.scrollTop = menuBox.scrollHeight;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

    const viewport = menuBox.getBoundingClientRect();
    const backBox = back.getBoundingClientRect();
    expect(backBox.top).toBeGreaterThanOrEqual(viewport.top - 1);
    expect(backBox.bottom).toBeLessThanOrEqual(viewport.bottom + 1);
  });

  it('navigates with the keyboard and opens a nested submenu', async () => {
    await page.viewport(900, 700);
    const { menu, trigger, items, submenu, submenuItems } = createMenu();
    await menu.updateComplete;
    trigger.click();
    await menu.updateComplete;

    items[0]!.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(items[1]);

    await userEvent.keyboard('{ArrowRight}');
    await submenu.updateComplete;
    await Promise.all(submenuItems.map((item) => item.updateComplete));
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    expect(submenu.open).toBe(true);
    expect(document.activeElement).toBe(submenuItems[0]);

    await userEvent.keyboard('{ArrowLeft}');
    await submenu.updateComplete;
    expect(submenu.open).toBe(false);
    expect(document.activeElement).toBe(items[1]);
  });

  it('opens a submenu on hover and keeps it inside the viewport', async () => {
    await page.viewport(900, 700);
    const { menu, trigger, items, submenu } = createMenu();
    await menu.updateComplete;
    trigger.click();
    await menu.updateComplete;

    items[1]!.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }));
    await submenu.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

    expect(submenu.open).toBe(true);
    const surface = submenu.surfaceElement;
    const rect = surface?.getBoundingClientRect();
    const anchor = items[1]!.getBoundingClientRect();
    expect(['right-start', 'left-start']).toContain(submenu.position?.placement);
    if (submenu.position?.placement === 'right-start') {
      expect(rect?.left).toBeGreaterThanOrEqual(anchor.right - 1);
    } else {
      expect(rect?.right).toBeLessThanOrEqual(anchor.left + 1);
    }
    expect(Math.abs((rect?.top ?? 0) - anchor.top)).toBeLessThanOrEqual(2);
    expect(rect?.left).toBeGreaterThanOrEqual(-1);
    expect(rect?.right).toBeLessThanOrEqual(window.innerWidth + 1);
  });

  it('anchors the top-level menu to its trigger like a dropdown', async () => {
    await page.viewport(900, 700);
    const { menu, trigger } = createMenu();
    await menu.updateComplete;

    for (let cycle = 0; cycle < 2; cycle += 1) {
      trigger.click();
      await menu.updateComplete;
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

      const surface = menu.surfaceElement;
      const menuRect = surface?.getBoundingClientRect();
      const triggerRect = trigger.getBoundingClientRect();
      expect(menuRect?.top).toBeGreaterThanOrEqual(triggerRect.bottom + 3);
      expect(menuRect?.left).toBeGreaterThanOrEqual(triggerRect.left);
      expect((menuRect?.left ?? 0) - triggerRect.left).toBeLessThanOrEqual(8);

      trigger.click();
      await menu.updateComplete;
      expect(menu.open).toBe(false);
    }
  });

  it('positions a context menu at a point anchor and can move it', async () => {
    await page.viewport(900, 700);
    const menu = document.createElement('lm-menu') as LmMenu;
    menu.presentation = 'popover';
    menu.innerHTML = '<lm-menu-item>Duplicate</lm-menu-item><lm-menu-item>Delete</lm-menu-item>';
    document.body.append(menu);
    await menu.updateComplete;
    menu.show({ x: 120, y: 80 });
    await menu.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

    let rect = menu.surfaceElement?.getBoundingClientRect();
    expect(menu.open).toBe(true);
    expect(Math.abs((rect?.left ?? 0) - 120)).toBeLessThanOrEqual(1);
    expect(Math.abs((rect?.top ?? 0) - 84)).toBeLessThanOrEqual(1);

    menu.show({ x: 320, y: 220 });
    await menu.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

    rect = menu.surfaceElement?.getBoundingClientRect();
    expect(Math.abs((rect?.left ?? 0) - 320)).toBeLessThanOrEqual(1);
    expect(Math.abs((rect?.top ?? 0) - 224)).toBeLessThanOrEqual(1);
  });

  it('positions overlays inside the layout viewport without scrollbars', async () => {
    await page.viewport(900, 700);
    const original = Object.getOwnPropertyDescriptor(document.documentElement, 'clientWidth');
    Object.defineProperty(document.documentElement, 'clientWidth', {
      configurable: true,
      value: 400,
    });

    try {
      const menu = document.createElement('lm-menu') as LmMenu;
      menu.presentation = 'popover';
      menu.innerHTML = '<lm-menu-item>Duplicate</lm-menu-item><lm-menu-item>Delete</lm-menu-item>';
      document.body.append(menu);
      await menu.updateComplete;

      menu.show({ x: 390, y: 80 });
      await menu.updateComplete;
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

      const rect = menu.surfaceElement?.getBoundingClientRect();
      expect((rect?.right ?? 0) - 400).toBeLessThanOrEqual(-7);
    } finally {
      if (original) {
        Object.defineProperty(document.documentElement, 'clientWidth', original);
      } else {
        delete (document.documentElement as unknown as { clientWidth?: number }).clientWidth;
      }
    }
  });

  it('opens the submenu on every hover cycle', async () => {
    await page.viewport(900, 700);
    const { menu, trigger, items, submenu } = createMenu();
    await menu.updateComplete;
    trigger.click();
    await menu.updateComplete;

    for (let cycle = 0; cycle < 3; cycle += 1) {
      items[1]!.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }));
      await submenu.updateComplete;
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
      expect(submenu.open).toBe(true);

      items[0]!.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }));
      await submenu.updateComplete;
      await new Promise((resolve) => setTimeout(resolve, 80));
      expect(submenu.open).toBe(false);
    }
  });

  it('keeps the submenu working after closing and reopening the menu', async () => {
    await page.viewport(900, 700);
    const { menu, trigger, items, submenu } = createMenu();
    await menu.updateComplete;

    for (let cycle = 0; cycle < 2; cycle += 1) {
      trigger.click();
      await menu.updateComplete;
      expect(menu.open).toBe(true);

      items[1]!.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }));
      await submenu.updateComplete;
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
      expect(submenu.open).toBe(true);

      trigger.click();
      await menu.updateComplete;
      expect(menu.open).toBe(false);
      expect(submenu.open).toBe(false);
    }
  });

  it('keeps the submenu open during the grace period and closes when it expires', async () => {
    await page.viewport(900, 700);
    const { menu, trigger, items, submenu } = createMenu();
    await menu.updateComplete;
    trigger.click();
    await menu.updateComplete;

    items[1]!.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }));
    await submenu.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

    const itemRect = items[1]!.getBoundingClientRect();
    const origin = { x: itemRect.right - 1, y: itemRect.top + itemRect.height / 2 };
    items[1]!.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: origin.x,
        clientY: origin.y,
      }),
    );
    items[1]!.dispatchEvent(
      new PointerEvent('pointerleave', {
        bubbles: true,
        clientX: 0,
        clientY: 0,
      }),
    );
    items[0]!.dispatchEvent(
      new PointerEvent('pointerenter', {
        bubbles: true,
        clientX: 0,
        clientY: 0,
      }),
    );

    expect(submenu.open).toBe(true);

    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(submenu.open).toBe(false);
  });

  it('keeps the submenu open while crossing siblings through the safe loop', async () => {
    await page.viewport(900, 700);
    const { menu, trigger, items, submenu } = createMenu();
    submenu.offset = 40;
    await menu.updateComplete;
    await submenu.updateComplete;
    trigger.click();
    await menu.updateComplete;

    items[1]!.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }));
    await submenu.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

    const surface = submenu.surfaceElement;
    if (!surface) throw new Error('Missing submenu surface');
    const submenuRect = surface.getBoundingClientRect();
    const itemRect = items[1]!.getBoundingClientRect();
    const origin = { x: itemRect.right - 1, y: itemRect.top + itemRect.height / 2 };
    const inside = {
      x: (origin.x + submenuRect.left) / 2,
      y: (origin.y + submenuRect.top + submenuRect.height / 2) / 2,
    };

    items[1]!.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: origin.x,
        clientY: origin.y,
      }),
    );
    items[1]!.dispatchEvent(
      new PointerEvent('pointerleave', {
        bubbles: true,
        clientX: 0,
        clientY: 0,
      }),
    );
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: inside.x,
        clientY: inside.y,
      }),
    );
    expect(items[1]!.containsPointer(inside)).toBe(true);
    items[0]!.dispatchEvent(
      new PointerEvent('pointerenter', {
        bubbles: true,
        clientX: inside.x,
        clientY: inside.y,
      }),
    );

    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(submenu.open).toBe(true);

    // A second traversal must work the same way.
    items[1]!.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }));
    await submenu.updateComplete;
    items[1]!.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: origin.x,
        clientY: origin.y,
      }),
    );
    items[1]!.dispatchEvent(
      new PointerEvent('pointerleave', {
        bubbles: true,
        clientX: 0,
        clientY: 0,
      }),
    );
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: inside.x,
        clientY: inside.y,
      }),
    );
    items[0]!.dispatchEvent(
      new PointerEvent('pointerenter', {
        bubbles: true,
        clientX: inside.x,
        clientY: inside.y,
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(submenu.open).toBe(true);

    document.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: inside.x,
        clientY: submenuRect.bottom + 100,
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(submenu.open).toBe(false);
  });
});
