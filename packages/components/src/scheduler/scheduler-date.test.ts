import { describe, expect, it, vi } from 'vitest';
import {
  addSchedulerDays,
  addSchedulerMonths,
  clampSchedulerDate,
  compareSchedulerDates,
  endOfSchedulerMonth,
  endOfSchedulerWeek,
  enumerateSchedulerDates,
  instantToZonedDate,
  instantToZonedMinutes,
  instantToZonedParts,
  isSchedulerDate,
  isSchedulerInstant,
  isValidSchedulerTimeZone,
  localDateMinutesToInstant,
  localDateTimeToInstant,
  normalizeSchedulerDateRange,
  parseSchedulerDate,
  parseSchedulerInstant,
  resolveSchedulerTimeZone,
  resolveZonedLocalDateTime,
  schedulerDateRangeContains,
  schedulerDateRangeDayCount,
  schedulerDateRangesOverlap,
  schedulerDateWeekday,
  schedulerDaysInMonth,
  schedulerEventDateSpan,
  schedulerMonthGrid,
  schedulerViewRange,
  shiftSchedulerDateRange,
  startOfSchedulerMonth,
  startOfSchedulerWeek,
  stepSchedulerDate,
  todayInTimeZone,
  zonedOffsetMinutes,
} from './scheduler-date.js';
import type { SchedulerDateRange, SchedulerEvent } from './scheduler-types.js';

function event(overrides: Partial<SchedulerEvent>): SchedulerEvent {
  return {
    id: 'event-1',
    title: 'Event',
    start: '2026-12-20T09:00:00Z',
    end: '2026-12-20T10:00:00Z',
    ...overrides,
  };
}

