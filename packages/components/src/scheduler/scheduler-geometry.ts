import type {
  SchedulerDateRange,
  SchedulerEvent,
  SchedulerOverlapStrategy,
  SchedulerResource,
  SchedulerSlot,
} from './scheduler-types.js';
import {
  addSchedulerDays,
  instantToZonedParts,
  isSchedulerDate,
  normalizeSchedulerDateRange,
  parseSchedulerDate,
  parseSchedulerInstant,
  resolveSchedulerTimeZone,
  schedulerDateWeekday,
  schedulerEventDateSpan,
} from './scheduler-date.js';

/** Minutes in the fixed 24-hour scheduler wall-clock axis. */
export const SCHEDULER_DAY_MINUTES = 1440;

const DEFAULT_SLOT_MINUTES = 30;
const DEFAULT_SNAP_MINUTES = 15;

/** Half-open wall-clock minute interval `[startMinutes, endMinutes)`. */
export interface SchedulerMinuteRange {
  /** Inclusive start minute, 0–1440. */
  startMinutes: number;
  /** Exclusive end minute, 0–1440. */
  endMinutes: number;
}

/** One generated time-grid row. */
export interface SchedulerTimeSlot extends SchedulerMinuteRange {
  /** Zero-based slot index. */
  index: number;
}

/** One local-day slice of a timed or all-day event. */
export interface SchedulerDaySegment extends SchedulerMinuteRange {
  /** Local calendar date (`YYYY-MM-DD`) in the view time zone. */
  date: string;
  /** Whether the segment belongs to the all-day band. */
  allDay: boolean;
  /** Whether the event started on an earlier local day. */
  continuesBefore: boolean;
  /** Whether the event continues into a later local day. */
  continuesAfter: boolean;
}

/** Pixel box for a wall-clock range. */
export interface SchedulerPixelBox extends SchedulerMinuteRange {
  /** Pixels from the top of the 24-hour axis. */
  top: number;
  /** Box height in pixels. */
  height: number;
}

/** Input item for the timed-event overlap layout. */
export interface SchedulerLayoutItem {
  /** Stable item identifier used for deterministic ordering. */
  id: string;
  /** Start wall-clock minute in the local day. */
  startMinutes: number;
  /** Exclusive end wall-clock minute in the local day. */
  endMinutes: number;
}

/** Computed overlap placement for one timed item. */
export interface SchedulerOverlapBox<T extends SchedulerLayoutItem = SchedulerLayoutItem> {
  /** Original item passed to the layout. */
  item: T;
  /** Clamped start minute used for layout. */
  startMinutes: number;
  /** Clamped exclusive end minute used for layout. */
  endMinutes: number;
  /** Zero-based column for the `columns` strategy; always 0 for `stack`. */
  column: number;
  /** Total columns in the overlap cluster for `columns`; 1 for `stack`. */
  columns: number;
  /** Inline offset as a fraction of the lane width, 0–1. */
  offset: number;
  /** Inline width as a fraction of the lane width, 0–1. */
  width: number;
  /** Zero-based deterministic paint order. */
  order: number;
  /** Zero-based stagger index within an overlapping cluster for `stack`. */
  stackIndex: number;
}

/** Input item for all-day row packing. */
export interface SchedulerAllDayInput<T = unknown> {
  /** Original event or item. */
  item: T;
  /** Inclusive calendar-day range covered by the item. */
  range: SchedulerDateRange;
}

/** Row assignment for one all-day item. */
export interface SchedulerAllDayBox<T = unknown> {
  /** Original item passed to the layout. */
  item: T;
  /** Normalized inclusive calendar-day range. */
  range: SchedulerDateRange;
  /** Zero-based row inside the all-day band. */
  row: number;
  /** Total rows in the item's overlap cluster. */
  rows: number;
}

/** Snapping modes for wall-clock minute values. */
export type SchedulerSnapMode = 'round' | 'floor' | 'ceil';

/** Options for snapping minute values and ranges. */
export interface SchedulerSnapOptions {
  /** Snap increment in minutes. Defaults to 15. */
  step?: number;
  /** Minimum duration in minutes. Defaults to `step`. */
  minDuration?: number;
  /** Minimum minute bound, inclusive. Defaults to 0. */
  min?: number;
  /** Maximum minute bound, inclusive. Defaults to 1440. */
  max?: number;
  /** Rounding mode. Defaults to `round`. */
  mode?: SchedulerSnapMode;
}

