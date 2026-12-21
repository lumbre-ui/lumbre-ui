import { afterEach, describe, expect, it } from 'vitest';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { LmSchedulerEvent } from './scheduler-event.js';
import type { SchedulerEvent } from '../scheduler/scheduler-types.js';

function createEvent(overrides: Partial<LmSchedulerEvent> = {}): LmSchedulerEvent {
  const element = document.createElement('lm-scheduler-event') as LmSchedulerEvent;
  element.locale = 'en-US';
  element.timeZone = 'UTC';
  Object.assign(element, overrides);
  document.body.append(element);
  return element;
}

const event: SchedulerEvent = {
  id: 'consultation',
  title: 'Consultation',
  start: '2026-12-20T14:00:00Z',
  end: '2026-12-20T15:00:00Z',
  resourceId: 'room-a',
  status: 'tentative',
  tone: 'success',
  metadata: { customerId: 'c-42' },
};

afterEach(async () => {
  document.body.replaceChildren();
  await configureLumbreLocalization({ locale: 'en' });
});

describe('lm-scheduler-event', () => {
  it('registers the element and renders event details, time and a non-color status cue', async () => {
    expect(customElements.get('lm-scheduler-event')).toBe(LmSchedulerEvent);
    const element = createEvent({ event });
    await element.updateComplete;

    const base = element.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    expect(base?.getAttribute('role')).toBe('group');
    expect(base?.dataset.tone).toBe('success');
    expect(base?.dataset.status).toBe('tentative');
    expect(element.shadowRoot?.querySelector('[part="title"]')?.textContent).toBe('Consultation');
    expect(element.shadowRoot?.querySelector('[part="time"]')?.textContent).toContain('2:00');
    expect(element.shadowRoot?.querySelector('[part="time"]')?.textContent).toContain('3:00');
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Tentative',
    );
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain('?');
    expect(element.shadowRoot?.querySelector('[part="meta"]')).not.toBeNull();
    expect(base?.getAttribute('aria-label')).toBe(
      'Consultation · 2:00 PM – 3:00 PM · Tentative · room-a',
    );
    expect(event.status).toBe('tentative');
  });

  it('renders all-day events, defaults confirmed status and validates tone', async () => {
    const element = createEvent({
      event: {
        id: 'conference',
        title: 'Conference',
        start: '2026-12-21',
        end: '2026-12-24',
        allDay: true,
      },
    });
    await element.updateComplete;
    const base = element.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    expect(base?.dataset.tone).toBe('primary');
    expect(base?.dataset.status).toBe('confirmed');
    expect(element.shadowRoot?.querySelector('[part="time"]')?.textContent).toBe('All day');
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Confirmed',
    );
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain('✓');
  });

  it('reflects selected, cues and continuation state', async () => {
    const element = createEvent({
      event,
      selected: true,
      cues: true,
      continuesBefore: true,
      continuesAfter: true,
    });
    await element.updateComplete;
    const base = element.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    expect(element.hasAttribute('selected')).toBe(true);
    expect(element.hasAttribute('cues')).toBe(true);
    expect(element.hasAttribute('continues-before')).toBe(true);
    expect(element.hasAttribute('continues-after')).toBe(true);
    expect(base?.hasAttribute('data-selected')).toBe(true);
    expect(base?.hasAttribute('data-cues')).toBe(true);
    expect(base?.getAttribute('aria-current')).toBe('true');

    element.selected = false;
    element.cues = false;
    element.continuesBefore = false;
    element.continuesAfter = false;
    await element.updateComplete;
    expect(element.hasAttribute('selected')).toBe(false);
    expect(element.hasAttribute('cues')).toBe(false);
    expect(element.hasAttribute('continues-before')).toBe(false);
    expect(element.shadowRoot?.querySelector('[part="base"]')?.hasAttribute('aria-current')).toBe(
      false,
    );
  });

  it('renders resize handles only when interactive', async () => {
    const element = createEvent({ event });
    await element.updateComplete;
    expect(element.hasAttribute('interactive')).toBe(false);
    expect(element.shadowRoot?.querySelector('[data-scheduler-handle]')).toBeNull();

    element.interactive = true;
    await element.updateComplete;
    expect(element.hasAttribute('interactive')).toBe(true);
    const start = element.shadowRoot?.querySelector<HTMLElement>('[part="handle-start"]');
    const end = element.shadowRoot?.querySelector<HTMLElement>('[part="handle-end"]');
    expect(start?.dataset.schedulerHandle).toBe('start');
    expect(end?.dataset.schedulerHandle).toBe('end');
    expect(start?.getAttribute('aria-hidden')).toBe('true');
    expect(end?.getAttribute('aria-hidden')).toBe('true');
  });

  it('localizes status and all-day labels, and composes custom default content', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    const element = createEvent({
      locale: '',
      event: {
        id: 'all-day',
        title: 'Conference',
        start: '2026-12-21',
        end: '2026-12-22',
        allDay: true,
        status: 'cancelled',
      },
    });
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="time"]')?.textContent).toBe('Todo el día');
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Cancelada',
    );

    const custom = document.createElement('strong');
    custom.textContent = 'Annual conference';
    element.append(custom);
    await element.updateComplete;
    const titleSlot = element.shadowRoot?.querySelector<HTMLSlotElement>('[part="title"] slot');
    expect(titleSlot?.assignedElements()[0]).toBe(custom);
  });

  it('applies valid colors, rejects unsafe colors and handles missing or malformed data', async () => {
    const element = createEvent({
      event: { ...event, color: 'var(--lm-color-accent)' },
    });
    await element.updateComplete;
    expect(
      element.shadowRoot?.querySelector<HTMLElement>('[part="base"]')?.getAttribute('style'),
    ).toContain('--lm-scheduler-event-custom: var(--lm-color-accent)');

    element.event = { ...event, color: 'red; color: blue' };
    await element.updateComplete;
    expect(
      element.shadowRoot?.querySelector<HTMLElement>('[part="base"]')?.getAttribute('style'),
    ).toBeNull();

    element.event = { ...event, start: 'bad', end: 'also-bad' };
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="title"]')?.textContent).toBe('Consultation');
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Tentative',
    );
    expect(element.shadowRoot?.querySelector('[part="time"]')).toBeNull();

    element.event = null;
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"][data-empty]')).not.toBeNull();
  });
});
