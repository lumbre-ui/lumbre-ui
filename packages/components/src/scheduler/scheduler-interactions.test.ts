import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { LmScheduler } from './scheduler.js';
import type {
  SchedulerChangeDetail,
  SchedulerEvent,
  SchedulerOpenDetail,
  SchedulerSelectDetail,
  SchedulerSlot,
} from './scheduler-types.js';

const defaultResources = [
  { id: 'room-a', title: 'Room A' },
  { id: 'room-b', title: 'Room B' },
];

const defaultEvents: SchedulerEvent[] = [
  {
    id: 'morning',
    title: 'Morning consultation',
    start: '2026-12-20T09:00:00Z',
    end: '2026-12-20T10:00:00Z',
    resourceId: 'room-a',
  },
  {
    id: 'later',
    title: 'Afternoon review',
    start: '2026-12-20T15:00:00Z',
    end: '2026-12-20T16:00:00Z',
    resourceId: 'room-a',
  },
];

const defaultSlots: SchedulerSlot[] = [
  {
    id: 'open-slot',
    start: '2026-12-20T11:00:00Z',
    end: '2026-12-20T11:30:00Z',
    resourceId: 'room-a',
    status: 'available',
  },
];

function createScheduler(overrides: Partial<LmScheduler> = {}): LmScheduler {
  const main = document.createElement('main');
  const scheduler = document.createElement('lm-scheduler') as LmScheduler;
  scheduler.locale = 'en-US';
  scheduler.timeZone = 'UTC';
  scheduler.date = '2026-12-20';
  scheduler.view = 'day';
  scheduler.interactive = true;
  scheduler.snapMinutes = 15;
  scheduler.events = defaultEvents;
  scheduler.resources = defaultResources;
  scheduler.slots = defaultSlots;
  Object.assign(scheduler, overrides);
  main.append(scheduler);
  document.body.append(main);
  return scheduler;
}

function pointer(
  target: EventTarget,
  type: string,
  overrides: PointerEventInit = {},
): PointerEvent {
  const event = new PointerEvent(type, {
    bubbles: true,
    composed: true,
    cancelable: true,
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    clientX: 0,
    clientY: 0,
    ...overrides,
  });
  target.dispatchEvent(event);
  return event;
}

