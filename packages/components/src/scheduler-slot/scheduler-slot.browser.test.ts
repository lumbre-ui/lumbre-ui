import { afterEach, describe, expect, it } from 'vitest';
import { expectAxeClean } from '@test-utils/axe';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import { LmSchedulerSlot } from './scheduler-slot.js';
import { schedulerSlotStyles } from './scheduler-slot.styles.js';
import type { SchedulerSlot } from '../scheduler/scheduler-types.js';

const baseSlot: SchedulerSlot = {
  id: 'booking',
  start: '2026-12-20T09:00:00Z',
  end: '2026-12-20T09:30:00Z',
  resourceId: 'room-a',
  status: 'available',
  title: 'Open booking',
};

function getMain(): HTMLElement {
  const existing = document.body.querySelector<HTMLElement>('main');
  if (existing) return existing;
  const main = document.createElement('main');
  document.body.append(main);
  return main;
}

function createSlot(overrides: Partial<LmSchedulerSlot> = {}): LmSchedulerSlot {
  const element = document.createElement('lm-scheduler-slot') as LmSchedulerSlot;
  element.locale = 'en-US';
  element.timeZone = 'UTC';
  element.slot = baseSlot;
  Object.assign(element, overrides);
  element.style.setProperty('--lm-duration-fast', '0ms');
  getMain().append(element);
  return element;
}

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-lm-theme');
  document.documentElement.removeAttribute('dir');
});

describe('lm-scheduler-slot in the browser', () => {
  it('has no axe violations across availability states and cues in light and dark themes', async () => {
    for (const status of ['available', 'unavailable', 'pending'] as const) {
      for (const cues of [false, true]) {
        const element = createSlot({
          slot: { ...baseSlot, id: `${status}-${String(cues)}`, status },
          cues,
        });
        await element.updateComplete;
      }
    }
    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await expectAxeClean();
    }
  });

  it('distinguishes availability by border style, text and glyph, and adapts to theme and RTL', async () => {
    const element = createSlot();
    await element.updateComplete;
    const base = element.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    if (!base) throw new Error('Missing slot base');
    expect(getComputedStyle(base).borderTopStyle).toBe('solid');

    element.slot = { ...baseSlot, status: 'unavailable' };
    await element.updateComplete;
    expect(getComputedStyle(base).borderTopStyle).toBe('dashed');
    const unavailableBorder = getComputedStyle(base).borderTopColor;
    element.style.setProperty('--lm-scheduler-slot-unavailable', 'rgb(1, 2, 3)');
    expect(getComputedStyle(base).borderTopColor).not.toBe(unavailableBorder);
    element.style.removeProperty('--lm-scheduler-slot-unavailable');
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Unavailable',
    );

    element.slot = { ...baseSlot, status: 'pending' };
    await element.updateComplete;
    expect(getComputedStyle(base).borderTopStyle).toBe('dotted');
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain('Pending');

    element.slot = { ...baseSlot };
    document.documentElement.dataset.lmTheme = 'light';
    await element.updateComplete;
    const light = getComputedStyle(base).backgroundColor;
    document.documentElement.dataset.lmTheme = 'dark';
    await element.updateComplete;
    const dark = getComputedStyle(base).backgroundColor;
    expect(dark).not.toBe(light);

    document.documentElement.dir = 'rtl';
    element.slot = { ...baseSlot, color: 'var(--lm-color-warning)' };
    await element.updateComplete;
    expect(getComputedStyle(base).direction).toBe('rtl');
    expect(getComputedStyle(base).borderInlineStartWidth).toBe('3px');
    expect(base.getAttribute('style')).toContain('--lm-scheduler-slot-accent');

    element.style.inlineSize = '140px';
    await element.updateComplete;
    expect(base.getBoundingClientRect().width).toBeLessThanOrEqual(141);
    await expectAxeClean();
  });

  it('keeps logical borders, reduced-motion and forced-colors rules in its styles', () => {
    const styles = schedulerSlotStyles.cssText;
    expect(styles).toContain('prefers-reduced-motion: no-preference');
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('CanvasText');
    expect(styles).toContain('border-inline-start');
    expect(styles).not.toContain('@media (max-width');
  });
});