/** One resource lane, including the optional unassigned lane. */
export interface SchedulerLane {
  /** Resource identifier, or `null` for the implicit/unassigned lane. */
  resourceId: string | null;
  /** Resource model for declared lanes, or `null` for implicit/unassigned lanes. */
  resource: SchedulerResource | null;
  /** Whether the lane collects missing or unmatched resource identifiers. */
  unassigned: boolean;
  /** Zero-based lane position. */
  index: number;
}

/** Any controlled item with an optional resource identifier. */
export interface SchedulerLaneItem {
  /** Resource lane identifier. */
  resourceId?: string;
}

/** Items assigned to one lane, preserving input order. */
export interface SchedulerLaneGroup<T extends SchedulerLaneItem = SchedulerLaneItem> {
  /** Lane metadata. */
  lane: SchedulerLane;
  /** Items assigned to the lane. */
  items: T[];
}

/** Recurring local working-hours rule for a calendar weekday set. */
export interface SchedulerWorkingHours {
  /** Included ISO weekdays (0 Sunday … 6 Saturday). Omitted/empty means all days. */
  daysOfWeek?: readonly number[];
  /** Local inclusive start clock time, `HH:mm`. */
  start: string;
  /** Local exclusive end clock time, `HH:mm` (24:00 allowed). */
  end: string;
}

/** Input for computing availability windows on one local day. */
export interface SchedulerAvailabilityOptions {
  /** Local calendar date (`YYYY-MM-DD`). */
  date: string;
  /** IANA display time zone used to project controlled slots. */
  timeZone: string;
  /** Optional resource filter; `null` matches slots without a resource. */
  resourceId?: string | null;
  /** Working-hours rules. Omitted/empty keeps the whole day allowed. */
  workingHours?: readonly SchedulerWorkingHours[];
  /** Controlled slots. When non-empty, available slots intersect working hours. */
  slots?: readonly SchedulerSlot[];
}

