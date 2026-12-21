import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean } from '@test-utils/axe';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { resetViewport, setViewport } from '@test-utils/viewport';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import '@lumbre-ui/components/scheduler';
import type { LmScheduler } from './scheduler.js';
import { schedulerStyles } from './scheduler.styles.js';
import type { SchedulerDateChangeDetail } from './scheduler-types.js';

const events = [
  {
    id: 'morning',
    title: 'Morning consultation',
    start: '2026-12-20T09:00:00Z',
    end: '2026-12-20T10:00:00Z',
    resourceId: 'room-a',
    status: 'confirmed' as const,
    tone: 'success' as const,
  },
  {
    id: 'later',
    title: 'Afternoon review',
    start: '2026-12-20T15:00:00Z',
    end: '2026-12-20T16:00:00Z',
    resourceId: 'room-b',
    status: 'tentative' as const,
  },
  {
    id: 'conference',
    title: 'Conference',
    start: '2026-12-21',
    end: '2026-12-23',
    allDay: true,
    resourceId: 'room-a',
  },
];

const resources = [
  { id: 'room-a', title: 'Room A' },
  { id: 'room-b', title: 'Room B' },
];

async function settleAnimations(): Promise<void> {
  await Promise.all(
    document.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
  );
}

function createScheduler(overrides: Partial<LmScheduler> = {}): LmScheduler {
  const main = document.createElement('main');
  const scheduler = document.createElement('lm-scheduler') as LmScheduler;
  scheduler.locale = 'en-US';
  scheduler.timeZone = 'UTC';
  scheduler.date = '2026-12-20';
  scheduler.label = 'Team schedule';
  scheduler.events = events;
  scheduler.resources = resources;
  Object.assign(scheduler, overrides);
  main.append(scheduler);
  document.body.append(main);
  return scheduler;
}

afterEach(async () => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-lm-theme');
  document.documentElement.removeAttribute('dir');
  resetViewport();
  await configureLumbreLocalization({ locale: 'en' });
});

