import { afterEach, describe, expect, it, vi } from 'vitest';
import { todayInTimeZone } from './scheduler-date.js';
import { LmScheduler } from './scheduler.js';
import type {
  SchedulerDateChangeDetail,
  SchedulerEvent,
  SchedulerViewChangeDetail,
} from './scheduler-types.js';

function createScheduler(overrides: Partial<LmScheduler> = {}): LmScheduler {
  const scheduler = document.createElement('lm-scheduler') as LmScheduler;
  scheduler.locale = 'en-US';
  scheduler.timeZone = 'UTC';
  scheduler.date = '2026-12-20';
  Object.assign(scheduler, overrides);
  document.body.append(scheduler);
  return scheduler;
}

const events: SchedulerEvent[] = [
  {
    id: 'later',
    title: 'Afternoon review',
    start: '2026-12-20T15:00:00Z',
    end: '2026-12-20T16:00:00Z',
    resourceId: 'room-b',
    status: 'tentative',
  },
  {
    id: 'morning',
    title: 'Morning consultation',
    start: '2026-12-20T09:00:00Z',
    end: '2026-12-20T10:00:00Z',
    resourceId: 'room-a',
    status: 'confirmed',
    tone: 'success',
  },
  {
    id: 'all-day',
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

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-scheduler container and controlled state', () => {
  it('registers the element and renders the default week view', async () => {
    expect(customElements.get('lm-scheduler')).toBe(LmScheduler);
    const scheduler = createScheduler();
    await scheduler.updateComplete;

    expect(scheduler.resolvedView).toBe('week');
    expect(scheduler.resolvedTimeZone).toBe('UTC');
    expect(scheduler.resolvedLocale).toBe('en-US');
    expect(scheduler.visibleRange).toEqual({ start: '2026-12-20', end: '2026-12-26' });
    expect(scheduler.shadowRoot?.querySelector('[role="region"]')?.getAttribute('aria-label')).toBe(
      'Scheduler',
    );
    expect(scheduler.shadowRoot?.querySelectorAll('[part="day-header"]')).toHaveLength(7);
    expect(scheduler.shadowRoot?.querySelectorAll('[part="view-button"]')).toHaveLength(4);
    expect(
      scheduler.shadowRoot?.querySelectorAll('[part="view-button"][aria-pressed="true"]'),
    ).toHaveLength(1);
    expect(
      scheduler.shadowRoot?.querySelector('[part="view-button"][aria-pressed="true"]')?.textContent,
    ).toContain('Week');
    expect(scheduler.shadowRoot?.querySelectorAll('.axis-slot')).toHaveLength(48);
    expect(scheduler.shadowRoot?.querySelector('[part="all-day"]')).not.toBeNull();
    expect(scheduler.shadowRoot?.querySelector('[part="time-axis"]')).not.toBeNull();
    expect(scheduler.shadowRoot?.querySelector('[part="time-grid"]')).not.toBeNull();
  });

  it('normalizes controlled view, range, time zone, views and slot settings', async () => {
    const scheduler = createScheduler({
      view: 'month',
      date: '2026-12-20',
      range: { start: '2026-12-25', end: '2026-12-21' },
      timeZone: 'Mars/Olympus',
      views: ['week', 'month', 'week', 'invalid' as never],
      slotMinutes: 45,
      scrollHour: 99,
    });
    await scheduler.updateComplete;

    expect(scheduler.visibleRange).toEqual({ start: '2026-12-21', end: '2026-12-25' });
    expect(scheduler.range).toEqual({ start: '2026-12-21', end: '2026-12-25' });
    expect(scheduler.resolvedView).toBe('month');
    expect(scheduler.shadowRoot?.querySelectorAll('[part="view-button"]')).toHaveLength(2);
    expect(scheduler.resolvedTimeZone).not.toBe('Mars/Olympus');
    expect(scheduler.resolvedTimeZone.length).toBeGreaterThan(0);
    expect(scheduler.shadowRoot?.querySelectorAll('[part="month-day"]')).toHaveLength(42);

    scheduler.view = 'week';
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelectorAll('.axis-slot')).toHaveLength(32);
  });

  it('falls back to an enabled view and reports invalid ranges', async () => {
    const scheduler = createScheduler({
      view: 'day',
      views: ['month', 'week'],
      date: '2026-01-31',
      range: { start: 'bad', end: '2026-01-31' },
    });
    await scheduler.updateComplete;

    expect(scheduler.resolvedView).toBe('month');
    expect(scheduler.view).toBe('month');
    expect(scheduler.range).toBeNull();
    expect(scheduler.visibleRange).toEqual({ start: '2026-01-01', end: '2026-01-31' });

    const noViews = createScheduler({ view: 'day', views: [] });
    await noViews.updateComplete;
    expect(noViews.resolvedView).toBe('week');
    expect(noViews.shadowRoot?.querySelectorAll('[part="view-button"]')).toHaveLength(1);

    const dense = createScheduler({ view: 'week', date: '2026-12-20' });
    dense.views = [];
    await dense.updateComplete;
    expect(dense.resolvedView).toBe('week');
  });

  it('keeps the active date when the time zone changes and rejects invalid dates', async () => {
    const scheduler = createScheduler({ date: '2026-12-20', timeZone: 'Europe/Madrid' });
    await scheduler.updateComplete;
    expect(scheduler.date).toBe('2026-12-20');
    scheduler.timeZone = 'America/New_York';
    await scheduler.updateComplete;
    expect(scheduler.resolvedTimeZone).toBe('America/New_York');
    expect(scheduler.visibleRange).toEqual({ start: '2026-12-20', end: '2026-12-26' });

    scheduler.date = 'bad-date';
    await scheduler.updateComplete;
    expect(scheduler.date).toBe(todayInTimeZone('America/New_York'));
  });

  it('resolves locale first day of week and allows an explicit override', async () => {
    const scheduler = createScheduler({
      date: '2026-12-20',
      locale: 'en-US',
      firstDayOfWeek: 1,
    });
    await scheduler.updateComplete;
    expect(scheduler.visibleRange).toEqual({ start: '2026-12-14', end: '2026-12-20' });

    scheduler.firstDayOfWeek = 0;
    await scheduler.updateComplete;
    expect(scheduler.visibleRange).toEqual({ start: '2026-12-20', end: '2026-12-26' });

    scheduler.firstDayOfWeek = undefined;
    await scheduler.updateComplete;
    expect(scheduler.visibleRange).toEqual({ start: '2026-12-20', end: '2026-12-26' });
  });
});

