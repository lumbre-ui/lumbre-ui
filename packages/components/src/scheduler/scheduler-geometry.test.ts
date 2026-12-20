import { describe, expect, it } from 'vitest';
import {
  SCHEDULER_DAY_MINUTES,
  assignSchedulerLanes,
  availableSlotWindows,
  buildSchedulerLanes,
  clampSchedulerMinutes,
  clipSchedulerMinuteRange,
  eventDaySegments,
  findSchedulerTimeSlot,
  formatSchedulerClock,
  generateSchedulerTimeSlots,
  intersectSchedulerMinuteRanges,
  isSchedulerRangeWithinWindows,
  layoutOverlapColumns,
  layoutOverlapStack,
  layoutSchedulerAllDayRows,
  layoutSchedulerOverlaps,
  mergeSchedulerMinuteRanges,
  minutesToPixels,
  moveSchedulerTimeRange,
  parseSchedulerClock,
  pixelsPerMinuteForHeight,
  pixelsToMinutes,
  positionSchedulerMinuteRange,
  resizeSchedulerTimeRange,
  resourceLaneFor,
  schedulerAvailabilityBounds,
  schedulerMinuteRangesOverlap,
  snapSchedulerMinutes,
  snapSchedulerTimeRange,
  snapSchedulerWallMinutes,
  workingHourWindows,
} from './scheduler-geometry.js';
import type { SchedulerEvent, SchedulerResource, SchedulerSlot } from './scheduler-types.js';

const resource = (id: string): SchedulerResource => ({ id, title: id.toUpperCase() });
const slot = (overrides: Partial<SchedulerSlot>): SchedulerSlot => ({
  id: 'slot-1',
  start: '2026-12-20T10:00:00Z',
  end: '2026-12-20T10:30:00Z',
  ...overrides,
});
const event = (overrides: Partial<SchedulerEvent>): SchedulerEvent => ({
  id: 'event-1',
  title: 'Event',
  start: '2026-12-20T09:00:00Z',
  end: '2026-12-20T10:00:00Z',
  ...overrides,
});