function finiteOr(value: number | undefined, fallback: number): number {
  return value !== undefined && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Clamps a minute value to inclusive bounds; non-finite values use `min`. */
export function clampSchedulerMinutes(value: number, min = 0, max = SCHEDULER_DAY_MINUTES): number {
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  return Number.isFinite(value) ? clamp(value, low, high) : low;
}

/** Generates time-grid slots for a day span, filling any partial final row. */
export function generateSchedulerTimeSlots(
  options: { slotMinutes?: number; startMinute?: number; endMinute?: number } = {},
): SchedulerTimeSlot[] {
  const rawStep = finiteOr(options.slotMinutes, DEFAULT_SLOT_MINUTES);
  const step = rawStep > 0 ? rawStep : DEFAULT_SLOT_MINUTES;
  const start = clamp(Math.trunc(finiteOr(options.startMinute, 0)), 0, SCHEDULER_DAY_MINUTES);
  const end = clamp(
    Math.trunc(finiteOr(options.endMinute, SCHEDULER_DAY_MINUTES)),
    0,
    SCHEDULER_DAY_MINUTES,
  );
  if (end <= start) return [];
  const slots: SchedulerTimeSlot[] = [];
  for (let cursor = start; cursor < end; cursor += step) {
    const next = Math.min(cursor + step, end);
    slots.push({
      index: slots.length,
      startMinutes: cursor,
      endMinutes: next,
    });
    if (next >= end) break;
  }
  return slots;
}

/** Finds the half-open time slot that contains a wall-clock minute. */
export function findSchedulerTimeSlot(
  slots: readonly SchedulerTimeSlot[],
  minute: number,
): SchedulerTimeSlot | null {
  if (!Number.isFinite(minute)) return null;
  return slots.find((slot) => minute >= slot.startMinutes && minute < slot.endMinutes) ?? null;
}

/** Converts wall-clock minutes to pixels for a given scale. */
export function minutesToPixels(minutes: number, pixelsPerMinute: number): number {
  if (!Number.isFinite(minutes) || !Number.isFinite(pixelsPerMinute) || pixelsPerMinute === 0) {
    return 0;
  }
  return minutes * pixelsPerMinute;
}

/** Converts pixels to wall-clock minutes for a given scale. */
export function pixelsToMinutes(pixels: number, pixelsPerMinute: number): number {
  if (!Number.isFinite(pixels) || !Number.isFinite(pixelsPerMinute) || pixelsPerMinute <= 0) {
    return 0;
  }
  return pixels / pixelsPerMinute;
}

/** Computes the pixel scale for a day axis of the given height. */
export function pixelsPerMinuteForHeight(dayHeight: number): number {
  if (!Number.isFinite(dayHeight) || dayHeight <= 0) return 0;
  return dayHeight / SCHEDULER_DAY_MINUTES;
}

/** Clips a minute range to optional inclusive bounds; returns `null` when empty. */
export function clipSchedulerMinuteRange(
  range: SchedulerMinuteRange,
  bounds: SchedulerMinuteRange = {
    startMinutes: 0,
    endMinutes: SCHEDULER_DAY_MINUTES,
  },
): SchedulerMinuteRange | null {
  if (
    !Number.isFinite(range?.startMinutes) ||
    !Number.isFinite(range?.endMinutes) ||
    !Number.isFinite(bounds?.startMinutes) ||
    !Number.isFinite(bounds?.endMinutes)
  ) {
    return null;
  }
  const boundStart = Math.min(bounds.startMinutes, bounds.endMinutes);
  const boundEnd = Math.max(bounds.startMinutes, bounds.endMinutes);
  const start = Math.max(Math.min(range.startMinutes, range.endMinutes), boundStart);
  const end = Math.min(Math.max(range.startMinutes, range.endMinutes), boundEnd);
  return end > start ? { startMinutes: start, endMinutes: end } : null;
}

/** Positions a minute range on a pixel axis, clipping to the 24-hour day. */
export function positionSchedulerMinuteRange(
  range: SchedulerMinuteRange,
  pixelsPerMinute: number,
): SchedulerPixelBox | null {
  if (!Number.isFinite(pixelsPerMinute) || pixelsPerMinute <= 0) return null;
  const clipped = clipSchedulerMinuteRange(range);
  if (!clipped) return null;
  return {
    ...clipped,
    top: minutesToPixels(clipped.startMinutes, pixelsPerMinute),
    height: minutesToPixels(clipped.endMinutes - clipped.startMinutes, pixelsPerMinute),
  };
}

/** Snaps a minute value to a step using round, floor or ceil mode. */
export function snapSchedulerMinutes(
  value: number,
  step: number,
  mode: SchedulerSnapMode = 'round',
): number {
  if (!Number.isFinite(value)) return 0;
  if (!Number.isFinite(step) || step <= 0) return value;
  const units = value / step;
  const snapped =
    mode === 'floor' ? Math.floor(units) : mode === 'ceil' ? Math.ceil(units) : Math.round(units);
  return snapped * step;
}

function resolveSnapOptions(options: SchedulerSnapOptions = {}): {
  step: number;
  min: number;
  max: number;
  minDuration: number;
  mode: SchedulerSnapMode;
} {
  const rawStep = finiteOr(options.step, DEFAULT_SNAP_MINUTES);
  const step = rawStep > 0 ? rawStep : DEFAULT_SNAP_MINUTES;
  const min = clamp(finiteOr(options.min, 0), 0, SCHEDULER_DAY_MINUTES);
  const max = clamp(finiteOr(options.max, SCHEDULER_DAY_MINUTES), min, SCHEDULER_DAY_MINUTES);
  const rawDuration = finiteOr(options.minDuration, step);
  const minDuration = Math.min(max - min, rawDuration > 0 ? rawDuration : step);
  return { step, min, max, minDuration, mode: options.mode ?? 'round' };
}

/** Clamps and snaps a wall-clock minute value to the configured grid and bounds. */
export function snapSchedulerWallMinutes(
  value: number,
  options: SchedulerSnapOptions = {},
): number {
  const cfg = resolveSnapOptions(options);
  if (!Number.isFinite(value)) return cfg.min;
  return clamp(snapSchedulerMinutes(value, cfg.step, cfg.mode), cfg.min, cfg.max);
}

function fitSnappedRange(
  start: number,
  end: number,
  cfg: ReturnType<typeof resolveSnapOptions>,
): SchedulerMinuteRange {
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return { startMinutes: cfg.min, endMinutes: cfg.min + cfg.minDuration };
  }
  let low = clamp(Math.min(start, end), cfg.min, cfg.max);
  let high = clamp(Math.max(start, end), cfg.min, cfg.max);
  if (high < low) [low, high] = [high, low];
  const available = cfg.max - cfg.min;
  let duration = Math.max(cfg.minDuration, high - low);
  duration = Math.min(duration, available);
  if (low + duration > cfg.max) low = cfg.max - duration;
  low = clamp(low, cfg.min, cfg.max);
  return { startMinutes: low, endMinutes: low + duration };
}