describe('lm-scheduler navigation and events', () => {
  it('navigates previous, today and next and emits date changes', async () => {
    const scheduler = createScheduler();
    await scheduler.updateComplete;
    const changes: SchedulerDateChangeDetail[] = [];
    scheduler.addEventListener('lm-scheduler-date-change', (event) => {
      changes.push((event as CustomEvent<SchedulerDateChangeDetail>).detail);
    });

    scheduler.previous();
    await scheduler.updateComplete;
    expect(scheduler.date).toBe('2026-12-13');
    expect(scheduler.visibleRange).toEqual({ start: '2026-12-13', end: '2026-12-19' });
    expect(changes.at(-1)).toEqual({
      date: '2026-12-13',
      range: { start: '2026-12-13', end: '2026-12-19' },
      view: 'week',
      source: 'previous',
    });

    scheduler.next();
    await scheduler.updateComplete;
    expect(scheduler.date).toBe('2026-12-20');
    expect(changes.at(-1)?.source).toBe('next');

    const today = todayInTimeZone('UTC');
    scheduler.today();
    await scheduler.updateComplete;
    expect(scheduler.date).toBe(today);
    expect(changes.at(-1)).toMatchObject({ date: today, source: 'today', view: 'week' });
  });

  it('shifts an explicit range with navigation and goToDate', async () => {
    const scheduler = createScheduler({
      date: '2026-12-21',
      range: { start: '2026-12-20', end: '2026-12-22' },
    });
    await scheduler.updateComplete;
    const changes: SchedulerDateChangeDetail[] = [];
    scheduler.addEventListener('lm-scheduler-date-change', (event) => {
      changes.push((event as CustomEvent<SchedulerDateChangeDetail>).detail);
    });

    scheduler.next();
    await scheduler.updateComplete;
    expect(scheduler.date).toBe('2026-12-24');
    expect(scheduler.range).toEqual({ start: '2026-12-23', end: '2026-12-25' });
    expect(changes.at(-1)?.range).toEqual({ start: '2026-12-23', end: '2026-12-25' });

    scheduler.previous();
    await scheduler.updateComplete;
    expect(scheduler.date).toBe('2026-12-21');
    expect(scheduler.range).toEqual({ start: '2026-12-20', end: '2026-12-22' });

    expect(scheduler.goToDate('2026-12-28')).toBe(true);
    await scheduler.updateComplete;
    expect(scheduler.date).toBe('2026-12-28');
    expect(scheduler.range).toEqual({ start: '2026-12-27', end: '2026-12-29' });
    expect(changes.at(-1)?.source).toBe('api');
    expect(scheduler.goToDate('bad')).toBe(false);
    expect(scheduler.date).toBe('2026-12-28');
  });

  it('switches views from the header and methods with controlled events', async () => {
    const scheduler = createScheduler();
    await scheduler.updateComplete;
    const viewChanges: SchedulerViewChangeDetail[] = [];
    const dateChanges: SchedulerDateChangeDetail[] = [];
    scheduler.addEventListener('lm-scheduler-view-change', (event) => {
      viewChanges.push((event as CustomEvent<SchedulerViewChangeDetail>).detail);
    });
    scheduler.addEventListener('lm-scheduler-date-change', (event) => {
      dateChanges.push((event as CustomEvent<SchedulerDateChangeDetail>).detail);
    });

    const monthButton = scheduler.shadowRoot?.querySelector<HTMLButtonElement>(
      '[data-scheduler-view="month"]',
    );
    monthButton?.click();
    await scheduler.updateComplete;

    expect(scheduler.view).toBe('month');
    expect(viewChanges.at(-1)).toEqual({ view: 'month', previous: 'week' });
    expect(dateChanges.at(-1)).toMatchObject({
      date: '2026-12-20',
      range: { start: '2026-12-01', end: '2026-12-31' },
      view: 'month',
      source: 'view',
    });
    expect(scheduler.shadowRoot?.querySelectorAll('[part="month-day"]')).toHaveLength(42);

    expect(scheduler.setView('agenda')).toBe(true);
    await scheduler.updateComplete;
    expect(scheduler.resolvedView).toBe('agenda');
    expect(viewChanges.at(-1)).toEqual({ view: 'agenda', previous: 'month' });

    scheduler.views = ['day', 'month'];
    scheduler.view = 'day';
    await scheduler.updateComplete;
    expect(scheduler.setView('agenda')).toBe(false);
    expect(scheduler.setView('day')).toBe(true);
    expect(scheduler.resolvedView).toBe('day');
    expect(scheduler.shadowRoot?.querySelectorAll('[part="day-header"]')).toHaveLength(1);
  });

  it('does not emit user events for programmatic property updates', async () => {
    const scheduler = createScheduler();
    await scheduler.updateComplete;
    const dateListener = vi.fn();
    const viewListener = vi.fn();
    scheduler.addEventListener('lm-scheduler-date-change', dateListener);
    scheduler.addEventListener('lm-scheduler-view-change', viewListener);

    scheduler.date = '2026-12-21';
    scheduler.range = { start: '2026-12-21', end: '2026-12-23' };
    scheduler.view = 'month';
    scheduler.timeZone = 'Europe/Madrid';
    scheduler.views = ['month', 'agenda'];
    await scheduler.updateComplete;

    expect(dateListener).not.toHaveBeenCalled();
    expect(viewListener).not.toHaveBeenCalled();
    expect(scheduler.visibleRange).toEqual({ start: '2026-12-21', end: '2026-12-23' });
    expect(scheduler.resolvedView).toBe('month');
  });

  it('moves between view buttons with arrow, Home and End keys', async () => {
    const scheduler = createScheduler({ view: 'week' });
    await scheduler.updateComplete;
    const change = vi.fn();
    scheduler.addEventListener('lm-scheduler-view-change', change);

    const activeButton = scheduler.shadowRoot?.querySelector<HTMLButtonElement>(
      '[data-scheduler-view="week"]',
    );
    activeButton?.focus();
    activeButton?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
    );
    await scheduler.updateComplete;
    await Promise.resolve();

    expect(scheduler.resolvedView).toBe('month');
    expect(change).toHaveBeenCalledTimes(1);
    expect(
      scheduler.shadowRoot?.querySelector<HTMLButtonElement>('[data-scheduler-view="month"]')
        ?.tabIndex,
    ).toBe(0);

    const monthButton = scheduler.shadowRoot?.querySelector<HTMLButtonElement>(
      '[data-scheduler-view="month"]',
    );
    monthButton?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Home',
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
    );
    await scheduler.updateComplete;
    expect(scheduler.resolvedView).toBe('day');

    const dayButton = scheduler.shadowRoot?.querySelector<HTMLButtonElement>(
      '[data-scheduler-view="day"]',
    );
    dayButton?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'End',
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
    );
    await scheduler.updateComplete;
    expect(scheduler.resolvedView).toBe('agenda');
  });
});