describe('scheduler slots and pixel geometry', () => {
  it('generates time slots across the day and bounded spans', () => {
    const day = generateSchedulerTimeSlots();
    expect(day).toHaveLength(48);
    expect(day[0]).toEqual({ index: 0, startMinutes: 0, endMinutes: 30 });
    expect(day[47]).toEqual({ index: 47, startMinutes: 1410, endMinutes: 1440 });

    expect(
      generateSchedulerTimeSlots({ slotMinutes: 45, startMinute: 540, endMinute: 720 }),
    ).toEqual([
      { index: 0, startMinutes: 540, endMinutes: 585 },
      { index: 1, startMinutes: 585, endMinutes: 630 },
      { index: 2, startMinutes: 630, endMinutes: 675 },
      { index: 3, startMinutes: 675, endMinutes: 720 },
    ]);
    expect(
      generateSchedulerTimeSlots({ slotMinutes: 30, startMinute: 600, endMinute: 645 }),
    ).toEqual([
      { index: 0, startMinutes: 600, endMinutes: 630 },
      { index: 1, startMinutes: 630, endMinutes: 645 },
    ]);
    expect(generateSchedulerTimeSlots({ startMinute: 800, endMinute: 700 })).toEqual([]);
    expect(
      generateSchedulerTimeSlots({ slotMinutes: 0, startMinute: -50, endMinute: 9999 })[0],
    ).toMatchObject({ startMinutes: 0, endMinutes: 30 });
  });

  it('finds the half-open slot that contains a minute', () => {
    const slots = generateSchedulerTimeSlots({ slotMinutes: 30, endMinute: 120 });
    expect(findSchedulerTimeSlot(slots, 0)?.index).toBe(0);
    expect(findSchedulerTimeSlot(slots, 29.9)?.index).toBe(0);
    expect(findSchedulerTimeSlot(slots, 30)?.index).toBe(1);
    expect(findSchedulerTimeSlot(slots, 120)).toBeNull();
    expect(findSchedulerTimeSlot(slots, -1)).toBeNull();
    expect(findSchedulerTimeSlot(slots, Number.NaN)).toBeNull();
  });

  it('converts between minutes and pixels and clips to the day axis', () => {
    expect(minutesToPixels(90, 2)).toBe(180);
    expect(pixelsToMinutes(180, 2)).toBe(90);
    expect(pixelsPerMinuteForHeight(1440)).toBe(1);
    expect(pixelsPerMinuteForHeight(720)).toBe(0.5);
    expect(pixelsPerMinuteForHeight(0)).toBe(0);
    expect(minutesToPixels(10, 0)).toBe(0);
    expect(pixelsToMinutes(10, 0)).toBe(0);
    expect(clampSchedulerMinutes(1500)).toBe(SCHEDULER_DAY_MINUTES);
    expect(clampSchedulerMinutes(-5)).toBe(0);
    expect(clampSchedulerMinutes(Number.NaN)).toBe(0);

    expect(positionSchedulerMinuteRange({ startMinutes: 540, endMinutes: 630 }, 1)).toEqual({
      startMinutes: 540,
      endMinutes: 630,
      top: 540,
      height: 90,
    });
    expect(positionSchedulerMinuteRange({ startMinutes: -60, endMinutes: 60 }, 2)).toEqual({
      startMinutes: 0,
      endMinutes: 60,
      top: 0,
      height: 120,
    });
    expect(positionSchedulerMinuteRange({ startMinutes: 1400, endMinutes: 1500 }, 1)).toEqual({
      startMinutes: 1400,
      endMinutes: 1440,
      top: 1400,
      height: 40,
    });
    expect(positionSchedulerMinuteRange({ startMinutes: 1500, endMinutes: 1600 }, 1)).toBeNull();
    expect(positionSchedulerMinuteRange({ startMinutes: 0, endMinutes: 60 }, 0)).toBeNull();
    expect(
      clipSchedulerMinuteRange(
        { startMinutes: 60, endMinutes: 30 },
        { startMinutes: 0, endMinutes: 45 },
      ),
    ).toEqual({ startMinutes: 30, endMinutes: 45 });
  });
});