describe('scheduler date and range math', () => {
  it('parses and validates strict ISO dates', () => {
    expect(parseSchedulerDate('2026-12-20')).toEqual({ year: 2026, month: 12, day: 20 });
    expect(parseSchedulerDate('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29 });
    expect(parseSchedulerDate('2026-02-29')).toBeNull();
    expect(parseSchedulerDate('2026-13-01')).toBeNull();
    expect(parseSchedulerDate('2026-12-20T00:00:00Z')).toBeNull();
    expect(isSchedulerDate('2026-12-20')).toBe(true);
    expect(isSchedulerDate('20-12-2026')).toBe(false);
  });

  it('adds days and months with month-end clamping', () => {
    expect(addSchedulerDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addSchedulerDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addSchedulerDays('2026-12-20', -20)).toBe('2026-11-30');
    expect(addSchedulerDays('bad', 1)).toBe('bad');

    expect(addSchedulerMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addSchedulerMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addSchedulerMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addSchedulerMonths('2026-03-31', -1)).toBe('2026-02-28');
  });

  it('compares dates and exposes weekday and month lengths', () => {
    expect(compareSchedulerDates('2026-12-20', '2026-12-21')).toBe(-1);
    expect(compareSchedulerDates('2026-12-20', '2026-12-20')).toBe(0);
    expect(compareSchedulerDates('2026-12-21', '2026-12-20')).toBe(1);
    expect(schedulerDateWeekday('2026-12-20')).toBe(0);
    expect(schedulerDateWeekday('2026-12-21')).toBe(1);
    expect(schedulerDateWeekday('bad')).toBeNull();
    expect(schedulerDaysInMonth('2024-02-10')).toBe(29);
    expect(schedulerDaysInMonth('2026-02-10')).toBe(28);
    expect(schedulerDaysInMonth('bad')).toBeNull();
  });

  it('computes week, month and month-grid boundaries', () => {
    expect(startOfSchedulerWeek('2026-12-20', 0)).toBe('2026-12-20');
    expect(endOfSchedulerWeek('2026-12-20', 0)).toBe('2026-12-26');
    expect(startOfSchedulerWeek('2026-12-20', 1)).toBe('2026-12-14');
    expect(endOfSchedulerWeek('2026-12-20', 1)).toBe('2026-12-20');
    expect(startOfSchedulerMonth('2026-12-20')).toBe('2026-12-01');
    expect(endOfSchedulerMonth('2026-12-20')).toBe('2026-12-31');
    expect(endOfSchedulerMonth('2024-02-10')).toBe('2024-02-29');

    const grid = schedulerMonthGrid('2026-12-15', 1);
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe('2026-11-30');
    expect(grid[41]).toBe('2027-01-10');
    expect(schedulerMonthGrid('bad')).toEqual([]);
  });

  it('normalizes, enumerates, compares and clips date ranges', () => {
    const range: SchedulerDateRange = { start: '2026-12-20', end: '2026-12-22' };
    expect(normalizeSchedulerDateRange({ start: '2026-12-22', end: '2026-12-20' })).toEqual({
      start: '2026-12-20',
      end: '2026-12-22',
    });
    expect(normalizeSchedulerDateRange({ start: 'bad', end: '2026-12-20' })).toBeNull();
    expect(enumerateSchedulerDates(range)).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
    expect(enumerateSchedulerDates({ start: '2026-12-22', end: '2026-12-20' })).toHaveLength(3);
    expect(schedulerDateRangeDayCount(range)).toBe(3);
    expect(schedulerDateRangeDayCount({ start: 'bad', end: 'bad' })).toBe(0);
    expect(schedulerDateRangeContains(range, '2026-12-21')).toBe(true);
    expect(schedulerDateRangeContains(range, '2026-12-23')).toBe(false);
    expect(schedulerDateRangesOverlap(range, { start: '2026-12-22', end: '2026-12-25' })).toBe(
      true,
    );
    expect(schedulerDateRangesOverlap(range, { start: '2026-12-23', end: '2026-12-25' })).toBe(
      false,
    );
    expect(clampSchedulerDate('2026-12-01', range)).toBe('2026-12-20');
    expect(clampSchedulerDate('2026-12-30', range)).toBe('2026-12-22');
    expect(clampSchedulerDate('2026-12-21', range)).toBe('2026-12-21');
  });

  it('resolves view ranges, navigation and shifts', () => {
    expect(schedulerViewRange('day', '2026-12-20')).toEqual({
      start: '2026-12-20',
      end: '2026-12-20',
    });
    expect(schedulerViewRange('week', '2026-12-20', { firstDayOfWeek: 1 })).toEqual({
      start: '2026-12-14',
      end: '2026-12-20',
    });
    expect(schedulerViewRange('agenda', '2026-12-20', { firstDayOfWeek: 1 })).toEqual({
      start: '2026-12-14',
      end: '2026-12-20',
    });
    expect(schedulerViewRange('month', '2026-12-20')).toEqual({
      start: '2026-12-01',
      end: '2026-12-31',
    });
    const custom: SchedulerDateRange = { start: '2027-01-03', end: '2027-01-05' };
    expect(schedulerViewRange('month', '2026-12-20', { range: custom })).toEqual(custom);
    expect(schedulerViewRange('week', 'bad')).toBeNull();

    expect(stepSchedulerDate('2026-12-20', 'day', 1)).toBe('2026-12-21');
    expect(stepSchedulerDate('2026-12-20', 'week', -1)).toBe('2026-12-13');
    expect(stepSchedulerDate('2026-12-20', 'agenda', 1)).toBe('2026-12-27');
    expect(stepSchedulerDate('2026-12-31', 'month', 1)).toBe('2027-01-31');
    expect(stepSchedulerDate('bad', 'day', 1)).toBe('bad');

    expect(shiftSchedulerDateRange({ start: '2026-12-14', end: '2026-12-20' }, 1)).toEqual({
      start: '2026-12-21',
      end: '2026-12-27',
    });
    expect(shiftSchedulerDateRange({ start: '2026-12-14', end: '2026-12-20' }, -1)).toEqual({
      start: '2026-12-07',
      end: '2026-12-13',
    });
    expect(shiftSchedulerDateRange({ start: 'bad', end: 'bad' }, 1)).toBeNull();
  });
});

describe('scheduler time zones and DST', () => {
  it('validates and resolves IANA zones with safe fallback', () => {
    expect(isValidSchedulerTimeZone('Europe/Madrid')).toBe(true);
    expect(isValidSchedulerTimeZone('UTC')).toBe(true);
    expect(isValidSchedulerTimeZone('')).toBe(false);
    expect(isValidSchedulerTimeZone('Mars/Olympus')).toBe(false);
    expect(resolveSchedulerTimeZone('Europe/Madrid')).toBe('Europe/Madrid');
    const fallback = resolveSchedulerTimeZone('Mars/Olympus');
    expect(isValidSchedulerTimeZone(fallback)).toBe(true);
  });

  it('parses only absolute instants with explicit offsets', () => {
    expect(parseSchedulerInstant('2026-12-20T09:30:00Z')).toBe(Date.UTC(2026, 11, 20, 9, 30));
    expect(parseSchedulerInstant('2026-12-20T11:30:00+02:00')).toBe(Date.UTC(2026, 11, 20, 9, 30));
    expect(parseSchedulerInstant('2026-12-20T11:30+0200')).toBe(Date.UTC(2026, 11, 20, 9, 30));
    expect(parseSchedulerInstant('2026-12-20T09:30:00.500Z')).toBe(
      Date.UTC(2026, 11, 20, 9, 30, 0, 500),
    );
    expect(parseSchedulerInstant('2026-12-20T09:30:00')).toBeNull();
    expect(parseSchedulerInstant('2026-12-20')).toBeNull();
    expect(parseSchedulerInstant('2026-02-30T09:30:00Z')).toBeNull();
    expect(parseSchedulerInstant('2026-12-20T24:00:00Z')).toBeNull();
    expect(isSchedulerInstant('2026-12-20T09:30:00Z')).toBe(true);
    expect(isSchedulerInstant('not-a-date')).toBe(false);
  });

  it('projects instants and offsets across zones', () => {
    const tokyo = instantToZonedParts('2026-12-20T00:30:00Z', 'Asia/Tokyo');
    expect(tokyo).toMatchObject({
      date: '2026-12-20',
      hour: 9,
      minute: 30,
      minutes: 570,
      offsetMinutes: 540,
      weekday: 0,
    });
    expect(instantToZonedDate('2026-12-20T00:30:00Z', 'UTC')).toBe('2026-12-20');
    expect(instantToZonedDate('2026-12-20T00:30:00Z', 'America/Los_Angeles')).toBe('2026-12-19');
    expect(instantToZonedMinutes('2026-12-20T09:15:30Z', 'UTC')).toBeCloseTo(555.5, 6);
    expect(zonedOffsetMinutes('2026-01-15T12:00:00Z', 'Europe/Madrid')).toBe(60);
    expect(zonedOffsetMinutes('2026-07-15T12:00:00Z', 'Europe/Madrid')).toBe(120);
    expect(instantToZonedParts('not-a-date', 'UTC')).toBeNull();
  });

  it('handles spring-forward gaps and fall-back ambiguity', () => {
    expect(
      resolveZonedLocalDateTime({ date: '2026-03-08', hour: 2, minute: 30 }, 'America/New_York'),
    ).toEqual({ valid: true, instants: [], ambiguous: false, skipped: true });
    expect(
      localDateTimeToInstant({ date: '2026-03-08', hour: 2, minute: 30 }, 'America/New_York'),
    ).toBeNull();
    expect(
      localDateTimeToInstant({ date: '2026-03-08', hour: 3, minute: 30 }, 'America/New_York'),
    ).toBe('2026-03-08T07:30:00.000Z');

    const repeated = resolveZonedLocalDateTime(
      { date: '2026-11-01', hour: 1, minute: 30 },
      'America/New_York',
    );
    expect(repeated.valid).toBe(true);
    expect(repeated.ambiguous).toBe(true);
    expect(repeated.skipped).toBe(false);
    expect(repeated.instants).toEqual(['2026-11-01T05:30:00.000Z', '2026-11-01T06:30:00.000Z']);
    expect(
      localDateTimeToInstant({ date: '2026-11-01', hour: 1, minute: 30 }, 'America/New_York'),
    ).toBe('2026-11-01T05:30:00.000Z');

    const madridSpring = resolveZonedLocalDateTime(
      { date: '2026-03-29', hour: 2, minute: 15 },
      'Europe/Madrid',
    );
    expect(madridSpring.skipped).toBe(true);
    const madridFall = resolveZonedLocalDateTime(
      { date: '2026-10-25', hour: 2, minute: 30 },
      'Europe/Madrid',
    );
    expect(madridFall.instants).toEqual(['2026-10-25T00:30:00.000Z', '2026-10-25T01:30:00.000Z']);
  });

  it('converts local clock strings and wall minutes safely', () => {
    expect(localDateTimeToInstant('2026-12-20', '09:30', 'Europe/Madrid')).toBe(
      '2026-12-20T08:30:00.000Z',
    );
    expect(localDateTimeToInstant('2026-12-20', '24:00', 'UTC')).toBe('2026-12-21T00:00:00.000Z');
    expect(localDateTimeToInstant('2026-12-20', 'bad', 'UTC')).toBeNull();
    expect(localDateTimeToInstant('2026-12-20', '09:30', 'Mars/Olympus')).toBe(
      localDateTimeToInstant('2026-12-20', '09:30', resolveSchedulerTimeZone('Mars/Olympus')),
    );
    expect(localDateMinutesToInstant('2026-12-20', 570, 'UTC')).toBe('2026-12-20T09:30:00.000Z');
    expect(localDateMinutesToInstant('2026-12-20', 1440, 'UTC')).toBe('2026-12-21T00:00:00.000Z');
    expect(localDateMinutesToInstant('2026-03-08', 150, 'America/New_York')).toBeNull();
    expect(localDateMinutesToInstant('bad', 0, 'UTC')).toBeNull();
    expect(localDateMinutesToInstant('2026-12-20', Number.NaN, 'UTC')).toBeNull();
    expect(resolveZonedLocalDateTime({ date: 'bad', hour: 0, minute: 0 }, 'UTC').valid).toBe(false);
    expect(
      resolveZonedLocalDateTime({ date: '2026-12-20', hour: 25, minute: 0 }, 'UTC').valid,
    ).toBe(false);
  });

  it('keeps instant projection round-trips invariant for non-ambiguous times', () => {
    const instants = [
      '2026-01-15T12:00:00.000Z',
      '2026-07-15T12:00:00.000Z',
      '2026-03-08T07:30:00.000Z',
      '2026-12-20T00:30:00.000Z',
    ];
    const zones = ['UTC', 'Europe/Madrid', 'America/New_York', 'Asia/Tokyo'];
    for (const zone of zones) {
      for (const instant of instants) {
        const parts = instantToZonedParts(instant, zone);
        expect(parts).not.toBeNull();
        if (!parts) continue;
        const roundTrip = localDateTimeToInstant(
          {
            date: parts.date,
            hour: parts.hour,
            minute: parts.minute,
            second: parts.second,
            millisecond: parts.millisecond,
          },
          zone,
        );
        expect(roundTrip).toBe(instant);
      }
    }
  });

  it('rolls an hour-24 projection into the next calendar date consistently', () => {
    const spy = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts').mockImplementation(
      () =>
        [
          { type: 'year', value: '2026' },
          { type: 'month', value: '12' },
          { type: 'day', value: '20' },
          { type: 'hour', value: '24' },
          { type: 'minute', value: '0' },
          { type: 'second', value: '0' },
          { type: 'literal', value: ', ' },
        ] as Intl.DateTimeFormatPart[],
    );
    try {
      expect(instantToZonedParts('2026-12-20T23:00:00.000Z', 'UTC')).toMatchObject({
        year: 2026,
        month: 12,
        day: 21,
        date: '2026-12-21',
        weekday: 1,
        hour: 0,
        minute: 0,
        offsetMinutes: 60,
      });
    } finally {
      spy.mockRestore();
    }
  });

  it('computes today in a target zone', () => {
    const now = new Date('2026-12-20T23:30:00Z');
    expect(todayInTimeZone('UTC', now)).toBe('2026-12-20');
    expect(todayInTimeZone('Asia/Tokyo', now)).toBe('2026-12-21');
    expect(todayInTimeZone('America/Los_Angeles', now)).toBe('2026-12-20');
  });
});

describe('scheduler event date spans', () => {
  it('uses local dates for timed events and avoids midnight spill', () => {
    expect(
      schedulerEventDateSpan(
        event({ start: '2026-12-20T23:00:00Z', end: '2026-12-21T00:00:00Z' }),
        'UTC',
      ),
    ).toEqual({ start: '2026-12-20', end: '2026-12-20' });
    expect(
      schedulerEventDateSpan(
        event({ start: '2026-12-20T22:30:00Z', end: '2026-12-21T01:00:00Z' }),
        'UTC',
      ),
    ).toEqual({ start: '2026-12-20', end: '2026-12-21' });
    expect(
      schedulerEventDateSpan(
        event({ start: '2026-12-20T22:30:00Z', end: '2026-12-20T23:30:00Z' }),
        'Asia/Tokyo',
      ),
    ).toEqual({ start: '2026-12-21', end: '2026-12-21' });
  });

  it('uses exclusive date-only bounds for all-day events', () => {
    expect(
      schedulerEventDateSpan(
        event({ allDay: true, start: '2026-12-21', end: '2026-12-24' }),
        'UTC',
      ),
    ).toEqual({ start: '2026-12-21', end: '2026-12-23' });
    expect(
      schedulerEventDateSpan(
        event({ allDay: true, start: '2026-12-21', end: '2026-12-24' }),
        'America/New_York',
      ),
    ).toEqual({ start: '2026-12-21', end: '2026-12-23' });
  });

  it('rejects invalid or reversed event bounds', () => {
    expect(schedulerEventDateSpan(event({ end: '2026-12-20T09:00:00Z' }), 'UTC')).toBeNull();
    expect(
      schedulerEventDateSpan(
        event({ allDay: true, start: '2026-12-22', end: '2026-12-21' }),
        'UTC',
      ),
    ).toBeNull();
    expect(schedulerEventDateSpan(event({ start: 'bad' }), 'UTC')).toBeNull();
  });
});