/** Snaps both edges of a minute range and enforces minimum duration and bounds. */
export function snapSchedulerTimeRange(
  start: number,
  end: number,
  options: SchedulerSnapOptions = {},
): SchedulerMinuteRange {
  const cfg = resolveSnapOptions(options);
  const snappedStart = snapSchedulerMinutes(Math.min(start, end), cfg.step, cfg.mode);
  const snappedEnd = snapSchedulerMinutes(Math.max(start, end), cfg.step, cfg.mode);
  return fitSnappedRange(snappedStart, snappedEnd, cfg);
}

/** Translates a minute range by a delta, preserving duration and snapping start. */
export function moveSchedulerTimeRange(
  range: SchedulerMinuteRange,
  deltaMinutes: number,
  options: SchedulerSnapOptions = {},
): SchedulerMinuteRange {
  const cfg = resolveSnapOptions(options);
  const rawDuration = Math.abs(range.endMinutes - range.startMinutes);
  const duration = Number.isFinite(rawDuration)
    ? clamp(rawDuration, cfg.minDuration, cfg.max - cfg.min)
    : cfg.minDuration;
  const baseStart = Math.min(range.startMinutes, range.endMinutes);
  const delta = Number.isFinite(deltaMinutes) ? deltaMinutes : 0;
  const snappedStart = snapSchedulerMinutes(baseStart + delta, cfg.step, cfg.mode);
  const start = clamp(snappedStart, cfg.min, cfg.max - duration);
  return { startMinutes: start, endMinutes: start + duration };
}

/** Resizes one edge of a minute range with snapping, bounds and minimum duration. */
export function resizeSchedulerTimeRange(
  range: SchedulerMinuteRange,
  edge: 'start' | 'end',
  deltaMinutes: number,
  options: SchedulerSnapOptions = {},
): SchedulerMinuteRange {
  const cfg = resolveSnapOptions(options);
  const base = fitSnappedRange(range.startMinutes, range.endMinutes, cfg);
  const delta = Number.isFinite(deltaMinutes) ? deltaMinutes : 0;
  if (edge === 'start') {
    const nextStart = clamp(
      snapSchedulerMinutes(base.startMinutes + delta, cfg.step, cfg.mode),
      cfg.min,
      base.endMinutes - cfg.minDuration,
    );
    return { startMinutes: nextStart, endMinutes: base.endMinutes };
  }
  const nextEnd = clamp(
    snapSchedulerMinutes(base.endMinutes + delta, cfg.step, cfg.mode),
    base.startMinutes + cfg.minDuration,
    cfg.max,
  );
  return { startMinutes: base.startMinutes, endMinutes: nextEnd };
}

function compareLayoutItems(a: SchedulerLayoutItem, b: SchedulerLayoutItem): number {
  if (a.startMinutes !== b.startMinutes) return a.startMinutes - b.startMinutes;
  const durationA = a.endMinutes - a.startMinutes;
  const durationB = b.endMinutes - b.startMinutes;
  if (durationA !== durationB) return durationB - durationA;
  return a.id.localeCompare(b.id);
}

/**
 * Lays out overlapping timed events for one day and lane.
 *
 * `columns` assigns side-by-side columns inside each transitively overlapping
 * cluster; non-overlapping items keep full width. `stack` keeps full width and
 * returns deterministic paint order plus a stagger index per cluster.
 */