describe('scheduler snapping', () => {
  it('snaps minutes with round, floor and ceil modes', () => {
    expect(snapSchedulerMinutes(7, 15)).toBe(0);
    expect(snapSchedulerMinutes(8, 15)).toBe(15);
    expect(snapSchedulerMinutes(23, 15, 'floor')).toBe(15);
    expect(snapSchedulerMinutes(16, 15, 'ceil')).toBe(30);
    expect(snapSchedulerMinutes(16, 0)).toBe(16);
    expect(snapSchedulerMinutes(Number.NaN, 15)).toBe(0);
    expect(snapSchedulerWallMinutes(1500, { step: 15 })).toBe(1440);
    expect(snapSchedulerWallMinutes(-20, { step: 15 })).toBe(0);
    expect(snapSchedulerWallMinutes(552, { step: 15, min: 540, max: 600 })).toBe(555);
  });

  it('snaps ranges and enforces duration and bounds', () => {
    expect(snapSchedulerTimeRange(548, 608, { step: 15 })).toEqual({
      startMinutes: 555,
      endMinutes: 615,
    });
    expect(snapSchedulerTimeRange(600, 600, { step: 15, minDuration: 30 })).toEqual({
      startMinutes: 600,
      endMinutes: 630,
    });
    expect(snapSchedulerTimeRange(1420, 1440, { step: 15, minDuration: 30 })).toEqual({
      startMinutes: 1410,
      endMinutes: 1440,
    });
    expect(
      snapSchedulerTimeRange(540, 600, { step: 15, minDuration: 30, min: 540, max: 600 }),
    ).toEqual({ startMinutes: 540, endMinutes: 600 });
    expect(snapSchedulerTimeRange(120, 60, { step: 15 })).toEqual({
      startMinutes: 60,
      endMinutes: 120,
    });
  });

  it('moves ranges preserving duration and snaps the start', () => {
    expect(moveSchedulerTimeRange({ startMinutes: 540, endMinutes: 600 }, 30)).toEqual({
      startMinutes: 570,
      endMinutes: 630,
    });
    expect(moveSchedulerTimeRange({ startMinutes: 540, endMinutes: 600 }, -1000)).toEqual({
      startMinutes: 0,
      endMinutes: 60,
    });
    expect(moveSchedulerTimeRange({ startMinutes: 1380, endMinutes: 1440 }, 60)).toEqual({
      startMinutes: 1380,
      endMinutes: 1440,
    });
    expect(
      moveSchedulerTimeRange({ startMinutes: 540, endMinutes: 600 }, 10, {
        step: 15,
        min: 540,
        max: 660,
      }),
    ).toEqual({ startMinutes: 555, endMinutes: 615 });
    expect(
      moveSchedulerTimeRange({ startMinutes: 540, endMinutes: 600 }, -20, {
        step: 15,
        min: 540,
        max: 660,
      }),
    ).toEqual({ startMinutes: 540, endMinutes: 600 });
  });

  it('resizes each edge with snapping, bounds and minimum duration', () => {
    expect(resizeSchedulerTimeRange({ startMinutes: 540, endMinutes: 600 }, 'start', -10)).toEqual({
      startMinutes: 525,
      endMinutes: 600,
    });
    expect(resizeSchedulerTimeRange({ startMinutes: 540, endMinutes: 600 }, 'end', 30)).toEqual({
      startMinutes: 540,
      endMinutes: 630,
    });
    expect(
      resizeSchedulerTimeRange({ startMinutes: 540, endMinutes: 600 }, 'start', 90, {
        step: 15,
        minDuration: 30,
      }),
    ).toEqual({ startMinutes: 570, endMinutes: 600 });
    expect(
      resizeSchedulerTimeRange({ startMinutes: 540, endMinutes: 600 }, 'end', -90, {
        step: 15,
        minDuration: 30,
      }),
    ).toEqual({
      startMinutes: 540,
      endMinutes: 570,
    });
    expect(
      resizeSchedulerTimeRange({ startMinutes: 540, endMinutes: 600 }, 'end', 1000, { step: 15 }),
    ).toEqual({ startMinutes: 540, endMinutes: 1440 });
  });
});

