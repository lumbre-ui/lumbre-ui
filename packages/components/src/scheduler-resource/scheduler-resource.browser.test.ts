import { afterEach, describe, expect, it } from 'vitest';
import { expectAxeClean } from '@test-utils/axe';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import { LmSchedulerResource } from './scheduler-resource.js';
import { schedulerResourceStyles } from './scheduler-resource.styles.js';

async function settleAnimations(): Promise<void> {
  await Promise.all(
    document.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
  );
}

function getMain(): HTMLElement {
  const existing = document.body.querySelector<HTMLElement>('main');
  if (existing) return existing;
  const main = document.createElement('main');
  document.body.append(main);
  return main;
}

function createResource(overrides: Partial<LmSchedulerResource> = {}): LmSchedulerResource {
  const element = document.createElement('lm-scheduler-resource') as LmSchedulerResource;
  element.resource = { id: 'room-a', title: 'Room A', subtitle: 'Second floor' };
  Object.assign(element, overrides);
  const body = document.createElement('p');
  body.textContent = 'Lane body';
  element.append(body);
  getMain().append(element);
  return element;
}

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-lm-theme');
  document.documentElement.removeAttribute('dir');
});

describe('lm-scheduler-resource in the browser', () => {
  it('has no axe violations across tones and cues in light and dark themes', async () => {
    for (const tone of ['neutral', 'primary', 'success', 'warning', 'danger'] as const) {
      const element = createResource({
        resource: { id: tone, title: `${tone} room`, subtitle: 'Details', tone },
        cues: true,
      });
      await element.updateComplete;
    }
    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await settleAnimations();
      await expectAxeClean();
    }
  });

  it('switches token colors, follows RTL and stays inside narrow containers', async () => {
    const element = createResource({
      resource: { id: 'room', title: 'A very long resource name', subtitle: 'Details' },
    });
    await element.updateComplete;
    const base = element.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    if (!base) throw new Error('Missing resource base');

    document.documentElement.dataset.lmTheme = 'light';
    await element.updateComplete;
    await settleAnimations();
    const light = getComputedStyle(base).backgroundColor;
    document.documentElement.dataset.lmTheme = 'dark';
    await element.updateComplete;
    await settleAnimations();
    const dark = getComputedStyle(base).backgroundColor;
    expect(dark).not.toBe(light);

    document.documentElement.dir = 'rtl';
    await element.updateComplete;
    expect(getComputedStyle(base).direction).toBe('rtl');
    expect(getComputedStyle(base).borderInlineStartWidth).toBe('1px');

    element.style.inlineSize = '220px';
    await element.updateComplete;
    expect(base.getBoundingClientRect().width).toBeLessThanOrEqual(221);
    expect(element.shadowRoot?.querySelector('[part="title"]')?.textContent).toContain('resource');
  });

  it('keeps logical borders, reduced-motion and forced-colors rules in its styles', () => {
    const styles = schedulerResourceStyles.cssText;
    expect(styles).toContain('prefers-reduced-motion: no-preference');
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('CanvasText');
    expect(styles).toContain('border-inline-start');
    expect(styles).not.toContain('@media (max-width');
  });
});
