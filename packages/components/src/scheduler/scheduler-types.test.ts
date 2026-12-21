import { describe, expect, it } from 'vitest';
import type {
  SchedulerChangeDetail,
  SchedulerDateRange,
  SchedulerEvent,
  SchedulerEventMap,
  SchedulerOpenDetail,
  SchedulerResource,
  SchedulerSelectDetail,
  SchedulerSlot,
} from '@lumbre-ui/components/scheduler';

const event: SchedulerEvent = {
  id: 'consultation-1',
  title: 'Consultation',
  start: '2026-12-20T09:00:00Z',
  end: '2026-12-20T09:45:00Z',
  resourceId: 'room-a',
  status: 'confirmed',
  tone: 'primary',
  metadata: { seriesId: 'weekly-consultations' },
};

const allDayEvent: SchedulerEvent = {
  id: 'conference',
  title: 'Conference',
  start: '2026-12-21',
  end: '2026-12-23',
  allDay: true,
  tone: 'success',
  color: 'var(--lm-color-accent)',
};

const resource: SchedulerResource = {
  id: 'room-a',
  title: 'Room A',
  subtitle: 'Second floor',
  tone: 'neutral',
  metadata: { capacity: 4 },
};

const slot: SchedulerSlot = {
  id: 'booking-1',
  title: 'Open booking',
  start: '2026-12-20T10:00:00Z',
  end: '2026-12-20T10:30:00Z',
  resourceId: 'room-a',
  status: 'available',
};

const range: SchedulerDateRange = { start: '2026-12-20', end: '2026-12-26' };

describe('scheduler contract types', () => {
  it('accepts the controlled model fields', () => {
    expect(event).toMatchObject({ id: 'consultation-1', resourceId: 'room-a' });
    expect('allDay' in event).toBe(false);
    expect(allDayEvent.allDay).toBe(true);
    expect(resource.id).toBe('room-a');
    expect(slot.status).toBe('available');
    expect(range.end).toBe('2026-12-26');
  });

  it('types cancelable interaction details and the event map', () => {
    const select = { target: 'event', event, source: 'pointer' } satisfies SchedulerSelectDetail;
    const open = {
      target: 'range',
      range: { start: '2026-12-20T11:00:00Z', end: '2026-12-20T11:30:00Z', allDay: false },
      resourceId: 'room-a',
      source: 'keyboard',
    } satisfies SchedulerOpenDetail;
    const change = {
      kind: 'move',
      event,
      next: {
        start: '2026-12-20T10:00:00Z',
        end: '2026-12-20T10:45:00Z',
        allDay: false,
        resourceId: 'room-a',
      },
      source: 'keyboard',
    } satisfies SchedulerChangeDetail;
    const eventMap = {
      'lm-scheduler-date-change': {
        date: '2026-12-20',
        range,
        view: 'week',
        source: 'next',
      },
      'lm-scheduler-view-change': { view: 'agenda', previous: 'week' },
      'lm-schedule-select': select,
      'lm-schedule-open': open,
      'lm-schedule-change': change,
    } satisfies SchedulerEventMap;

    expect(select.target).toBe('event');
    expect(open.target).toBe('range');
    expect(change.kind).toBe('move');
    expect(Object.keys(eventMap)).toHaveLength(5);
  });
});