describe('lm-scheduler in the browser', () => {
  it('has no axe violations in light and dark themes across views', async () => {
    const scheduler = createScheduler();
    await scheduler.updateComplete;

    for (const view of ['week', 'agenda', 'month'] as const) {
      scheduler.view = view;
      await scheduler.updateComplete;
      for (const theme of ['light', 'dark'] as const) {
        document.documentElement.dataset.lmTheme = theme;
        await settleAnimations();
        await expectAxeClean();
      }
    }
  });

  it('switches views and navigates with the header controls', async () => {
    const scheduler = createScheduler();
    await scheduler.updateComplete;

    const dateChanges: SchedulerDateChangeDetail[] = [];
    scheduler.addEventListener('lm-scheduler-date-change', (event) => {
      dateChanges.push((event as CustomEvent<SchedulerDateChangeDetail>).detail);
    });

    await userEvent.click(
      scheduler.shadowRoot?.querySelector<HTMLElement>(
        '[data-scheduler-view="month"]',
      ) as HTMLElement,
    );
    await scheduler.updateComplete;
    expect(scheduler.resolvedView).toBe('month');
    expect(scheduler.shadowRoot?.querySelectorAll('[part="month-day"]')).toHaveLength(42);

    await userEvent.click(
      scheduler.shadowRoot?.querySelector<HTMLElement>('[part="next"]') as HTMLElement,
    );
    await scheduler.updateComplete;
    expect(scheduler.date).toBe('2027-01-20');
    expect(dateChanges.at(-1)).toMatchObject({ date: '2027-01-20', source: 'next' });

    await userEvent.click(
      scheduler.shadowRoot?.querySelector<HTMLElement>('[part="previous"]') as HTMLElement,
    );
    await scheduler.updateComplete;
    expect(scheduler.date).toBe('2026-12-20');

    await userEvent.click(
      scheduler.shadowRoot?.querySelector<HTMLElement>('[part="today"]') as HTMLElement,
    );
    await scheduler.updateComplete;
    expect(dateChanges.at(-1)?.source).toBe('today');
  });

  it('applies the initial scroll hour in day and week views', async () => {
    const scheduler = createScheduler({ view: 'week', scrollHour: 8, slotMinutes: 30 });
    await scheduler.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));

    const scroll = scheduler.shadowRoot?.querySelector<HTMLElement>('[data-scroll]');
    const body = scheduler.shadowRoot?.querySelector<HTMLElement>('.day-body');
    expect(scroll).not.toBeNull();
    expect(body).not.toBeNull();
    expect(scroll?.scrollHeight).toBeGreaterThan(scroll?.clientHeight ?? 0);
    expect(scroll?.scrollTop ?? 0).toBeGreaterThan(100);
    expect(scroll?.scrollTop ?? 0).toBeCloseTo((8 * 60 * (body?.scrollHeight ?? 0)) / 1440, 0);

    scheduler.scrollHour = 0;
    await scheduler.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(scroll?.scrollTop).toBe(0);
  });

  it('shows the current-time marker for today and hides it when disabled', async () => {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const scheduler = createScheduler({ view: 'day', date: today, timeZone: 'UTC' });
    await scheduler.updateComplete;

    const marker = scheduler.shadowRoot?.querySelector<HTMLElement>('[part="now"]');
    expect(marker).not.toBeNull();
    expect(
      Number.parseFloat(marker?.style.getPropertyValue('inset-block-start') ?? ''),
    ).toBeGreaterThanOrEqual(0);
    expect(
      scheduler.shadowRoot?.querySelector('[part="day-header"]')?.getAttribute('aria-current'),
    ).toBe('date');

    scheduler.showCurrentTime = false;
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelector('[part="now"]')).toBeNull();
  });

  it('supports keyboard view switching and focuses events', async () => {
    const scheduler = createScheduler({ view: 'week' });
    await scheduler.updateComplete;

    const weekButton = scheduler.shadowRoot?.querySelector<HTMLButtonElement>(
      '[data-scheduler-view="week"]',
    );
    weekButton?.focus();
    await userEvent.keyboard('{ArrowRight}');
    await scheduler.updateComplete;

    expect(scheduler.resolvedView).toBe('month');
    expect(
      scheduler.shadowRoot?.querySelector<HTMLButtonElement>('[data-scheduler-view="month"]')
        ?.tabIndex,
    ).toBe(0);

    scheduler.view = 'day';
    await scheduler.updateComplete;
    expect(scheduler.focusEvent('morning')).toBe(true);
    expect(scheduler.shadowRoot?.querySelector('[data-event-id="morning"]')).not.toBeNull();
    expect(scheduler.focusEvent('missing')).toBe(false);
  });

  it('localizes, mirrors in RTL and reflows on mobile and narrow containers', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    document.documentElement.dir = 'rtl';
    setViewport('mobile');
    const scheduler = createScheduler({
      locale: '',
      label: '',
      view: 'agenda',
      date: '2026-12-21',
      timeZone: 'UTC',
    });
    scheduler.style.inlineSize = '320px';
    await scheduler.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await scheduler.updateComplete;

    expect(scheduler.matches(':dir(rtl)')).toBe(true);
    expect(
      scheduler.shadowRoot?.querySelector('[part="previous"]')?.getAttribute('aria-label'),
    ).toBe('Anterior');
    expect(scheduler.shadowRoot?.querySelector('[part="today"]')?.textContent).toContain('Hoy');
    expect(scheduler.shadowRoot?.querySelector('[part="next"]')?.getAttribute('aria-label')).toBe(
      'Siguiente',
    );
    expect(scheduler.shadowRoot?.querySelector('[role="region"]')?.getAttribute('aria-label')).toBe(
      'Planificador',
    );
    expect(scheduler.shadowRoot?.querySelector('[part="view-button"]')?.textContent).toContain(
      'Día',
    );
    const headers = [
      ...(scheduler.shadowRoot?.querySelectorAll('[part="agenda"] thead th') ?? []),
    ].map((cell) => cell.textContent?.trim());
    expect(headers).toEqual(['Fecha', 'Hora', 'Evento', 'Recurso', 'Estado']);
    expect(scheduler.shadowRoot?.querySelector('[part="agenda"]')?.textContent).toContain(
      'Todo el día',
    );
    expect(scheduler.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth + 1);
    await expectAxeClean();

    scheduler.view = 'week';
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelector('.header')).not.toBeNull();
    expect(scheduler.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth + 1);
    await expectAxeClean();
  });

  it('keeps layout tokens, container queries and reduced-motion/forced-colors rules', () => {
    const styles = schedulerStyles.cssText;
    expect(styles).toContain('container-type: inline-size');
    expect(styles).toContain('@container');
    expect(styles).toContain(":host([data-viewport='mobile'])");
    expect(styles).toContain('prefers-reduced-motion: no-preference');
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('CanvasText');
    expect(styles).toContain('Highlight');
    expect(styles).not.toContain('window.innerWidth');
    expect(styles).not.toContain('@media (max-width');
  });
  it('renders resource lanes, slots and all-day rows with pieces and stays axe clean', async () => {
    const scheduler = createScheduler({
      view: 'week',
      date: '2026-12-20',
      cues: true,
      slots: [
        {
          id: 'slot-a',
          start: '2026-12-20T09:00:00Z',
          end: '2026-12-20T09:30:00Z',
          resourceId: 'room-a',
          status: 'available',
        },
        {
          id: 'slot-b',
          start: '2026-12-20T10:00:00Z',
          end: '2026-12-20T10:30:00Z',
          resourceId: 'room-b',
          status: 'unavailable',
          title: 'Maintenance',
        },
      ],
    });
    await scheduler.updateComplete;
    const main = scheduler.parentElement;
    const lanes = [
      ...(scheduler.shadowRoot?.querySelectorAll<HTMLElement>('lm-scheduler-resource') ?? []),
    ];
    expect(lanes.length).toBe(14);
    expect(scheduler.shadowRoot?.querySelectorAll('lm-scheduler-slot[data-slot-id]')).toHaveLength(
      2,
    );
    expect(
      scheduler.shadowRoot?.querySelectorAll('lm-scheduler-event[part="event"]').length,
    ).toBeGreaterThanOrEqual(3);
    expect(scheduler.shadowRoot?.querySelector('.all-day-rows')).not.toBeNull();
    expect(scheduler.shadowRoot?.querySelector('.month-all-day-rows')).toBeNull();

    const slotPiece = scheduler.shadowRoot?.querySelector<
      HTMLElement & { updateComplete: Promise<unknown> }
    >('lm-scheduler-slot[data-slot-id="slot-b"]');
    await slotPiece?.updateComplete;
    expect(slotPiece?.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Unavailable',
    );
    expect(slotPiece?.shadowRoot?.querySelector('[part="base"]')?.hasAttribute('data-cues')).toBe(
      true,
    );
    expect(scheduler.focusSlot('slot-a')).toBe(true);
    expect(scheduler.focusEvent('morning')).toBe(true);

    const eventPiece = scheduler.shadowRoot?.querySelector<
      HTMLElement & { updateComplete: Promise<unknown> }
    >('lm-scheduler-event[data-event-id="morning"]');
    await eventPiece?.updateComplete;
    const eventBase = eventPiece?.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    if (!eventBase) throw new Error('Missing event piece base');
    document.documentElement.dataset.lmTheme = 'light';
    await scheduler.updateComplete;
    await settleAnimations();
    const light = getComputedStyle(eventBase).backgroundColor;
    document.documentElement.dataset.lmTheme = 'dark';
    await scheduler.updateComplete;
    await settleAnimations();
    const dark = getComputedStyle(eventBase).backgroundColor;
    expect(dark).not.toBe(light);

    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await settleAnimations();
      await expectAxeClean();
    }

    scheduler.view = 'month';
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelectorAll('[part="month-day"]')).toHaveLength(42);
    expect(
      scheduler.shadowRoot?.querySelector('[part="month-day"] [part="month-all-day-rows"]'),
    ).not.toBeNull();
    await expectAxeClean();
    expect(main).not.toBeNull();
  });

  it('mirrors resource lanes in RTL and keeps mobile week lanes within the viewport', async () => {
    document.documentElement.dir = 'rtl';
    setViewport('mobile');
    const scheduler = createScheduler({
      view: 'week',
      date: '2026-12-20',
      timeZone: 'UTC',
      locale: 'en-US',
      resources,
      events,
      slots: [
        {
          id: 'slot-a',
          start: '2026-12-20T09:00:00Z',
          end: '2026-12-20T09:30:00Z',
          resourceId: 'room-a',
          status: 'pending',
        },
      ],
    });
    scheduler.style.inlineSize = '320px';
    await scheduler.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await scheduler.updateComplete;

    const lanes = scheduler.shadowRoot?.querySelector<HTMLElement>('.day-lanes');
    expect(lanes).not.toBeNull();
    expect(getComputedStyle(lanes as HTMLElement).direction).toBe('rtl');
    const scroll = scheduler.shadowRoot?.querySelector<HTMLElement>('.scroll');
    expect(scroll?.scrollWidth ?? 0).toBeGreaterThan(scroll?.clientWidth ?? 0);
    expect(scheduler.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth + 1);
    expect(scheduler.shadowRoot?.querySelector('[part="resource"]')).not.toBeNull();
    expect(scheduler.shadowRoot?.querySelector('[part="slot"]')).not.toBeNull();
    await expectAxeClean();
  });
});
