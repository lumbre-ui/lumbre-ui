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
import type {
  SchedulerChangeDetail,
  SchedulerDateChangeDetail,
  SchedulerEvent,
  SchedulerOpenDetail,
  SchedulerSelectDetail,
  SchedulerSlot,
} from './scheduler-types.js';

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
  scheduler.style.setProperty('--lm-duration-fast', '0ms');
  main.append(scheduler);
  document.body.append(main);
  return scheduler;
}

function pointer(
  target: EventTarget,
  type: string,
  x: number,
  y: number,
  extra: PointerEventInit = {},
): PointerEvent {
  const event = new PointerEvent(type, {
    bubbles: true,
    composed: true,
    cancelable: true,
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    clientX: x,
    clientY: y,
    ...extra,
  });
  target.dispatchEvent(event);
  return event;
}

function keydown(target: EventTarget, key: string, init: KeyboardEventInit = {}): void {
  target.dispatchEvent(
    new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      composed: true,
      cancelable: true,
      ...init,
    }),
  );
}

function statusText(scheduler: LmScheduler): string {
  return scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent?.trim() ?? '';
}

async function settleScheduler(scheduler: LmScheduler): Promise<void> {
  await scheduler.updateComplete;
  const pieces = [
    ...(scheduler.shadowRoot?.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>(
      'lm-scheduler-event, lm-scheduler-slot',
    ) ?? []),
  ];
  await Promise.all(pieces.map((piece) => piece.updateComplete ?? Promise.resolve()));
  await scheduler.updateComplete;
}

function applyChange(current: SchedulerEvent[], detail: SchedulerChangeDetail): SchedulerEvent[] {
  if (!detail.event) return current;
  const id = detail.event.id;
  return current.map((item) =>
    item.id === id
      ? {
          ...item,
          start: detail.next.start,
          end: detail.next.end,
          resourceId: detail.next.resourceId,
        }
      : item,
  );
}