export function layoutSchedulerOverlaps<T extends SchedulerLayoutItem>(
  items: readonly T[],
  options: { strategy?: SchedulerOverlapStrategy } = {},
): SchedulerOverlapBox<T>[] {
  const strategy = options.strategy ?? 'columns';
  const prepared = items
    .map((item) => {
      if (!item || !Number.isFinite(item.startMinutes) || !Number.isFinite(item.endMinutes)) {
        return null;
      }
      const clipped = clipSchedulerMinuteRange({
        startMinutes: item.startMinutes,
        endMinutes: item.endMinutes,
      });
      if (!clipped) return null;
      return { item, ...clipped };
    })
    .filter(
      (entry): entry is { item: T; startMinutes: number; endMinutes: number } => entry !== null,
    )
    .sort((a, b) => compareLayoutItems(a.item, b.item));

  const clusters: (typeof prepared)[] = [];
  let current: typeof prepared = [];
  let clusterMaxEnd = -Infinity;
  for (const entry of prepared) {
    if (current.length > 0 && entry.startMinutes >= clusterMaxEnd) {
      clusters.push(current);
      current = [];
      clusterMaxEnd = -Infinity;
    }
    current.push(entry);
    clusterMaxEnd = Math.max(clusterMaxEnd, entry.endMinutes);
  }
  if (current.length > 0) clusters.push(current);

  const boxes: SchedulerOverlapBox<T>[] = [];
  let order = 0;
  for (const cluster of clusters) {
    if (strategy === 'stack') {
      const clusterStartOrder = order;
      cluster.forEach((entry, index) => {
        boxes.push({
          item: entry.item,
          startMinutes: entry.startMinutes,
          endMinutes: entry.endMinutes,
          column: 0,
          columns: 1,
          offset: 0,
          width: 1,
          order: clusterStartOrder + index,
          stackIndex: index,
        });
      });
      order += cluster.length;
      continue;
    }

    const columnEnds: number[] = [];
    const columnsByEntry = cluster.map((entry) => {
      let column = columnEnds.findIndex((end) => end <= entry.startMinutes);
      if (column === -1) {
        column = columnEnds.length;
        columnEnds.push(entry.endMinutes);
      } else {
        columnEnds[column] = entry.endMinutes;
      }
      return column;
    });
    const columns = Math.max(1, columnEnds.length);
    cluster.forEach((entry, index) => {
      const column = columnsByEntry[index] ?? 0;
      boxes.push({
        item: entry.item,
        startMinutes: entry.startMinutes,
        endMinutes: entry.endMinutes,
        column,
        columns,
        offset: column / columns,
        width: 1 / columns,
        order: order + index,
        stackIndex: 0,
      });
    });
    order += cluster.length;
  }
  return boxes;
}

/** Timed overlap layout using side-by-side columns. */
export function layoutOverlapColumns<T extends SchedulerLayoutItem>(
  items: readonly T[],
): SchedulerOverlapBox<T>[] {
  return layoutSchedulerOverlaps(items, { strategy: 'columns' });
}

/** Timed overlap layout using deterministic stacking order. */
export function layoutOverlapStack<T extends SchedulerLayoutItem>(
  items: readonly T[],
): SchedulerOverlapBox<T>[] {
  return layoutSchedulerOverlaps(items, { strategy: 'stack' });
}

/**
 * Packs inclusive all-day date ranges into rows.
 *
 * Items are sorted by start date, longer range first and original input order
 * for ties. Overlapping connected clusters share the same row count.
 */
export function layoutSchedulerAllDayRows<T>(
  items: readonly SchedulerAllDayInput<T>[],
): SchedulerAllDayBox<T>[] {
  const prepared = items
    .map((entry, index) => {
      if (!entry) return null;
      const range = normalizeSchedulerDateRange(entry.range);
      if (!range) return null;
      return { item: entry.item, range, index };
    })
    .filter(
      (
        entry,
      ): entry is {
        item: T;
        range: SchedulerDateRange;
        index: number;
      } => entry !== null,
    )
    .sort((a, b) => {
      if (a.range.start !== b.range.start) return a.range.start < b.range.start ? -1 : 1;
      if (a.range.end !== b.range.end) return a.range.end > b.range.end ? -1 : 1;
      return a.index - b.index;
    });

  const boxes: SchedulerAllDayBox<T>[] = [];
  let cluster: {
    item: T;
    range: SchedulerDateRange;
    row: number;
  }[] = [];
  let rowEnds: string[] = [];

  const flush = (): void => {
    if (cluster.length === 0) return;
    const rows = Math.max(...cluster.map((entry) => entry.row)) + 1;
    for (const entry of cluster) {
      boxes.push({ item: entry.item, range: entry.range, row: entry.row, rows });
    }
    cluster = [];
    rowEnds = [];
  };

  for (const entry of prepared) {
    if (cluster.length > 0 && entry.range.start > maxEnd(cluster)) {
      flush();
    }
    let row = rowEnds.findIndex((end) => end < entry.range.start);
    if (row === -1) {
      row = rowEnds.length;
      rowEnds.push(entry.range.end);
    } else {
      rowEnds[row] = entry.range.end;
    }
    cluster.push({ item: entry.item, range: entry.range, row });
  }
  flush();
  return boxes;
}

function maxEnd(cluster: readonly { range: SchedulerDateRange }[]): string {
  let max = '';
  for (const entry of cluster) {
    if (entry.range.end > max) max = entry.range.end;
  }
  return max;
}