function key(target: EventTarget, keyName: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key: keyName,
    bubbles: true,
    composed: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function click(target: EventTarget, init: MouseEventInit = {}): MouseEvent {
  const event = new MouseEvent('click', {
    bubbles: true,
    composed: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function dblclick(target: EventTarget, init: MouseEventInit = {}): MouseEvent {
  const event = new MouseEvent('dblclick', {
    bubbles: true,
    composed: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function rect(left: number, width: number, height = 1440): DOMRect {
  return {
    x: left,
    y: 0,
    left,
    top: 0,
    right: left + width,
    bottom: height,
    width,
    height,
    toJSON: () => ({}),
  } as DOMRect;
}

function mockBodyRects(scheduler: LmScheduler, width = 200): HTMLElement[] {
  const bodies = [
    ...(scheduler.shadowRoot?.querySelectorAll<HTMLElement>('.day-body[data-date]') ?? []),
  ];
  bodies.forEach((body, index) => {
    Object.defineProperty(body, 'getBoundingClientRect', {
      configurable: true,
      value: () => rect(index * width, width),
    });
  });
  return bodies;
}

async function pieceUpdates(scheduler: LmScheduler): Promise<void> {
  const pieces = [
    ...(scheduler.shadowRoot?.querySelectorAll<HTMLElement & { updateComplete: Promise<unknown> }>(
      'lm-scheduler-event, lm-scheduler-slot',
    ) ?? []),
  ];
  await Promise.all(pieces.map((piece) => piece.updateComplete));
}

afterEach(async () => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('dir');
  await configureLumbreLocalization({ locale: 'en' });
});

describe('lm-scheduler optional interactions', () => {
  it('does not emit interactions or render resize handles when interactive is disabled', async () => {
    const scheduler = createScheduler({ interactive: false });
    await scheduler.updateComplete;
    await pieceUpdates(scheduler);
    const eventHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-event[data-event-id="morning"]',
    );
    if (!eventHost) throw new Error('Missing event');
    expect(eventHost.hasAttribute('interactive')).toBe(false);
    expect(eventHost.shadowRoot?.querySelector('[data-scheduler-handle]')).toBeNull();

    const select = vi.fn();
    const open = vi.fn();
    const change = vi.fn();
    scheduler.addEventListener('lm-schedule-select', select);
    scheduler.addEventListener('lm-schedule-open', open);
    scheduler.addEventListener('lm-schedule-change', change);
    click(eventHost);
    dblclick(eventHost);
    key(eventHost, ' ', {});
    key(eventHost, 'Enter', {});
    key(eventHost, 'ArrowDown', { altKey: true });
    await scheduler.updateComplete;
    expect(select).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    expect(change).not.toHaveBeenCalled();
  });

  it('selects events, slots and ranges with cancelable select events', async () => {
    const scheduler = createScheduler();
    await scheduler.updateComplete;
    const selections: SchedulerSelectDetail[] = [];
    scheduler.addEventListener('lm-schedule-select', (event) => {
      selections.push((event as CustomEvent<SchedulerSelectDetail>).detail);
    });

    const eventHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-event[data-event-id="morning"]',
    );
    click(eventHost as HTMLElement);
    await scheduler.updateComplete;
    expect(selections.at(-1)).toEqual({
      target: 'event',
      event: defaultEvents[0],
      source: 'pointer',
    });
    expect(eventHost?.hasAttribute('selected')).toBe(true);
    expect(eventHost?.getAttribute('data-selected')).toBe('true');
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Selected: Morning consultation',
    );

    const slotHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-slot[data-slot-id="open-slot"]',
    );
    click(slotHost as HTMLElement);
    await scheduler.updateComplete;
    expect(selections.at(-1)).toEqual({
      target: 'slot',
      slot: defaultSlots[0],
      source: 'pointer',
    });
    expect(slotHost?.hasAttribute('selected')).toBe(true);
    expect(eventHost?.hasAttribute('selected')).toBe(false);

    const [body] = mockBodyRects(scheduler);
    if (!body) throw new Error('Missing day body');
    click(body, { clientX: 40, clientY: 690 });
    await scheduler.updateComplete;
    expect(selections.at(-1)).toMatchObject({
      target: 'range',
      resourceId: 'room-a',
      source: 'pointer',
      range: {
        start: '2026-12-20T11:30:00Z',
        end: '2026-12-20T12:00:00Z',
        allDay: false,
      },
    });
    const rangeOverlay = scheduler.shadowRoot?.querySelector<HTMLElement>(
      '[part="selection"][data-preview="selected"]',
    );
    expect(rangeOverlay).not.toBeNull();
    expect(rangeOverlay?.getAttribute('style')).toContain('inset-block-start: 47.916');

    scheduler.addEventListener('lm-schedule-select', (event) => event.preventDefault(), {
      once: true,
    });
    click(slotHost as HTMLElement);
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Selection rejected',
    );
    expect(slotHost?.hasAttribute('selected')).toBe(false);
  });

  it('opens the range under a double-clicked grid point with pointer coordinates', async () => {
    const scheduler = createScheduler();
    await scheduler.updateComplete;
    const [body] = mockBodyRects(scheduler);
    if (!body) throw new Error('Missing body');
    const opens: SchedulerOpenDetail[] = [];
    scheduler.addEventListener('lm-schedule-open', (event) => {
      opens.push((event as CustomEvent<SchedulerOpenDetail>).detail);
    });
    dblclick(body, { clientX: 40, clientY: 690 });
    await scheduler.updateComplete;
    expect(opens.at(-1)).toEqual({
      target: 'range',
      resourceId: 'room-a',
      range: {
        start: '2026-12-20T11:30:00Z',
        end: '2026-12-20T12:00:00Z',
        allDay: false,
      },
      source: 'pointer',
    });
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Editor requested',
    );
  });

  it('selects and opens slots and ranges from the keyboard with touch and handle variants', async () => {
    const scheduler = createScheduler();
    await scheduler.updateComplete;
    const slotHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-slot[data-slot-id="open-slot"]',
    );
    const [body] = mockBodyRects(scheduler);
    if (!slotHost || !body) throw new Error('Missing slot or body');
    const selections: SchedulerSelectDetail[] = [];
    const opens: SchedulerOpenDetail[] = [];
    scheduler.addEventListener('lm-schedule-select', (event) => {
      selections.push((event as CustomEvent<SchedulerSelectDetail>).detail);
    });
    scheduler.addEventListener('lm-schedule-open', (event) => {
      opens.push((event as CustomEvent<SchedulerOpenDetail>).detail);
    });

    expect(scheduler.focusSlot('open-slot')).toBe(true);
    key(slotHost, ' ');
    await scheduler.updateComplete;
    expect(selections.at(-1)).toEqual({
      target: 'slot',
      slot: defaultSlots[0],
      source: 'keyboard',
    });
    expect(slotHost.hasAttribute('selected')).toBe(true);

    key(slotHost, 'Enter');
    await scheduler.updateComplete;
    expect(opens.at(-1)).toEqual({
      target: 'slot',
      slot: defaultSlots[0],
      source: 'keyboard',
    });

    body.focus();
    await scheduler.updateComplete;
    key(body, ' ');
    await scheduler.updateComplete;
    expect(selections.at(-1)).toMatchObject({
      target: 'range',
      resourceId: 'room-a',
      source: 'keyboard',
    });
    expect(
      scheduler.shadowRoot?.querySelector('[part="selection"][data-preview="selected"]'),
    ).not.toBeNull();
    key(body, 'Enter');
    await scheduler.updateComplete;
    expect(opens.at(-1)).toMatchObject({
      target: 'range',
      resourceId: 'room-a',
      source: 'keyboard',
    });

    pointer(slotHost, 'pointerdown', { pointerType: 'touch', clientX: 20, clientY: 700 });
    pointer(scheduler, 'pointerup', { pointerType: 'touch', clientX: 20, clientY: 700 });
    await scheduler.updateComplete;
    expect(selections.at(-1)).toEqual({
      target: 'slot',
      slot: defaultSlots[0],
      source: 'touch',
    });
  });

  it('requests an editor on double click and keyboard activation and honours rejection', async () => {
    const scheduler = createScheduler();
    await scheduler.updateComplete;
    const opens: SchedulerOpenDetail[] = [];
    scheduler.addEventListener('lm-schedule-open', (event) => {
      opens.push((event as CustomEvent<SchedulerOpenDetail>).detail);
    });
    const eventHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-event[data-event-id="morning"]',
    );
    if (!eventHost) throw new Error('Missing event');

    dblclick(eventHost);
    await scheduler.updateComplete;
    expect(opens.at(-1)).toEqual({
      target: 'event',
      event: defaultEvents[0],
      source: 'pointer',
    });
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Editor requested: Morning consultation',
    );

    scheduler.focusEvent('morning');
    key(eventHost, 'Enter');
    await scheduler.updateComplete;
    expect(opens.at(-1)).toEqual({
      target: 'event',
      event: defaultEvents[0],
      source: 'keyboard',
    });

    scheduler.addEventListener('lm-schedule-open', (event) => event.preventDefault(), {
      once: true,
    });
    key(eventHost, 'Enter');
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Open request rejected',
    );
  });

  it('supports keyboard selection, roving focus movement and page navigation', async () => {
    const scheduler = createScheduler({
      resources: [{ id: 'room-a', title: 'Room A' }],
      slots: [],
    });
    await scheduler.updateComplete;
    const eventHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-event[data-event-id="morning"]',
    );
    const laterHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-event[data-event-id="later"]',
    );
    if (!eventHost || !laterHost) throw new Error('Missing events');
    const focusable = [
      ...(scheduler.shadowRoot?.querySelectorAll<HTMLElement>('[data-focus-key]') ?? []),
    ];
    expect(focusable.filter((node) => node.tabIndex === 0)).toHaveLength(1);
    expect(focusable.find((node) => node.tabIndex === 0)?.dataset.focusKey).toBeDefined();

    expect(scheduler.focusEvent('morning')).toBe(true);
    const selections = vi.fn();
    scheduler.addEventListener('lm-schedule-select', selections);
    key(eventHost, ' ');
    expect(selections).toHaveBeenCalledTimes(1);
    expect(
      (selections.mock.calls[0]?.[0] as CustomEvent<SchedulerSelectDetail>).detail,
    ).toMatchObject({ target: 'event', event: defaultEvents[0], source: 'keyboard' });

    key(eventHost, 'ArrowDown');
    expect(scheduler.shadowRoot?.activeElement).toBe(laterHost);
    key(laterHost, 'ArrowUp');
    expect(scheduler.shadowRoot?.activeElement).toBe(eventHost);
    key(eventHost, 'End');
    expect(scheduler.shadowRoot?.activeElement).toBe(laterHost);
    key(laterHost, 'Home');
    expect(scheduler.shadowRoot?.activeElement).toBe(eventHost);

    const dates: string[] = [];
    scheduler.addEventListener('lm-scheduler-date-change', (event) => {
      dates.push((event as CustomEvent<{ date: string }>).detail.date);
    });
    key(eventHost, 'PageDown');
    await scheduler.updateComplete;
    expect(scheduler.date).toBe('2026-12-21');
    expect(dates.at(-1)).toBe('2026-12-21');
  });

  it('moves, resizes and changes resource from the keyboard with cancelable proposals', async () => {
    const scheduler = createScheduler();
    await scheduler.updateComplete;
    const eventHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-event[data-event-id="morning"]',
    );
    if (!eventHost) throw new Error('Missing event');
    const changes: SchedulerChangeDetail[] = [];
    const listener = (event: Event): void => {
      changes.push((event as CustomEvent<SchedulerChangeDetail>).detail);
    };
    scheduler.addEventListener('lm-schedule-change', listener);
    scheduler.focusEvent('morning');

    key(eventHost, 'ArrowDown', { altKey: true });
    await scheduler.updateComplete;
    expect(changes.at(-1)).toEqual({
      kind: 'move',
      event: defaultEvents[0],
      next: {
        start: '2026-12-20T09:15:00Z',
        end: '2026-12-20T10:15:00Z',
        allDay: false,
        resourceId: 'room-a',
      },
      source: 'keyboard',
    });
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Moved: Morning consultation',
    );
    expect(scheduler.events).toBe(defaultEvents);

    scheduler.addEventListener('lm-schedule-change', (event) => event.preventDefault(), {
      once: true,
    });
    key(eventHost, 'ArrowUp', { altKey: true });
    await scheduler.updateComplete;
    expect(changes.at(-1)?.next.start).toBe('2026-12-20T08:45:00Z');
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Change rejected',
    );

    key(eventHost, 'ArrowRight', { altKey: true });
    await scheduler.updateComplete;
    expect(changes.at(-1)).toMatchObject({
      kind: 'resource',
      next: {
        resourceId: 'room-b',
        start: '2026-12-20T09:00:00Z',
        end: '2026-12-20T10:00:00Z',
      },
      source: 'keyboard',
    });
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Resource changed: Morning consultation',
    );

    key(eventHost, 'ArrowDown', { altKey: true, shiftKey: true });
    await scheduler.updateComplete;
    expect(changes.at(-1)).toMatchObject({
      kind: 'resize',
      edge: 'end',
      next: { end: '2026-12-20T10:15:00Z' },
      source: 'keyboard',
    });
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Resized: Morning consultation',
    );

    key(eventHost, 'ArrowUp', { altKey: true, shiftKey: true });
    await scheduler.updateComplete;
    expect(changes.at(-1)).toMatchObject({
      kind: 'resize',
      edge: 'start',
      next: { start: '2026-12-20T08:45:00Z' },
      source: 'keyboard',
    });

    const handleEnd = eventHost.shadowRoot?.querySelector<HTMLElement>(
      '[data-scheduler-handle="end"]',
    );
    if (!handleEnd) throw new Error('Missing end handle');
    key(handleEnd, 'ArrowUp', { altKey: true, shiftKey: true });
    await scheduler.updateComplete;
    expect(changes.at(-1)).toMatchObject({
      kind: 'resize',
      edge: 'end',
      next: { end: '2026-12-20T09:45:00Z' },
      source: 'keyboard',
    });

    document.documentElement.dir = 'rtl';
    key(eventHost, 'ArrowLeft', { altKey: true });
    await scheduler.updateComplete;
    expect(changes.at(-1)).toMatchObject({
      kind: 'resource',
      next: { resourceId: 'room-b' },
    });
  });

  it('moves timed and all-day events across days when no resource lane is adjacent', async () => {
    const allDay: SchedulerEvent = {
      id: 'conference',
      title: 'Conference',
      start: '2026-12-21',
      end: '2026-12-22',
      allDay: true,
    };
    const scheduler = createScheduler({
      resources: [],
      events: [defaultEvents[0] as SchedulerEvent, allDay],
    });
    scheduler.view = 'week';
    await scheduler.updateComplete;
    const changes: SchedulerChangeDetail[] = [];
    scheduler.addEventListener('lm-schedule-change', (event) => {
      changes.push((event as CustomEvent<SchedulerChangeDetail>).detail);
    });
    const eventHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-event[data-event-id="morning"]',
    );
    const allDayHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-event[data-event-id="conference"]',
    );
    if (!eventHost || !allDayHost) throw new Error('Missing event hosts');
    scheduler.focusEvent('morning');
    key(eventHost, 'ArrowRight', { altKey: true });
    expect(changes.at(-1)).toMatchObject({
      kind: 'move',
      next: {
        start: '2026-12-21T09:00:00Z',
        end: '2026-12-21T10:00:00Z',
        allDay: false,
      },
    });
    scheduler.focusEvent('conference');
    key(allDayHost, 'ArrowLeft', { altKey: true });
    expect(changes.at(-1)).toMatchObject({
      kind: 'move',
      next: { start: '2026-12-20', end: '2026-12-21', allDay: true },
    });
    key(allDayHost, 'ArrowRight', { altKey: true, shiftKey: true });
    expect(changes.at(-1)).toMatchObject({
      kind: 'resize',
      edge: 'end',
      next: { start: '2026-12-21', end: '2026-12-23', allDay: true },
    });
  });

  it('drags to move, resize, change resource and create ranges from pointer events', async () => {
    const scheduler = createScheduler();
    await scheduler.updateComplete;
    await pieceUpdates(scheduler);
    const [bodyA, bodyB] = mockBodyRects(scheduler);
    if (!bodyA || !bodyB) throw new Error('Missing lane bodies');
    const eventHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-event[data-event-id="morning"]',
    );
    if (!eventHost) throw new Error('Missing event');
    const eventPiece = eventHost as HTMLElement & { updateComplete: Promise<unknown> };
    await eventPiece.updateComplete;
    expect(eventPiece.hasAttribute('interactive')).toBe(true);
    const handleEnd = eventHost.shadowRoot?.querySelector<HTMLElement>(
      '[data-scheduler-handle="end"]',
    );
    expect(handleEnd).not.toBeNull();

    const changes: SchedulerChangeDetail[] = [];
    scheduler.addEventListener('lm-schedule-change', (event) => {
      changes.push((event as CustomEvent<SchedulerChangeDetail>).detail);
    });

    pointer(eventHost, 'pointerdown', { clientX: 100, clientY: 540 });
    expect(scheduler.hasAttribute('data-interacting')).toBe(true);
    pointer(scheduler, 'pointermove', { clientX: 100, clientY: 555 });
    await scheduler.updateComplete;
    expect(
      scheduler.shadowRoot?.querySelector('[part="selection"][data-preview="active"]'),
    ).not.toBeNull();
    expect(eventHost.hasAttribute('data-previewing')).toBe(true);
    pointer(scheduler, 'pointerup', { clientX: 100, clientY: 555 });
    await scheduler.updateComplete;
    expect(changes.at(-1)).toEqual({
      kind: 'move',
      event: defaultEvents[0],
      next: {
        start: '2026-12-20T09:15:00Z',
        end: '2026-12-20T10:15:00Z',
        allDay: false,
        resourceId: 'room-a',
      },
      source: 'pointer',
    });
    expect(scheduler.shadowRoot?.querySelector('[part="selection"]')).toBeNull();
    expect(scheduler.hasAttribute('data-interacting')).toBe(false);
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Moved: Morning consultation',
    );

    scheduler.addEventListener('lm-schedule-change', (event) => event.preventDefault(), {
      once: true,
    });
    pointer(eventHost, 'pointerdown', { clientX: 100, clientY: 540 });
    pointer(scheduler, 'pointermove', { clientX: 100, clientY: 555 });
    pointer(scheduler, 'pointerup', { clientX: 100, clientY: 555 });
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Change rejected',
    );
    expect(scheduler.shadowRoot?.querySelector('[part="selection"]')).toBeNull();
    expect(document.activeElement).toBe(scheduler);
    expect(scheduler.shadowRoot?.activeElement).toBe(eventHost);

    pointer(handleEnd as HTMLElement, 'pointerdown', { clientX: 100, clientY: 600 });
    pointer(scheduler, 'pointermove', { clientX: 100, clientY: 615 });
    pointer(scheduler, 'pointerup', { clientX: 100, clientY: 615 });
    await scheduler.updateComplete;
    expect(changes.at(-1)).toMatchObject({
      kind: 'resize',
      edge: 'end',
      event: defaultEvents[0],
      next: {
        start: '2026-12-20T09:00:00Z',
        end: '2026-12-20T10:15:00Z',
        allDay: false,
        resourceId: 'room-a',
      },
      source: 'pointer',
    });

    pointer(eventHost, 'pointerdown', { clientX: 100, clientY: 540 });
    pointer(scheduler, 'pointermove', { clientX: 300, clientY: 540 });
    pointer(scheduler, 'pointerup', { clientX: 300, clientY: 540 });
    await scheduler.updateComplete;
    expect(changes.at(-1)).toMatchObject({
      kind: 'resource',
      next: {
        start: '2026-12-20T09:00:00Z',
        end: '2026-12-20T10:00:00Z',
        resourceId: 'room-b',
      },
      source: 'pointer',
    });

    pointer(bodyA, 'pointerdown', { clientX: 100, clientY: 660 });
    pointer(scheduler, 'pointermove', { clientX: 100, clientY: 720 });
    await scheduler.updateComplete;
    expect(
      scheduler.shadowRoot?.querySelector('[part="selection"][data-preview="active"]'),
    ).not.toBeNull();
    pointer(scheduler, 'pointerup', { clientX: 100, clientY: 720 });
    await scheduler.updateComplete;
    expect(changes.at(-1)).toEqual({
      kind: 'create',
      next: {
        start: '2026-12-20T11:00:00Z',
        end: '2026-12-20T12:00:00Z',
        allDay: false,
        resourceId: 'room-a',
      },
      source: 'pointer',
    });
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Created: 11:00 AM – 12:00 PM',
    );
    expect(defaultEvents[0]?.start).toBe('2026-12-20T09:00:00Z');
  });

  it('cancels pointer previews with Escape and pointercancel without emitting changes', async () => {
    const scheduler = createScheduler();
    await scheduler.updateComplete;
    const [body] = mockBodyRects(scheduler);
    if (!body) throw new Error('Missing body');
    const change = vi.fn();
    scheduler.addEventListener('lm-schedule-change', change);
    pointer(body, 'pointerdown', { clientX: 100, clientY: 540 });
    pointer(scheduler, 'pointermove', { clientX: 100, clientY: 600 });
    await scheduler.updateComplete;
    expect(
      scheduler.shadowRoot?.querySelector('[part="selection"][data-preview="active"]'),
    ).not.toBeNull();
    key(body, 'Escape');
    await scheduler.updateComplete;
    expect(change).not.toHaveBeenCalled();
    expect(scheduler.shadowRoot?.querySelector('[part="selection"]')).toBeNull();
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Interaction canceled',
    );

    pointer(body, 'pointerdown', { clientX: 100, clientY: 540 });
    pointer(scheduler, 'pointermove', { clientX: 100, clientY: 600 });
    pointer(scheduler, 'pointercancel', { clientX: 100, clientY: 600 });
    await scheduler.updateComplete;
    expect(change).not.toHaveBeenCalled();
    expect(scheduler.shadowRoot?.querySelector('[part="selection"]')).toBeNull();
    expect(scheduler.hasAttribute('data-interacting')).toBe(false);
  });

  it('restores focus after an accepted proposal and localizes announcements', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    const scheduler = createScheduler({ locale: '' });
    await scheduler.updateComplete;
    const eventHost = scheduler.shadowRoot?.querySelector<HTMLElement>(
      'lm-scheduler-event[data-event-id="morning"]',
    );
    if (!eventHost) throw new Error('Missing event');
    scheduler.addEventListener('lm-schedule-change', (event) => {
      const detail = (event as CustomEvent<SchedulerChangeDetail>).detail;
      if (detail.kind !== 'move') return;
      const source = scheduler.events.find((item) => item.id === 'morning');
      if (!source) return;
      const index = scheduler.events.indexOf(source);
      const next = [...scheduler.events];
      next[index] = {
        ...source,
        start: detail.next.start,
        end: detail.next.end,
        resourceId: detail.next.resourceId,
      };
      scheduler.events = next;
    });
    scheduler.focusEvent('morning');
    key(eventHost, 'ArrowDown', { altKey: true });
    await scheduler.updateComplete;
    expect(scheduler.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain(
      'Movido: Morning consultation',
    );
    expect(scheduler.shadowRoot?.activeElement?.getAttribute('data-event-id')).toBe('morning');
    await scheduler.updateComplete;
    expect(scheduler.events).not.toBe(defaultEvents);
    expect(scheduler.events[0]).toMatchObject({
      start: '2026-12-20T09:15:00Z',
      end: '2026-12-20T10:15:00Z',
    });
  });
});