function minutesY(rect: DOMRect, minutes: number): number {
  return rect.top + (rect.height * minutes) / 1440;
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
        await expectAxeClean();
      }
    }
  });

  it('is axe clean with interactive selection and drag previews', async () => {
    const scheduler = createScheduler({
      interactive: true,
      view: 'week',
      date: '2026-12-20',
      scrollHour: 0,
      slots: [
        {
          id: 'slot-a',
          start: '2026-12-20T11:00:00Z',
          end: '2026-12-20T11:30:00Z',
          resourceId: 'room-a',
          status: 'available',
        },
      ],
    });
    await settleScheduler(scheduler);
    expect(scheduler.focusEvent('morning')).toBe(true);
    await userEvent.keyboard(' ');
    await settleScheduler(scheduler);
    expect(
      scheduler.shadowRoot
        ?.querySelector('lm-scheduler-event[data-event-id="morning"]')
        ?.hasAttribute('selected'),
    ).toBe(true);

    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await scheduler.updateComplete;
      await expectAxeClean();
    }

    const body = scheduler.shadowRoot?.querySelector<HTMLElement>(
      '.day-body[data-date="2026-12-20"][data-lane-index="0"]',
    );
    if (!body) throw new Error('Missing day body');
    const rect = body.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    pointer(body, 'pointerdown', x, minutesY(rect, 13 * 60));
    pointer(scheduler, 'pointermove', x, minutesY(rect, 14 * 60));
    await settleScheduler(scheduler);
    expect(
      scheduler.shadowRoot?.querySelector('[part="selection"][data-preview="active"]'),
    ).not.toBeNull();
    await expectAxeClean();
    pointer(scheduler, 'pointercancel', x, minutesY(rect, 14 * 60));
    await settleScheduler(scheduler);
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
    expect(styles).toContain('selection-preview');
    expect(styles).toContain('data-previewing');
    expect(styles).toContain('touch-action: none');
    expect(styles).toContain('data-selected');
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
    const light = getComputedStyle(eventBase).backgroundColor;
    document.documentElement.dataset.lmTheme = 'dark';
    await scheduler.updateComplete;
    const dark = getComputedStyle(eventBase).backgroundColor;
    expect(dark).not.toBe(light);

    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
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

  it('supports keyboard-only selection, move, resize, resource change and rejection', async () => {
    const scheduler = createScheduler({
      interactive: true,
      view: 'week',
      date: '2026-12-20',
      scrollHour: 0,
    });
    await settleScheduler(scheduler);
    let current: SchedulerEvent[] = events.map((item) => ({ ...item }));
    let rejectChange = false;
    let rejectOpen = false;
    scheduler.events = current;
    const selections: SchedulerSelectDetail[] = [];
    const opens: SchedulerOpenDetail[] = [];
    const changes: SchedulerChangeDetail[] = [];
    scheduler.addEventListener('lm-schedule-select', (event) => {
      selections.push((event as CustomEvent<SchedulerSelectDetail>).detail);
    });
    scheduler.addEventListener('lm-schedule-open', (event) => {
      opens.push((event as CustomEvent<SchedulerOpenDetail>).detail);
      if (rejectOpen) event.preventDefault();
    });
    scheduler.addEventListener('lm-schedule-change', (event) => {
      const detail = (event as CustomEvent<SchedulerChangeDetail>).detail;
      changes.push(detail);
      if (rejectChange) {
        event.preventDefault();
        return;
      }
      current = applyChange(current, detail);
      scheduler.events = current;
    });

    expect(scheduler.focusEvent('morning')).toBe(true);
    await userEvent.keyboard(' ');
    await settleScheduler(scheduler);
    expect(selections.at(-1)).toMatchObject({
      target: 'event',
      source: 'keyboard',
      event: { id: 'morning' },
    });
    const selectedHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-event[data-event-id="morning"]',
    );
    expect(selectedHost?.hasAttribute('selected')).toBe(true);
    expect(statusText(scheduler)).toContain('Selected: Morning consultation');

    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await settleScheduler(scheduler);
    expect(changes.at(-1)).toMatchObject({
      kind: 'move',
      source: 'keyboard',
      next: {
        start: '2026-12-20T09:15:00Z',
        end: '2026-12-20T10:15:00Z',
      },
    });
    expect(scheduler.events[0]).toMatchObject({
      start: '2026-12-20T09:15:00Z',
      end: '2026-12-20T10:15:00Z',
    });
    expect(statusText(scheduler)).toContain('Moved: Morning consultation');
    expect(scheduler.shadowRoot?.activeElement?.getAttribute('data-event-id')).toBe('morning');

    await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}');
    await settleScheduler(scheduler);
    expect(changes.at(-1)).toMatchObject({
      kind: 'resource',
      source: 'keyboard',
      next: { resourceId: 'room-b' },
    });
    expect(scheduler.events[0]?.resourceId).toBe('room-b');
    expect(statusText(scheduler)).toContain('Resource changed: Morning consultation');

    await userEvent.keyboard('{Alt>}{Shift>}{ArrowDown}{/Shift}{/Alt}');
    await settleScheduler(scheduler);
    expect(changes.at(-1)).toMatchObject({
      kind: 'resize',
      edge: 'end',
      source: 'keyboard',
      next: { end: '2026-12-20T10:30:00Z' },
    });
    expect(scheduler.events[0]?.end).toBe('2026-12-20T10:30:00Z');
    expect(statusText(scheduler)).toContain('Resized: Morning consultation');

    await userEvent.keyboard('{Alt>}{Shift>}{ArrowUp}{/Shift}{/Alt}');
    await settleScheduler(scheduler);
    expect(changes.at(-1)).toMatchObject({
      kind: 'resize',
      edge: 'start',
      source: 'keyboard',
      next: { start: '2026-12-20T09:00:00Z', end: '2026-12-20T10:30:00Z' },
    });
    expect(scheduler.events[0]?.start).toBe('2026-12-20T09:00:00Z');

    rejectChange = true;
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await settleScheduler(scheduler);
    expect(changes.at(-1)).toMatchObject({
      kind: 'move',
      source: 'keyboard',
      next: { start: '2026-12-20T09:15:00Z', end: '2026-12-20T10:45:00Z' },
    });
    expect(scheduler.events).toBe(current);
    expect(scheduler.events[0]?.start).toBe('2026-12-20T09:00:00Z');
    expect(statusText(scheduler)).toContain('Change rejected');
    expect(scheduler.shadowRoot?.activeElement?.getAttribute('data-event-id')).toBe('morning');

    rejectChange = false;
    await userEvent.keyboard('{Enter}');
    await settleScheduler(scheduler);
    expect(opens.at(-1)).toEqual({
      target: 'event',
      source: 'keyboard',
      event: scheduler.events[0],
    });
    expect(statusText(scheduler)).toContain('Editor requested: Morning consultation');

    rejectOpen = true;
    await userEvent.keyboard('{Enter}');
    await settleScheduler(scheduler);
    expect(opens).toHaveLength(2);
    expect(statusText(scheduler)).toContain('Open request rejected');

    await userEvent.keyboard('{PageDown}');
    await settleScheduler(scheduler);
    expect(scheduler.date).toBe('2026-12-27');
    expect(events[0]?.start).toBe('2026-12-20T09:00:00Z');
  });

  it('supports pointer move, resize, resource change, create, rejection and cancellation', async () => {
    const scheduler = createScheduler({
      interactive: true,
      view: 'week',
      date: '2026-12-20',
      scrollHour: 0,
    });
    await settleScheduler(scheduler);
    let current: SchedulerEvent[] = events.map((item) => ({ ...item }));
    let rejectChange = false;
    scheduler.events = current;
    const changes: SchedulerChangeDetail[] = [];
    scheduler.addEventListener('lm-schedule-change', (event) => {
      const detail = (event as CustomEvent<SchedulerChangeDetail>).detail;
      changes.push(detail);
      if (rejectChange) {
        event.preventDefault();
        return;
      }
      current = applyChange(current, detail);
      scheduler.events = current;
    });

    const bodyFor = (laneIndex: number): HTMLElement => {
      const body = scheduler.shadowRoot?.querySelector<HTMLElement>(
        `.day-body[data-date="2026-12-20"][data-lane-index="${laneIndex}"]`,
      );
      if (!body) throw new Error(`Missing day body ${laneIndex}`);
      return body;
    };
    const eventHost = (): HTMLElement => {
      const host = scheduler.shadowRoot?.querySelector<HTMLElement>(
        'lm-scheduler-event[data-event-id="morning"]',
      );
      if (!host) throw new Error('Missing morning event');
      return host;
    };

    const bodyA = bodyFor(0);
    const bodyB = bodyFor(1);
    const rectA = bodyA.getBoundingClientRect();
    const rectB = bodyB.getBoundingClientRect();
    expect(rectA.height).toBeGreaterThan(0);
    expect(rectB.width).toBeGreaterThan(0);

    const startY = minutesY(rectA, 9 * 60 + 30);
    const xA = rectA.left + rectA.width / 2;
    pointer(eventHost(), 'pointerdown', xA, startY);
    pointer(scheduler, 'pointermove', xA, minutesY(rectA, 9 * 60 + 45));
    await settleScheduler(scheduler);
    expect(
      scheduler.shadowRoot?.querySelector('[part="selection"][data-preview="active"]'),
    ).not.toBeNull();
    expect(eventHost().hasAttribute('data-previewing')).toBe(true);
    pointer(scheduler, 'pointerup', xA, minutesY(rectA, 9 * 60 + 45));
    await settleScheduler(scheduler);
    expect(changes.at(-1)).toMatchObject({
      kind: 'move',
      source: 'pointer',
      next: {
        start: '2026-12-20T09:15:00Z',
        end: '2026-12-20T10:15:00Z',
      },
    });
    expect(scheduler.events[0]).toMatchObject({
      start: '2026-12-20T09:15:00Z',
      end: '2026-12-20T10:15:00Z',
      resourceId: 'room-a',
    });
    expect(statusText(scheduler)).toContain('Moved: Morning consultation');
    expect(scheduler.shadowRoot?.activeElement?.getAttribute('data-event-id')).toBe('morning');

    let host = eventHost();
    await (host as HTMLElement & { updateComplete?: Promise<unknown> }).updateComplete;
    const handleEnd = host.shadowRoot?.querySelector<HTMLElement>('[data-scheduler-handle="end"]');
    if (!handleEnd) throw new Error('Missing end resize handle');
    const handleRect = handleEnd.getBoundingClientRect();
    const resizeX = handleRect.left + handleRect.width / 2;
    const resizeY = handleRect.top + handleRect.height / 2;
    pointer(handleEnd, 'pointerdown', resizeX, resizeY);
    pointer(scheduler, 'pointermove', resizeX, resizeY + (rectA.height * 15) / 1440);
    pointer(scheduler, 'pointerup', resizeX, resizeY + (rectA.height * 15) / 1440);
    await settleScheduler(scheduler);
    expect(changes.at(-1)).toMatchObject({
      kind: 'resize',
      edge: 'end',
      source: 'pointer',
      next: { end: '2026-12-20T10:30:00Z' },
    });
    expect(scheduler.events[0]?.end).toBe('2026-12-20T10:30:00Z');

    host = eventHost();
    pointer(host, 'pointerdown', xA, minutesY(rectA, 9 * 60 + 45));
    pointer(scheduler, 'pointermove', rectB.left + rectB.width / 2, minutesY(rectB, 9 * 60 + 45));
    pointer(scheduler, 'pointerup', rectB.left + rectB.width / 2, minutesY(rectB, 9 * 60 + 45));
    await settleScheduler(scheduler);
    expect(changes.at(-1)).toMatchObject({
      kind: 'resource',
      source: 'pointer',
      next: {
        start: '2026-12-20T09:15:00Z',
        end: '2026-12-20T10:30:00Z',
        resourceId: 'room-b',
      },
    });
    expect(scheduler.events[0]?.resourceId).toBe('room-b');

    const laneA = bodyFor(0);
    const laneARect = laneA.getBoundingClientRect();
    const createX = laneARect.left + laneARect.width / 2;
    pointer(laneA, 'pointerdown', createX, minutesY(laneARect, 11 * 60));
    pointer(scheduler, 'pointermove', createX, minutesY(laneARect, 12 * 60));
    await settleScheduler(scheduler);
    expect(
      scheduler.shadowRoot?.querySelector('[part="selection"][data-preview="active"]'),
    ).not.toBeNull();
    expect(
      scheduler.shadowRoot
        ?.querySelector('lm-scheduler-event[data-event-id="morning"]')
        ?.hasAttribute('data-previewing'),
    ).toBe(false);
    pointer(scheduler, 'pointerup', createX, minutesY(laneARect, 12 * 60));
    await settleScheduler(scheduler);
    expect(changes.at(-1)).toMatchObject({
      kind: 'create',
      source: 'pointer',
      next: {
        start: '2026-12-20T11:00:00Z',
        end: '2026-12-20T12:00:00Z',
        resourceId: 'room-a',
      },
    });
    expect(statusText(scheduler)).toContain('Created');
    expect(scheduler.shadowRoot?.querySelector('[part="selection"]')).toBeNull();
    expect(scheduler.shadowRoot?.activeElement).toBe(bodyFor(0));

    rejectChange = true;
    const rejectCount = changes.length;
    const beforeReject = scheduler.events;
    host = eventHost();
    pointer(host, 'pointerdown', rectB.left + rectB.width / 2, minutesY(rectB, 9 * 60 + 45));
    pointer(scheduler, 'pointermove', rectB.left + rectB.width / 2, minutesY(rectB, 10 * 60));
    pointer(scheduler, 'pointerup', rectB.left + rectB.width / 2, minutesY(rectB, 10 * 60));
    await settleScheduler(scheduler);
    expect(changes).toHaveLength(rejectCount + 1);
    expect(changes.at(-1)).toMatchObject({
      kind: 'move',
      source: 'pointer',
      next: { start: '2026-12-20T09:30:00Z', end: '2026-12-20T10:45:00Z' },
    });
    expect(scheduler.events).toBe(beforeReject);
    expect(scheduler.events[0]?.start).toBe('2026-12-20T09:15:00Z');
    expect(statusText(scheduler)).toContain('Change rejected');
    expect(scheduler.shadowRoot?.activeElement?.getAttribute('data-event-id')).toBe('morning');

    rejectChange = false;
    const cancelLane = bodyFor(0);
    const cancelRect = cancelLane.getBoundingClientRect();
    const cancelX = cancelRect.left + cancelRect.width / 2;
    const cancelCount = changes.length;
    pointer(cancelLane, 'pointerdown', cancelX, minutesY(cancelRect, 13 * 60));
    pointer(scheduler, 'pointermove', cancelX, minutesY(cancelRect, 14 * 60));
    await settleScheduler(scheduler);
    expect(
      scheduler.shadowRoot?.querySelector('[part="selection"][data-preview="active"]'),
    ).not.toBeNull();
    keydown(cancelLane, 'Escape');
    await settleScheduler(scheduler);
    expect(changes).toHaveLength(cancelCount);
    expect(scheduler.shadowRoot?.querySelector('[part="selection"]')).toBeNull();
    expect(statusText(scheduler)).toContain('Interaction canceled');
    expect(scheduler.shadowRoot?.activeElement).toBe(bodyFor(0));

    pointer(cancelLane, 'pointerdown', cancelX, minutesY(cancelRect, 13 * 60));
    pointer(scheduler, 'pointermove', cancelX, minutesY(cancelRect, 14 * 60));
    pointer(scheduler, 'pointercancel', cancelX, minutesY(cancelRect, 14 * 60));
    await settleScheduler(scheduler);
    expect(changes).toHaveLength(cancelCount);
    expect(scheduler.shadowRoot?.querySelector('[part="selection"]')).toBeNull();
    expect(statusText(scheduler)).toContain('Interaction canceled');
    expect(scheduler.hasAttribute('data-interacting')).toBe(false);
  });

  it('supports touch taps, drag-create proposals and slot selection', async () => {
    const slot: SchedulerSlot = {
      id: 'slot-a',
      start: '2026-12-20T11:00:00Z',
      end: '2026-12-20T11:30:00Z',
      resourceId: 'room-a',
      status: 'available',
    };
    const scheduler = createScheduler({
      interactive: true,
      view: 'week',
      date: '2026-12-20',
      scrollHour: 0,
      slots: [slot],
    });
    await settleScheduler(scheduler);
    const selections: SchedulerSelectDetail[] = [];
    const changes: SchedulerChangeDetail[] = [];
    scheduler.addEventListener('lm-schedule-select', (event) => {
      selections.push((event as CustomEvent<SchedulerSelectDetail>).detail);
    });
    scheduler.addEventListener('lm-schedule-change', (event) => {
      changes.push((event as CustomEvent<SchedulerChangeDetail>).detail);
    });

    const slotHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-slot[data-slot-id="slot-a"]',
    );
    if (!slotHost) throw new Error('Missing slot');
    const slotRect = slotHost.getBoundingClientRect();
    pointer(slotHost, 'pointerdown', slotRect.left + slotRect.width / 2, slotRect.top + 4, {
      pointerId: 2,
      pointerType: 'touch',
    });
    pointer(scheduler, 'pointerup', slotRect.left + slotRect.width / 2, slotRect.top + 4, {
      pointerId: 2,
      pointerType: 'touch',
    });
    await settleScheduler(scheduler);
    expect(selections.at(-1)).toMatchObject({
      target: 'slot',
      source: 'touch',
      slot: { id: 'slot-a' },
    });
    expect(slotHost.hasAttribute('selected')).toBe(true);
    expect(statusText(scheduler)).toContain('Selected:');

    const body = scheduler.shadowRoot?.querySelector<HTMLElement>(
      '.day-body[data-date="2026-12-20"][data-lane-index="0"]',
    );
    if (!body) throw new Error('Missing body');
    const rect = body.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    pointer(body, 'pointerdown', x, minutesY(rect, 13 * 60), {
      pointerId: 3,
      pointerType: 'touch',
    });
    pointer(scheduler, 'pointermove', x, minutesY(rect, 14 * 60), {
      pointerId: 3,
      pointerType: 'touch',
    });
    await settleScheduler(scheduler);
    expect(
      scheduler.shadowRoot?.querySelector('[part="selection"][data-preview="active"]'),
    ).not.toBeNull();
    pointer(scheduler, 'pointerup', x, minutesY(rect, 14 * 60), {
      pointerId: 3,
      pointerType: 'touch',
    });
    await settleScheduler(scheduler);
    expect(changes.at(-1)).toMatchObject({
      kind: 'create',
      source: 'touch',
      next: {
        start: '2026-12-20T13:00:00Z',
        end: '2026-12-20T14:00:00Z',
        resourceId: 'room-a',
      },
    });
    expect(statusText(scheduler)).toContain('Created');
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