function timedMinutesForDate(
  startMs: number,
  endMs: number,
  timeZone: string,
  date: string,
): SchedulerMinuteRange | null {
  const startParts = instantToZonedParts(startMs, timeZone);
  const endLastParts = instantToZonedParts(endMs - 1, timeZone);
  const endBoundaryParts = instantToZonedParts(endMs, timeZone);
  if (!startParts || !endLastParts || !endBoundaryParts) return null;
  if (date < startParts.date || date > endLastParts.date) return null;
  let startMinutes = date === startParts.date ? startParts.minutes : 0;
  let endMinutes =
    date < endLastParts.date
      ? SCHEDULER_DAY_MINUTES
      : endBoundaryParts.date > endLastParts.date
        ? SCHEDULER_DAY_MINUTES
        : endBoundaryParts.minutes;
  startMinutes = clamp(startMinutes, 0, SCHEDULER_DAY_MINUTES);
  endMinutes = clamp(endMinutes, 0, SCHEDULER_DAY_MINUTES);
  if (endMinutes <= startMinutes) {
    // Fall-back wall-clock ambiguity can make local end minutes precede start.
    endMinutes = Math.min(
      SCHEDULER_DAY_MINUTES,
      startMinutes + Math.max(1 / 60, (endMs - startMs) / 60_000),
    );
  }
  return endMinutes > startMinutes ? { startMinutes, endMinutes } : null;
}

/**
 * Splits an event into local-day segments for rendering.
 *
 * Timed events are converted to wall-clock minutes in `timeZone`; all-day
 * events emit whole-day segments (`0`–`1440`) across their exclusive date span.
 * A valid `range` clips the output to the visible calendar days.
 */
export function eventDaySegments(
  event: SchedulerEvent,
  options: { timeZone?: string; range?: SchedulerDateRange } = {},
): SchedulerDaySegment[] {
  if (!event) return [];
  let explicitRange: SchedulerDateRange | null | undefined;
  if (options.range !== undefined) {
    explicitRange = normalizeSchedulerDateRange(options.range);
    if (!explicitRange) return [];
  }

  if (event.allDay) {
    if (!parseSchedulerDate(event.start) || !parseSchedulerDate(event.end)) return [];
    const span = schedulerEventDateSpan(event, options.timeZone ?? 'UTC');
    if (!span) return [];
    const visibleStart =
      explicitRange && explicitRange.start > span.start ? explicitRange.start : span.start;
    const visibleEnd = explicitRange && explicitRange.end < span.end ? explicitRange.end : span.end;
    if (visibleStart > visibleEnd) return [];
    const segments: SchedulerDaySegment[] = [];
    for (let date = visibleStart; date <= visibleEnd; date = addSchedulerDays(date, 1)) {
      segments.push({
        date,
        allDay: true,
        startMinutes: 0,
        endMinutes: SCHEDULER_DAY_MINUTES,
        continuesBefore: date > event.start,
        continuesAfter: date < span.end,
      });
    }
    return segments;
  }

  const startMs = parseSchedulerInstant(event.start);
  const endMs = parseSchedulerInstant(event.end);
  if (startMs === null || endMs === null || endMs <= startMs) return [];
  const zone = resolveSchedulerTimeZone(options.timeZone);
  const span = schedulerEventDateSpan(event, zone);
  if (!span) return [];
  const visibleStart =
    explicitRange && explicitRange.start > span.start ? explicitRange.start : span.start;
  const visibleEnd = explicitRange && explicitRange.end < span.end ? explicitRange.end : span.end;
  if (visibleStart > visibleEnd) return [];

  const segments: SchedulerDaySegment[] = [];
  for (let date = visibleStart; date <= visibleEnd; date = addSchedulerDays(date, 1)) {
    const minutes = timedMinutesForDate(startMs, endMs, zone, date);
    if (!minutes) continue;
    segments.push({
      ...minutes,
      date,
      allDay: false,
      continuesBefore: date > span.start,
      continuesAfter: date < span.end,
    });
  }
  return segments;
}

function validResources(resources: readonly SchedulerResource[]): SchedulerResource[] {
  const seen = new Set<string>();
  const result: SchedulerResource[] = [];
  for (const resource of resources) {
    if (!resource || typeof resource.id !== 'string' || resource.id.trim() === '') continue;
    if (seen.has(resource.id)) continue;
    seen.add(resource.id);
    result.push(resource);
  }
  return result;
}

/**
 * Builds declared resource lanes in order. With no valid resources, returns one
 * implicit shared lane. `includeUnassigned` appends the unassigned lane.
 */