describe('scheduler overlap layout', () => {
  it('keeps adjacent and non-overlapping events at full width', () => {
    const boxes = layoutOverlapColumns([
      { id: 'a', startMinutes: 540, endMinutes: 600 },
      { id: 'b', startMinutes: 600, endMinutes: 660 },
      { id: 'c', startMinutes: 700, endMinutes: 720 },
    ]);
    expect(boxes.map((box) => box.item.id)).toEqual(['a', 'b', 'c']);
    expect(boxes.every((box) => box.columns === 1 && box.width === 1 && box.offset === 0)).toBe(
      true,
    );
  });

  it('assigns side-by-side columns for overlaps and clusters', () => {
    const boxes = layoutOverlapColumns([
      { id: 'b', startMinutes: 570, endMinutes: 630 },
      { id: 'a', startMinutes: 540, endMinutes: 660 },
    ]);
    expect(boxes.map((box) => box.item.id)).toEqual(['a', 'b']);
    expect(boxes[0]).toMatchObject({ column: 0, columns: 2, offset: 0, width: 0.5 });
    expect(boxes[1]).toMatchObject({ column: 1, columns: 2, offset: 0.5, width: 0.5 });

    const chain = layoutOverlapColumns([
      { id: 'a', startMinutes: 540, endMinutes: 720 },
      { id: 'b', startMinutes: 570, endMinutes: 660 },
      { id: 'c', startMinutes: 690, endMinutes: 750 },
    ]);
    expect(chain.map((box) => box.item.id)).toEqual(['a', 'b', 'c']);
    expect(chain.map((box) => box.column)).toEqual([0, 1, 1]);
    expect(chain.every((box) => box.columns === 2 && box.width === 0.5)).toBe(true);

    const separated = layoutOverlapColumns([
      { id: 'a', startMinutes: 540, endMinutes: 600 },
      { id: 'b', startMinutes: 570, endMinutes: 630 },
      { id: 'c', startMinutes: 700, endMinutes: 760 },
      { id: 'd', startMinutes: 720, endMinutes: 780 },
    ]);
    expect(separated.map((box) => box.columns)).toEqual([2, 2, 2, 2]);
    expect(separated.map((box) => box.column)).toEqual([0, 1, 0, 1]);
    expect(separated.map((box) => box.order)).toEqual([0, 1, 2, 3]);
  });

  it('filters invalid input, clips the day and breaks ties deterministically', () => {
    const boxes = layoutOverlapColumns([
      { id: 'z', startMinutes: 540, endMinutes: 540 },
      { id: 'b', startMinutes: 540, endMinutes: 600 },
      { id: 'a', startMinutes: 540, endMinutes: 600 },
      { id: 'clip', startMinutes: 1400, endMinutes: 1500 },
      { id: 'nan', startMinutes: Number.NaN, endMinutes: 600 },
    ]);
    expect(boxes.map((box) => box.item.id)).toEqual(['a', 'b', 'clip']);
    expect(boxes[2]).toMatchObject({ startMinutes: 1400, endMinutes: 1440, columns: 1 });
  });

  it('stacks events in deterministic order with cluster stagger indexes', () => {
    const boxes = layoutOverlapStack([
      { id: 'short', startMinutes: 540, endMinutes: 600 },
      { id: 'long', startMinutes: 540, endMinutes: 660 },
      { id: 'later', startMinutes: 570, endMinutes: 630 },
      { id: 'next', startMinutes: 700, endMinutes: 740 },
    ]);
    expect(boxes.map((box) => box.item.id)).toEqual(['long', 'short', 'later', 'next']);
    expect(boxes.map((box) => box.stackIndex)).toEqual([0, 1, 2, 0]);
    expect(boxes.map((box) => box.order)).toEqual([0, 1, 2, 3]);
    expect(
      boxes.every(
        (box) => box.column === 0 && box.columns === 1 && box.width === 1 && box.offset === 0,
      ),
    ).toBe(true);

    expect(
      layoutSchedulerOverlaps(
        [
          { id: 'a', startMinutes: 540, endMinutes: 600 },
          { id: 'b', startMinutes: 600, endMinutes: 660 },
        ],
        { strategy: 'stack' },
      ).map((box) => box.stackIndex),
    ).toEqual([0, 0]);
  });
});

describe('scheduler all-day row layout', () => {
  it('packs inclusive multi-day ranges into rows and shares cluster heights', () => {
    const boxes = layoutSchedulerAllDayRows([
      { item: 'D', range: { start: '2026-12-24', end: '2026-12-25' } },
      { item: 'A', range: { start: '2026-12-20', end: '2026-12-23' } },
      { item: 'C', range: { start: '2026-12-22', end: '2026-12-25' } },
      { item: 'B', range: { start: '2026-12-21', end: '2026-12-22' } },
      { item: 'bad', range: { start: 'bad', end: 'bad' } },
    ]);
    expect(boxes.map((box) => box.item)).toEqual(['A', 'B', 'C', 'D']);
    expect(boxes.map((box) => box.row)).toEqual([0, 1, 2, 0]);
    expect(boxes.map((box) => box.rows)).toEqual([3, 3, 3, 3]);
  });

  it('resets rows after non-overlapping clusters and sorts longer ranges first', () => {
    const boxes = layoutSchedulerAllDayRows([
      { item: 'one', range: { start: '2026-12-20', end: '2026-12-20' } },
      { item: 'long', range: { start: '2026-12-20', end: '2026-12-22' } },
      { item: 'next', range: { start: '2026-12-23', end: '2026-12-24' } },
    ]);
    expect(boxes.map((box) => box.item)).toEqual(['long', 'one', 'next']);
    expect(boxes.map((box) => box.row)).toEqual([0, 1, 0]);
    expect(boxes.map((box) => box.rows)).toEqual([2, 2, 1]);
  });
});

