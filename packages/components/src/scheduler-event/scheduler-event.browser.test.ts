import { afterEach, describe, expect, it } from 'vitest';
import { expectAxeClean } from '@test-utils/axe';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import { LmSchedulerEvent } from './scheduler-event.js';
import { schedulerEventStyles } from './scheduler-event.styles.js';
import type { SchedulerEvent } from '../scheduler/scheduler-types.js';

const baseEvent: SchedulerEvent = {
  id: 'consultation',
  title: 'Consultation',
  start: '2026-12-20T14:00:00Z',
  end: '2026-12-20T15:00:00Z',
  resourceId: 'room-a',
  status: 'confirmed',
  tone: 'primary',
};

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

function createEvent(overrides: Partial<LmSchedulerEvent> = {}): LmSchedulerEvent {
  const element = document.createElement('lm-scheduler-event') as LmSchedulerEvent;
  element.locale = 'en-US';
  element.timeZone = 'UTC';
  element.event = baseEvent;
  Object.assign(element, overrides);
  getMain().append(element);
  return element;
}

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-lm-theme');
  document.documentElement.removeAttribute('dir');
});

describe('lm-scheduler-event in the browser', () => {
  it('has no axe violations across statuses, tones, selected and cues in light and dark themes', async () => {
    const tones = ['neutral', 'primary', 'success', 'warning', 'danger'] as const;
    const statuses = ['confirmed', 'tentative', 'cancelled'] as const;
    let index = 0;
    for (const tone of tones) {
      for (const status of statuses) {
        index += 1;
        const element = createEvent({
          event: { ...baseEvent, id: `event-${index}`, tone, status },
          selected: index === 1,
          cues: index % 2 === 0,
        });
        await element.updateComplete;
      }
    }
    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await settleAnimations();
      await expectAxeClean();
    }
  });

  it('styles status without relying on color and supports custom color, RTL and narrow widths', async () => {
    const element = createEvent({
      event: { ...baseEvent, status: 'tentative', tone: 'success' },
    });
    await element.updateComplete;
    const base = element.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    if (!base) throw new Error('Missing event base');
    expect(getComputedStyle(base).borderTopStyle).toBe('dashed');
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Tentative',
    );

    element.event = { ...baseEvent, status: 'cancelled', color: 'var(--lm-color-accent)' };
    await element.updateComplete;
    expect(getComputedStyle(base).borderTopStyle).toBe('dashed');
    expect(getComputedStyle(base).textDecorationLine).toContain('line-through');
    expect(base.getAttribute('style')).toContain('--lm-scheduler-event-custom');

    element.event = { ...baseEvent, tone: 'primary' };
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
    expect(getComputedStyle(base).borderInlineStartWidth).toBe('3px');

    element.style.inlineSize = '160px';
    element.style.blockSize = '48px';
    await element.updateComplete;
    expect(base.getBoundingClientRect().width).toBeLessThanOrEqual(161);
    await expectAxeClean();
  });

  it('keeps continuation, reduced-motion and forced-colors rules in its styles', () => {
    const styles = schedulerEventStyles.cssText;
    expect(styles).toContain('continues-before');
    expect(styles).toContain('continues-after');
    expect(styles).toContain('prefers-reduced-motion: no-preference');
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('CanvasText');
    expect(styles).toContain('Highlight');
    expect(styles).not.toContain('@media (max-width');
  });
});