export function buildSchedulerLanes(
  resources: readonly SchedulerResource[],
  options: { includeUnassigned?: boolean } = {},
): SchedulerLane[] {
  const declared = validResources(resources);
  if (declared.length === 0) {
    return [{ resourceId: null, resource: null, unassigned: false, index: 0 }];
  }
  const lanes: SchedulerLane[] = declared.map((resource, index) => ({
    resourceId: resource.id,
    resource,
    unassigned: false,
    index,
  }));
  if (options.includeUnassigned) {
    lanes.push({ resourceId: null, resource: null, unassigned: true, index: lanes.length });
  }
  return lanes;
}

/** Finds the lane for a resource id, falling back to the unassigned lane only. */
export function resourceLaneFor(
  resourceId: string | undefined,
  lanes: readonly SchedulerLane[],
): SchedulerLane | null {
  if (typeof resourceId === 'string' && resourceId !== '') {
    const matched = lanes.find((lane) => !lane.unassigned && lane.resourceId === resourceId);
    if (matched) return matched;
  }
  const unassigned = lanes.find((lane) => lane.unassigned);
  if (unassigned) return unassigned;
  if (lanes.length === 1 && lanes[0]?.resourceId === null) return lanes[0];
  return null;
}

/**
 * Assigns events, slots or other resource-tagged items to lanes in declaration
 * order. Missing or unknown resource ids go to a trailing unassigned lane and
 * are never dropped.
 */
export function assignSchedulerLanes<T extends SchedulerLaneItem>(
  items: readonly T[],
  resources: readonly SchedulerResource[],
): SchedulerLaneGroup<T>[] {
  const declared = validResources(resources);
  const validIds = new Set(declared.map((resource) => resource.id));
  const needsUnassigned =
    declared.length > 0 && items.some((item) => !item.resourceId || !validIds.has(item.resourceId));
  const lanes = buildSchedulerLanes(resources, { includeUnassigned: needsUnassigned });
  const groups: SchedulerLaneGroup<T>[] = lanes.map((lane) => ({ lane, items: [] }));
  for (const item of items) {
    const selected = resourceLaneFor(item.resourceId, lanes);
    const group = selected ? groups.find((entry) => entry.lane === selected) : undefined;
    const fallback = groups[groups.length - 1];
    (group ?? fallback)?.items.push(item);
  }
  return groups;
}

/** Parses a strict `HH:mm` clock time into minutes; `24:00` maps to 1440. */
export function parseSchedulerClock(value: string): number | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (minute > 59) return null;
  if (hour === 24 && minute === 0) return SCHEDULER_DAY_MINUTES;
  if (hour > 23) return null;
  return hour * 60 + minute;
}