describe('scheduler event day segments', () => {
  it('splits timed multi-day events and flags continuations', () => {
    const segments = eventDaySegments(
      event({ start: '2026-12-20T22:30:00Z', end: '2026-12-21T01:30:00Z' }),
      { timeZone: 'UTC' },
    );
    expect(segments).toEqual([
      {
        date: '2026-12-20',
        allDay: false,
        startMinutes: 1350,
        endMinutes: 1440,
        continuesBefore: false,
        continuesAfter: true,
      },
      {
        date: '2026-12-21',
        allDay: false,
        startMinutes: 0,
        endMinutes: 90,
        continuesBefore: true,
        continuesAfter: false,
      },
    ]);
    expect(
      eventDaySegments(event({ start: '2026-12-20T22:30:00Z', end: '2026-12-21T01:30:00Z' }), {
        timeZone: 'UTC',
        range: { start: '2026-12-21', end: '2026-12-21' },
      }),
    ).toEqual([
      {
        date: '2026-12-21',
        allDay: false,
        startMinutes: 0,
        endMinutes: 90,
        continuesBefore: true,
        continuesAfter: false,
      },
    ]);
  });

  it('keeps an event ending at local midnight inside the previous day', () => {
    expect(
      eventDaySegments(event({ start: '2026-12-20T23:00:00Z', end: '2026-12-21T00:00:00Z' }), {
        timeZone: 'UTC',
      }),
    ).toEqual([
      {
        date: '2026-12-20',
        allDay: false,
        startMinutes: 1380,
        endMinutes: 1440,
        continuesBefore: false,
        continuesAfter: false,
      },
    ]);
  });

  it('projects DST transitions on the fixed wall-clock axis', () => {
    expect(
      eventDaySegments(event({ start: '2026-03-08T06:30:00Z', end: '2026-03-08T08:30:00Z' }), {
        timeZone: 'America/New_York',
      }),
    ).toEqual([
      {
        date: '2026-03-08',
        allDay: false,
        startMinutes: 90,
        endMinutes: 270,
        continuesBefore: false,
        continuesAfter: false,
      },
    ]);
    expect(
      eventDaySegments(event({ start: '2026-11-01T05:30:00Z', end: '2026-11-01T07:30:00Z' }), {
        timeZone: 'America/New_York',
      }),
    ).toEqual([
      {
        date: '2026-11-01',
        allDay: false,
        startMinutes: 90,
        endMinutes: 150,
        continuesBefore: false,
        continuesAfter: false,
      },
    ]);
  });

  it('emits whole-day all-day segments clipped to the range', () => {
    const segments = eventDaySegments(
      event({ allDay: true, start: '2026-12-21', end: '2026-12-24' }),
    );
    expect(segments.map((segment) => segment.date)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
    ]);
    expect(segments[0]).toEqual({
      date: '2026-12-21',
      allDay: true,
      startMinutes: 0,
      endMinutes: 1440,
      continuesBefore: false,
      continuesAfter: true,
    });
    expect(segments[2]).toMatchObject({ continuesBefore: true, continuesAfter: false });

    expect(
      eventDaySegments(event({ allDay: true, start: '2026-12-21', end: '2026-12-24' }), {
        range: { start: '2026-12-22', end: '2026-12-22' },
      }),
    ).toHaveLength(1);
    expect(
      eventDaySegments(event({ allDay: true, start: '2026-12-21', end: '2026-12-24' }), {
        range: { start: '2026-12-25', end: '2026-12-26' },
      }),
    ).toEqual([]);
  });

  it('returns nothing for invalid events or ranges', () => {
    expect(eventDaySegments(event({ end: '2026-12-20T09:00:00Z' }))).toEqual([]);
    expect(eventDaySegments(event({ start: 'bad' }))).toEqual([]);
    expect(eventDaySegments(event({}), { range: { start: 'bad', end: 'bad' } })).toEqual([]);
    expect(
      eventDaySegments(event({ allDay: true, start: '2026-12-22', end: '2026-12-21' })),
    ).toEqual([]);
  });
});