describe('lm-scheduler views, agenda and events', () => {
  it('renders day, week and month modes with controlled events', async () => {
    const scheduler = createScheduler({ events, resources, view: 'day', date: '2026-12-20' });
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelectorAll('[part="day-header"]')).toHaveLength(1);
    expect(scheduler.shadowRoot?.querySelectorAll('[part="event"]')).toHaveLength(2);

    scheduler.view = 'week';
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelectorAll('[part="day-header"]')).toHaveLength(7);
    expect(
      scheduler.shadowRoot?.querySelector('[part="event"][data-event-id="morning"]'),
    ).not.toBeNull();
    expect(scheduler.shadowRoot?.querySelector('.all-day-chip')).not.toBeNull();
    expect(scheduler.events).toBe(events);

    scheduler.view = 'month';
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelectorAll('[part="month-day"]')).toHaveLength(42);
    expect(
      scheduler.shadowRoot?.querySelector('[part="month-day"][data-date="2026-12-20"]'),
    ).not.toBeNull();
    expect(
      scheduler.shadowRoot?.querySelector(
        '[part="month-day"][data-date="2026-12-21"] [part="event"]',
      ),
    ).not.toBeNull();
  });

  it('renders the semantic agenda table sorted by local start', async () => {
    const scheduler = createScheduler({
      events,
      resources,
      view: 'agenda',
      date: '2026-12-20',
    });
    await scheduler.updateComplete;

    const table = scheduler.shadowRoot?.querySelector<HTMLTableElement>('table[part="agenda"]');
    expect(table).not.toBeNull();

    const rows = [...(table?.querySelectorAll('tbody tr') ?? [])];
    expect(rows.map((row) => row.getAttribute('data-event-id'))).toEqual([
      'morning',
      'later',
      'all-day',
    ]);
    expect(rows[0]?.textContent).toContain('Morning consultation');
    expect(rows[0]?.textContent).toContain('Room A');
    expect(rows[0]?.textContent).toContain('Confirmed');
    expect(rows[1]?.textContent).toContain('Tentative');
    expect(rows[2]?.textContent).toContain('All day');
    expect(rows[2]?.textContent).toContain('Conference');

    const headers = [...(table?.querySelectorAll('thead th') ?? [])].map((cell) =>
      cell.textContent?.trim(),
    );
    expect(headers).toEqual(['Date', 'Time', 'Event', 'Resource', 'Status']);
  });

  it('staggers overlapping events when overlapStrategy is stack', async () => {
    const scheduler = createScheduler({
      view: 'day',
      date: '2026-12-20',
      overlapStrategy: 'stack',
      events: [
        {
          id: 'first',
          title: 'First',
          start: '2026-12-20T09:00:00Z',
          end: '2026-12-20T11:00:00Z',
        },
        {
          id: 'second',
          title: 'Second',
          start: '2026-12-20T09:00:00Z',
          end: '2026-12-20T11:00:00Z',
        },
      ],
    });
    await scheduler.updateComplete;

    const first = scheduler.shadowRoot?.querySelector<HTMLElement>('[data-event-id="first"]');
    const second = scheduler.shadowRoot?.querySelector<HTMLElement>('[data-event-id="second"]');
    const firstStyle = first?.getAttribute('style') ?? '';
    const secondStyle = second?.getAttribute('style') ?? '';
    expect(firstStyle).toContain('inset-inline-start: calc(0% + 0px)');
    expect(firstStyle).not.toContain('--lm-scheduler-event-stack-offset');
    expect(secondStyle).toContain(
      'inset-inline-start: calc(0% + 1 * var(--lm-scheduler-event-stack-offset, 0.5rem))',
    );
    expect(secondStyle).toContain(
      'inline-size: calc(100% - 1 * var(--lm-scheduler-event-stack-offset, 0.5rem))',
    );
    expect(secondStyle).toContain('z-index: 2');
  });

  it('sorts agenda entries by local date and start time across time zones', async () => {
    const madrid = createScheduler({
      view: 'agenda',
      date: '2026-12-21',
      timeZone: 'Europe/Madrid',
      events: [
        {
          id: 'madrid-timed',
          title: 'Madrid late',
          start: '2026-12-20T23:30:00Z',
          end: '2026-12-21T00:30:00Z',
        },
        {
          id: 'madrid-all-day',
          title: 'Madrid all day',
          start: '2026-12-21',
          end: '2026-12-22',
          allDay: true,
        },
      ],
    });
    await madrid.updateComplete;
    expect(
      [...(madrid.shadowRoot?.querySelectorAll('[part="agenda-row"]') ?? [])].map((row) =>
        row.getAttribute('data-event-id'),
      ),
    ).toEqual(['madrid-all-day', 'madrid-timed']);

    const newYork = createScheduler({
      view: 'agenda',
      date: '2026-12-21',
      timeZone: 'America/New_York',
      events: [
        {
          id: 'ny-all-day',
          title: 'NY all day',
          start: '2026-12-21',
          end: '2026-12-22',
          allDay: true,
        },
        {
          id: 'ny-timed',
          title: 'NY evening',
          start: '2026-12-21T01:00:00Z',
          end: '2026-12-21T02:00:00Z',
        },
      ],
    });
    await newYork.updateComplete;
    expect(
      [...(newYork.shadowRoot?.querySelectorAll('[part="agenda-row"]') ?? [])].map((row) =>
        row.getAttribute('data-event-id'),
      ),
    ).toEqual(['ny-timed', 'ny-all-day']);
  });

  it('uses the view time zone for agenda dates and respects the visible range', async () => {
    const scheduler = createScheduler({
      events: [
        {
          id: 'late-utc',
          title: 'Late UTC event',
          start: '2026-12-20T23:30:00Z',
          end: '2026-12-21T00:30:00Z',
        },
        {
          id: 'next-week',
          title: 'Next week',
          start: '2026-12-28T09:00:00Z',
          end: '2026-12-28T10:00:00Z',
        },
      ],
      timeZone: 'Europe/Madrid',
      view: 'agenda',
      date: '2026-12-21',
    });
    await scheduler.updateComplete;

    const rows = [...(scheduler.shadowRoot?.querySelectorAll('[part="agenda-row"]') ?? [])];
    expect(rows).toHaveLength(1);
    expect(rows[0]?.textContent).toContain('Late UTC event');
    expect(rows[0]?.textContent).toContain('Dec 21');
    expect(rows[0]?.textContent).not.toContain('Next week');
  });

  it('renders an empty agenda state and uses the empty slot', async () => {
    const scheduler = createScheduler({ view: 'agenda', events: [], date: '2026-12-20' });
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelector('[part="agenda-empty"]')?.textContent).toContain(
      'No events',
    );
    expect(scheduler.shadowRoot?.querySelector('[part="agenda"]')).toBeNull();

    const custom = document.createElement('p');
    custom.slot = 'empty';
    custom.textContent = 'Nothing booked';
    scheduler.append(custom);
    await scheduler.updateComplete;
    const slot = scheduler.shadowRoot?.querySelector<HTMLSlotElement>('[part="agenda-empty"] slot');
    expect(slot?.assignedElements()[0]?.textContent).toBe('Nothing booked');
  });

  it('skips malformed events without mutating controlled data', async () => {
    const malformed: SchedulerEvent = {
      id: 'bad',
      title: 'Broken',
      start: 'not-a-date',
      end: 'also-bad',
    };
    const source = [...events, malformed];
    const copy = JSON.parse(JSON.stringify(source));
    const scheduler = createScheduler({ events: source, view: 'agenda' });
    await scheduler.updateComplete;

    expect(scheduler.shadowRoot?.querySelectorAll('[part="agenda-row"]')).toHaveLength(3);
    expect(source).toEqual(copy);
    expect(scheduler.events).toBe(source);
  });

  it('highlights today and renders the current-time marker when enabled', async () => {
    const today = todayInTimeZone('UTC');
    const scheduler = createScheduler({
      view: 'day',
      date: today,
      timeZone: 'UTC',
      showCurrentTime: true,
    });
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelector('[part="now"]')).not.toBeNull();
    expect(
      scheduler.shadowRoot?.querySelector('[part="day-header"]')?.getAttribute('aria-current'),
    ).toBe('date');

    scheduler.showCurrentTime = false;
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelector('[part="now"]')).toBeNull();
  });

  it('supports custom header/toolbar slots and a custom label', async () => {
    const scheduler = createScheduler({ label: 'Team calendar', date: '2026-12-20' });
    const header = document.createElement('span');
    header.slot = 'header';
    header.textContent = 'December plan';
    const tool = document.createElement('button');
    tool.slot = 'toolbar';
    tool.textContent = 'Filter';
    scheduler.append(header, tool);
    await scheduler.updateComplete;

    const headerSlot = scheduler.shadowRoot?.querySelector<HTMLSlotElement>('[part="title"] slot');
    expect(headerSlot?.assignedElements()[0]?.textContent).toBe('December plan');
    const toolbarSlot =
      scheduler.shadowRoot?.querySelector<HTMLSlotElement>('[part="toolbar"] slot');
    expect(toolbarSlot?.assignedElements()[0]?.textContent).toBe('Filter');
    expect(scheduler.shadowRoot?.querySelector('[role="region"]')?.getAttribute('aria-label')).toBe(
      'Team calendar',
    );
  });

  it('focuses rendered events by id and rejects unknown ids', async () => {
    const scheduler = createScheduler({ events, resources, view: 'day', date: '2026-12-20' });
    await scheduler.updateComplete;

    expect(scheduler.focusEvent('morning')).toBe(true);
    expect(scheduler.focusEvent('missing')).toBe(false);
    expect(scheduler.focusSlot('missing')).toBe(false);
  });
});