/** Formats minutes as `HH:mm`; `1440` formats as `24:00`. */
export function formatSchedulerClock(minutes: number): string {
  if (!Number.isFinite(minutes)) return '00:00';
  if (minutes >= SCHEDULER_DAY_MINUTES) return '24:00';
  const normalized = clamp(Math.trunc(minutes), 0, SCHEDULER_DAY_MINUTES);
  const hour = Math.floor(normalized / 60);
  const minute = normalized % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** Merges overlapping or adjacent minute ranges into sorted disjoint ranges. */
export function mergeSchedulerMinuteRanges(
  ranges: readonly SchedulerMinuteRange[],
): SchedulerMinuteRange[] {
  const normalized = ranges
    .map((range) => {
      if (!range || !Number.isFinite(range.startMinutes) || !Number.isFinite(range.endMinutes)) {
        return null;
      }
      const start = Math.min(range.startMinutes, range.endMinutes);
      const end = Math.max(range.startMinutes, range.endMinutes);
      return end > start ? { startMinutes: start, endMinutes: end } : null;
    })
    .filter((range): range is SchedulerMinuteRange => range !== null)
    .sort((a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes);

  const merged: SchedulerMinuteRange[] = [];
  for (const range of normalized) {
    const last = merged[merged.length - 1];
    if (last && range.startMinutes <= last.endMinutes) {
      last.endMinutes = Math.max(last.endMinutes, range.endMinutes);
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}

/** Returns the sorted intersection of two minute-range lists. */
export function intersectSchedulerMinuteRanges(
  a: readonly SchedulerMinuteRange[],
  b: readonly SchedulerMinuteRange[],
): SchedulerMinuteRange[] {
  const left = mergeSchedulerMinuteRanges(a);
  const right = mergeSchedulerMinuteRanges(b);
  const result: SchedulerMinuteRange[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    const first = left[i];
    const second = right[j];
    if (!first || !second) break;
    const start = Math.max(first.startMinutes, second.startMinutes);
    const end = Math.min(first.endMinutes, second.endMinutes);
    if (end > start) result.push({ startMinutes: start, endMinutes: end });
    if (first.endMinutes < second.endMinutes) i += 1;
    else j += 1;
  }
  return result;
}

/** Returns whether two minute ranges overlap with a positive duration. */
export function schedulerMinuteRangesOverlap(
  a: SchedulerMinuteRange,
  b: SchedulerMinuteRange,
): boolean {
  const clipped = clipSchedulerMinuteRange({
    startMinutes: Math.max(a.startMinutes, b.startMinutes),
    endMinutes: Math.min(a.endMinutes, b.endMinutes),
  });
  return clipped !== null;
}

/** Whether a range is fully contained inside one of the merged windows. */
export function isSchedulerRangeWithinWindows(
  range: SchedulerMinuteRange,
  windows: readonly SchedulerMinuteRange[],
): boolean {
  if (!range || !Number.isFinite(range.startMinutes) || !Number.isFinite(range.endMinutes)) {
    return false;
  }
  const startMinutes = Math.min(range.startMinutes, range.endMinutes);
  const endMinutes = Math.max(range.startMinutes, range.endMinutes);
  if (endMinutes <= startMinutes) return false;
  return mergeSchedulerMinuteRanges(windows).some(
    (window) => startMinutes >= window.startMinutes && endMinutes <= window.endMinutes,
  );
}

/**
 * Returns merged working-hour windows for a local date. Omitted or empty rules
 * allow the whole day; rules that do not match the weekday yield no windows.
 */
export function workingHourWindows(
  workingHours: readonly SchedulerWorkingHours[] | undefined,
  date: string,
): SchedulerMinuteRange[] {
  if (!isSchedulerDate(date)) return [];
  if (!workingHours || workingHours.length === 0) {
    return [{ startMinutes: 0, endMinutes: SCHEDULER_DAY_MINUTES }];
  }
  const weekday = schedulerDateWeekday(date);
  if (weekday === null) return [];
  const windows: SchedulerMinuteRange[] = [];
  for (const rule of workingHours) {
    if (!rule) continue;
    if (rule.daysOfWeek && rule.daysOfWeek.length > 0 && !rule.daysOfWeek.includes(weekday)) {
      continue;
    }
    const start = parseSchedulerClock(rule.start);
    const end = parseSchedulerClock(rule.end);
    if (start === null || end === null || end <= start) continue;
    windows.push({ startMinutes: start, endMinutes: end });
  }
  return mergeSchedulerMinuteRanges(windows);
}

/**
 * Projects available controlled slots onto one local day as merged minute
 * windows. Unavailable and pending slots are excluded.
 */
export function availableSlotWindows(
  slots: readonly SchedulerSlot[],
  date: string,
  timeZone: string,
  resourceId?: string | null,
): SchedulerMinuteRange[] {
  if (!isSchedulerDate(date)) return [];
  const zone = resolveSchedulerTimeZone(timeZone);
  const windows: SchedulerMinuteRange[] = [];
  for (const slot of slots) {
    if (!slot) continue;
    const status = slot.status ?? 'available';
    if (status !== 'available') continue;
    if (resourceId !== undefined) {
      if (resourceId === null) {
        if (slot.resourceId) continue;
      } else if (slot.resourceId !== resourceId) {
        continue;
      }
    }
    const startMs = parseSchedulerInstant(slot.start);
    const endMs = parseSchedulerInstant(slot.end);
    if (startMs === null || endMs === null || endMs <= startMs) continue;
    const minutes = timedMinutesForDate(startMs, endMs, zone, date);
    if (minutes) windows.push(minutes);
  }
  return mergeSchedulerMinuteRanges(windows);
}

/**
 * Resolves allowed scheduling windows for one local day from working hours and,
 * when provided, available controlled slots. When `slots` is non-empty the
 * result is their intersection with working hours.
 */
export function schedulerAvailabilityBounds(
  options: SchedulerAvailabilityOptions,
): SchedulerMinuteRange[] {
  if (!isSchedulerDate(options.date)) return [];
  const working = workingHourWindows(options.workingHours, options.date);
  if (working.length === 0) return [];
  if (!options.slots || options.slots.length === 0) return working;
  const slots = availableSlotWindows(
    options.slots,
    options.date,
    options.timeZone,
    options.resourceId,
  );
  return intersectSchedulerMinuteRanges(working, slots);
}