describe('scheduler resource lanes', () => {
  it('builds implicit, declared and unassigned lanes', () => {
    expect(buildSchedulerLanes([])).toEqual([
      { resourceId: null, resource: null, unassigned: false, index: 0 },
    ]);
    const declared = buildSchedulerLanes([
      resource('room-a'),
      resource('room-a'),
      { id: '', title: 'Invalid' },
      resource('room-b'),
    ]);
    expect(declared.map((lane) => lane.resourceId)).toEqual(['room-a', 'room-b']);
    expect(declared.map((lane) => lane.index)).toEqual([0, 1]);
    expect(buildSchedulerLanes([resource('room-a')], { includeUnassigned: true })).toHaveLength(2);
    expect(buildSchedulerLanes([], { includeUnassigned: true })).toHaveLength(1);
  });

  it('assigns items to declared and trailing unassigned lanes without dropping', () => {
    const items = [
      { id: 'a', resourceId: 'room-b' },
      { id: 'b' },
      { id: 'c', resourceId: 'unknown' },
      { id: 'd', resourceId: 'room-a' },
    ];
    const groups = assignSchedulerLanes(items, [resource('room-a'), resource('room-b')]);
    expect(groups.map((group) => group.lane.resourceId)).toEqual(['room-a', 'room-b', null]);
    expect(groups[0]?.items.map((item) => item.id)).toEqual(['d']);
    expect(groups[1]?.items.map((item) => item.id)).toEqual(['a']);
    expect(groups[2]?.items.map((item) => item.id)).toEqual(['b', 'c']);
    expect(groups[2]?.lane.unassigned).toBe(true);
    expect(groups[2]?.lane.index).toBe(2);

    const shared = assignSchedulerLanes(items, []);
    expect(shared).toHaveLength(1);
    expect(shared[0]?.lane.resourceId).toBeNull();
    expect(shared[0]?.items.map((item) => item.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(
      assignSchedulerLanes([{ id: 'only', resourceId: 'room-a' }], [resource('room-a')]),
    ).toHaveLength(1);
  });

  it('resolves lane fallbacks for unknown and implicit resources', () => {
    const lanes = buildSchedulerLanes([resource('room-a')], { includeUnassigned: true });
    expect(resourceLaneFor('room-a', lanes)?.resourceId).toBe('room-a');
    expect(resourceLaneFor('missing', lanes)?.unassigned).toBe(true);
    expect(resourceLaneFor(undefined, lanes)?.unassigned).toBe(true);
    const implicit = buildSchedulerLanes([]);
    expect(resourceLaneFor('anything', implicit)?.resourceId).toBeNull();
    expect(resourceLaneFor('missing', buildSchedulerLanes([resource('room-a')]))).toBeNull();
  });
});

describe('scheduler clocks, ranges and availability bounds', () => {
  it('parses and formats clock minutes including 24:00', () => {
    expect(parseSchedulerClock('09:30')).toBe(570);
    expect(parseSchedulerClock('9:05')).toBe(545);
    expect(parseSchedulerClock('24:00')).toBe(1440);
    expect(parseSchedulerClock('24:01')).toBeNull();
    expect(parseSchedulerClock('12:60')).toBeNull();
    expect(parseSchedulerClock('bad')).toBeNull();
    expect(formatSchedulerClock(570)).toBe('09:30');
    expect(formatSchedulerClock(1440)).toBe('24:00');
    expect(formatSchedulerClock(-5)).toBe('00:00');
    expect(formatSchedulerClock(Number.NaN)).toBe('00:00');
  });

  it('merges, intersects and tests minute ranges', () => {
    expect(
      mergeSchedulerMinuteRanges([
        { startMinutes: 600, endMinutes: 660 },
        { startMinutes: 540, endMinutes: 570 },
        { startMinutes: 570, endMinutes: 600 },
        { startMinutes: 700, endMinutes: 700 },
        { startMinutes: Number.NaN, endMinutes: 10 },
      ]),
    ).toEqual([{ startMinutes: 540, endMinutes: 660 }]);
    expect(
      mergeSchedulerMinuteRanges([
        { startMinutes: 540, endMinutes: 600 },
        { startMinutes: 570, endMinutes: 630 },
      ]),
    ).toEqual([{ startMinutes: 540, endMinutes: 630 }]);

    const left = [
      { startMinutes: 540, endMinutes: 600 },
      { startMinutes: 660, endMinutes: 720 },
    ];
    const right = [
      { startMinutes: 570, endMinutes: 690 },
      { startMinutes: 700, endMinutes: 760 },
    ];
    expect(intersectSchedulerMinuteRanges(left, right)).toEqual([
      { startMinutes: 570, endMinutes: 600 },
      { startMinutes: 660, endMinutes: 690 },
      { startMinutes: 700, endMinutes: 720 },
    ]);
    expect(
      schedulerMinuteRangesOverlap(
        { startMinutes: 540, endMinutes: 600 },
        { startMinutes: 570, endMinutes: 630 },
      ),
    ).toBe(true);
    expect(
      schedulerMinuteRangesOverlap(
        { startMinutes: 540, endMinutes: 600 },
        { startMinutes: 600, endMinutes: 630 },
      ),
    ).toBe(false);
    expect(isSchedulerRangeWithinWindows({ startMinutes: 550, endMinutes: 590 }, left)).toBe(true);
    expect(isSchedulerRangeWithinWindows({ startMinutes: 590, endMinutes: 670 }, left)).toBe(false);
    expect(isSchedulerRangeWithinWindows({ startMinutes: 600, endMinutes: 600 }, left)).toBe(false);
    const fullDay = [{ startMinutes: 0, endMinutes: SCHEDULER_DAY_MINUTES }];
    expect(
      isSchedulerRangeWithinWindows({ startMinutes: 1400, endMinutes: 1500 }, fullDay),
    ).toBe(false);
    expect(isSchedulerRangeWithinWindows({ startMinutes: -30, endMinutes: 30 }, fullDay)).toBe(
      false,
    );
    expect(
      isSchedulerRangeWithinWindows({ startMinutes: 0, endMinutes: 1440 }, fullDay),
    ).toBe(true);
  });

  it('resolves working-hour windows per date with all-day defaults', () => {
    const office = [
      { daysOfWeek: [1, 2, 3, 4, 5], start: '09:00', end: '17:00' },
      { start: '13:00', end: '14:00' },
    ];
    expect(workingHourWindows(undefined, '2026-12-21')).toEqual([
      { startMinutes: 0, endMinutes: 1440 },
    ]);
    expect(workingHourWindows([], '2026-12-21')).toEqual([{ startMinutes: 0, endMinutes: 1440 }]);
    expect(workingHourWindows(office, '2026-12-21')).toEqual([
      { startMinutes: 540, endMinutes: 1020 },
    ]);
    expect(workingHourWindows([office[0]!], '2026-12-20')).toEqual([]);
    expect(
      workingHourWindows(
        [
          { daysOfWeek: [0], start: '12:00', end: '24:00' },
          { daysOfWeek: [0], start: '08:00', end: '12:00' },
          { daysOfWeek: [0], start: '18:00', end: '17:00' },
          { daysOfWeek: [0], start: 'bad', end: 'bad' },
        ],
        '2026-12-20',
      ),
    ).toEqual([{ startMinutes: 480, endMinutes: 1440 }]);
    expect(workingHourWindows(office, 'bad')).toEqual([]);
  });

  it('projects available slots by resource, status and time zone', () => {
    const slots: SchedulerSlot[] = [
      slot({
        id: 'a',
        resourceId: 'room-a',
        start: '2026-12-20T10:00:00Z',
        end: '2026-12-20T11:00:00Z',
      }),
      slot({
        id: 'b',
        resourceId: 'room-a',
        start: '2026-12-20T10:30:00Z',
        end: '2026-12-20T11:30:00Z',
      }),
      slot({
        id: 'c',
        resourceId: 'room-a',
        status: 'unavailable',
        start: '2026-12-20T12:00:00Z',
        end: '2026-12-20T13:00:00Z',
      }),
      slot({
        id: 'd',
        resourceId: 'room-a',
        status: 'pending',
        start: '2026-12-20T13:00:00Z',
        end: '2026-12-20T14:00:00Z',
      }),
      slot({
        id: 'e',
        resourceId: 'room-b',
        start: '2026-12-20T10:00:00Z',
        end: '2026-12-20T10:30:00Z',
      }),
      slot({ id: 'f', start: '2026-12-20T15:00:00Z', end: '2026-12-20T15:30:00Z' }),
      slot({ id: 'g', resourceId: 'room-a', start: 'bad', end: 'bad' }),
    ];
    expect(availableSlotWindows(slots, '2026-12-20', 'UTC')).toEqual([
      { startMinutes: 600, endMinutes: 690 },
      { startMinutes: 900, endMinutes: 930 },
    ]);
    expect(availableSlotWindows(slots, '2026-12-20', 'UTC', 'room-a')).toEqual([
      { startMinutes: 600, endMinutes: 690 },
    ]);
    expect(availableSlotWindows(slots, '2026-12-20', 'UTC', null)).toEqual([
      { startMinutes: 900, endMinutes: 930 },
    ]);
    expect(availableSlotWindows(slots, '2026-12-20', 'Europe/Madrid', 'room-a')).toEqual([
      { startMinutes: 660, endMinutes: 750 },
    ]);
    expect(
      availableSlotWindows(
        [
          slot({
            id: 'midnight',
            start: '2026-12-20T22:30:00Z',
            end: '2026-12-21T01:00:00Z',
          }),
        ],
        '2026-12-21',
        'UTC',
      ),
    ).toEqual([{ startMinutes: 0, endMinutes: 60 }]);
  });

  it('intersects working hours with available slots for availability bounds', () => {
    const workingHours = [{ daysOfWeek: [0], start: '09:00', end: '12:00' }];
    const slots = [
      slot({ resourceId: 'room-a', start: '2026-12-20T08:00:00Z', end: '2026-12-20T10:00:00Z' }),
      slot({ resourceId: 'room-a', start: '2026-12-20T11:00:00Z', end: '2026-12-20T13:00:00Z' }),
    ];
    expect(
      schedulerAvailabilityBounds({
        date: '2026-12-20',
        timeZone: 'UTC',
        resourceId: 'room-a',
        workingHours,
        slots,
      }),
    ).toEqual([
      { startMinutes: 540, endMinutes: 600 },
      { startMinutes: 660, endMinutes: 720 },
    ]);
    expect(
      schedulerAvailabilityBounds({ date: '2026-12-20', timeZone: 'UTC', workingHours }),
    ).toEqual([{ startMinutes: 540, endMinutes: 720 }]);
    expect(
      schedulerAvailabilityBounds({
        date: '2026-12-20',
        timeZone: 'UTC',
        workingHours,
        slots: [],
      }),
    ).toEqual([{ startMinutes: 540, endMinutes: 720 }]);
    expect(
      schedulerAvailabilityBounds({
        date: '2026-12-21',
        timeZone: 'UTC',
        workingHours,
        slots,
      }),
    ).toEqual([]);
    expect(
      schedulerAvailabilityBounds({
        date: '2026-12-20',
        timeZone: 'UTC',
        slots: [
          slot({
            resourceId: 'room-b',
            start: '2026-12-20T09:00:00Z',
            end: '2026-12-20T10:00:00Z',
          }),
        ],
      }),
    ).toEqual([{ startMinutes: 540, endMinutes: 600 }]);
    expect(schedulerAvailabilityBounds({ date: 'bad', timeZone: 'UTC' })).toEqual([]);
  });
});
