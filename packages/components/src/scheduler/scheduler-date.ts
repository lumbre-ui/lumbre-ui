import type { SchedulerDateRange, SchedulerEvent, SchedulerView } from './scheduler-types.js';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_INSTANT =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|([+-])(\d{2}):?(\d{2}))$/;
const DAY_MS = 86_400_000;
const formatterCache = new Map<string, Intl.DateTimeFormat>();

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

/** Parsed calendar date fields. */
export interface SchedulerDateParts {
  /** Four-digit year. */
  year: number;
  /** Month from 1 to 12. */
  month: number;
  /** Day of the month from 1 to 31. */
  day: number;
}

/** Local wall-clock fields projected into an IANA time zone. */
export interface SchedulerZonedParts extends SchedulerDateParts {
  /** Hour in the zone, 0–23. */
  hour: number;
  /** Minute in the zone, 0–59. */
  minute: number;
  /** Second in the zone, 0–59. */
  second: number;
  /** Millisecond, 0–999. */
  millisecond: number;
  /** ISO weekday: 0 Sunday … 6 Saturday. */
  weekday: number;
  /** Local calendar date (`YYYY-MM-DD`). */
  date: string;
  /** Wall-clock minutes since local midnight, including fractional seconds. */
  minutes: number;
  /** UTC offset in minutes (east positive) at the instant. */
  offsetMinutes: number;
}

/** Local calendar date and wall-clock time to resolve in a time zone. */
export interface SchedulerLocalDateTime {
  /** Strict `YYYY-MM-DD` date. */
  date: string;
  /** Hour, 0–23. */
  hour: number;
  /** Minute, 0–59. */
  minute: number;
  /** Second, 0–59. Defaults to 0. */
  second?: number;
  /** Millisecond, 0–999. Defaults to 0. */
  millisecond?: number;
}

/** Result of resolving a local wall-clock time in an IANA time zone. */
export interface SchedulerLocalResolution {
  /** Whether the local date/time fields are syntactically valid. */
  valid: boolean;
  /** Matching instants as ISO strings, earliest first. Empty when skipped or invalid. */
  instants: string[];
  /** Whether the wall-clock time occurs twice (fall-back transition). */
  ambiguous: boolean;
  /** Whether a valid wall-clock time does not exist (spring-forward gap). */
  skipped: boolean;
}

/** Parses a strict `YYYY-MM-DD` calendar date into fields, or returns `null`. */
export function parseSchedulerDate(value: string): SchedulerDateParts | null {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/** Returns whether a value is a valid strict `YYYY-MM-DD` calendar date. */
export function isSchedulerDate(value: string): boolean {
  return parseSchedulerDate(value) !== null;
}

function partsToUtcMs(parts: SchedulerDateParts): number {
  const date = new Date(0);
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  date.setUTCHours(0, 0, 0, 0);
  return date.getTime();
}

function formatUtcDate(date: Date): string {
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Adds calendar days to a strict ISO date; invalid inputs return unchanged. */
export function addSchedulerDays(value: string, days: number): string {
  const parts = parseSchedulerDate(value);
  if (!parts || !Number.isFinite(days)) return value;
  const date = new Date(partsToUtcMs(parts) + Math.trunc(days) * DAY_MS);
  return formatUtcDate(date);
}

/** Adds calendar months, clamping the day to the target month. */
export function addSchedulerMonths(value: string, months: number): string {
  const parts = parseSchedulerDate(value);
  if (!parts || !Number.isFinite(months)) return value;
  const targetMonth = parts.month - 1 + Math.trunc(months);
  const year = parts.year + Math.floor(targetMonth / 12);
  const month = ((targetMonth % 12) + 12) % 12;
  const last = new Date(0);
  last.setUTCFullYear(year, month + 1, 0);
  last.setUTCHours(0, 0, 0, 0);
  const lastDay = last.getUTCDate();
  const day = Math.min(parts.day, lastDay);
  return `${pad(year, 4)}-${pad(month + 1)}-${pad(day)}`;
}

/** Compares two strict ISO dates lexicographically. Invalid values compare equal. */
export function compareSchedulerDates(a: string, b: string): number {
  if (!parseSchedulerDate(a) || !parseSchedulerDate(b)) return 0;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Returns the ISO weekday (0 Sunday … 6 Saturday), or `null` for invalid dates. */
export function schedulerDateWeekday(value: string): number | null {
  const parts = parseSchedulerDate(value);
  if (!parts) return null;
  return new Date(partsToUtcMs(parts)).getUTCDay();
}

/** Number of days in the month that contains the ISO date, or `null` when invalid. */
export function schedulerDaysInMonth(value: string): number | null {
  const parts = parseSchedulerDate(value);
  if (!parts) return null;
  const last = new Date(0);
  last.setUTCFullYear(parts.year, parts.month, 0);
  last.setUTCHours(0, 0, 0, 0);
  return last.getUTCDate();
}

function normalizeFirstDayOfWeek(value: number | undefined): number {
  if (value === undefined || !Number.isInteger(value)) return 0;
  return ((value % 7) + 7) % 7;
}

/** Returns the first day of the week containing the ISO date. */
export function startOfSchedulerWeek(value: string, firstDayOfWeek = 0): string {
  const weekday = schedulerDateWeekday(value);
  if (weekday === null) return value;
  const first = normalizeFirstDayOfWeek(firstDayOfWeek);
  const offset = (weekday - first + 7) % 7;
  return addSchedulerDays(value, -offset);
}

/** Returns the last day of the week containing the ISO date. */
export function endOfSchedulerWeek(value: string, firstDayOfWeek = 0): string {
  return addSchedulerDays(startOfSchedulerWeek(value, firstDayOfWeek), 6);
}

/** Returns the first day of the month containing the ISO date. */
export function startOfSchedulerMonth(value: string): string {
  const parts = parseSchedulerDate(value);
  if (!parts) return value;
  return `${pad(parts.year, 4)}-${pad(parts.month)}-01`;
}

/** Returns the last day of the month containing the ISO date. */
export function endOfSchedulerMonth(value: string): string {
  const parts = parseSchedulerDate(value);
  if (!parts) return value;
  const last = schedulerDaysInMonth(value);
  if (last === null) return value;
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(last)}`;
}

/** Builds a six-week month grid (42 days) starting on the configured weekday. */
export function schedulerMonthGrid(anchor: string, firstDayOfWeek = 0, weeks = 6): string[] {
  if (!parseSchedulerDate(anchor)) return [];
  const count = Math.max(1, Math.trunc(Number.isFinite(weeks) ? weeks : 6));
  const start = startOfSchedulerWeek(startOfSchedulerMonth(anchor), firstDayOfWeek);
  return Array.from({ length: count * 7 }, (_, index) => addSchedulerDays(start, index));
}

/** Normalizes an inclusive date range, swapping endpoints when needed. */
export function normalizeSchedulerDateRange(range: SchedulerDateRange): SchedulerDateRange | null {
  if (!range || !parseSchedulerDate(range.start) || !parseSchedulerDate(range.end)) return null;
  return range.start <= range.end
    ? { start: range.start, end: range.end }
    : { start: range.end, end: range.start };
}

/** Enumerates every inclusive ISO date in a range, or returns an empty list. */
export function enumerateSchedulerDates(range: SchedulerDateRange): string[] {
  const normalized = normalizeSchedulerDateRange(range);
  if (!normalized) return [];
  const dates: string[] = [];
  for (
    let date = normalized.start;
    date <= normalized.end && dates.length < 36_600;
    date = addSchedulerDays(date, 1)
  ) {
    dates.push(date);
  }
  return dates;
}

/** Inclusive number of days in a date range, or `0` when invalid. */
export function schedulerDateRangeDayCount(range: SchedulerDateRange): number {
  const normalized = normalizeSchedulerDateRange(range);
  if (!normalized) return 0;
  const start = parseSchedulerDate(normalized.start);
  const end = parseSchedulerDate(normalized.end);
  if (!start || !end) return 0;
  return Math.round((partsToUtcMs(end) - partsToUtcMs(start)) / DAY_MS) + 1;
}

/** Whether an inclusive date range contains the given ISO date. */
export function schedulerDateRangeContains(range: SchedulerDateRange, date: string): boolean {
  const normalized = normalizeSchedulerDateRange(range);
  if (!normalized || !parseSchedulerDate(date)) return false;
  return date >= normalized.start && date <= normalized.end;
}

/** Whether two inclusive date ranges share at least one date. */
export function schedulerDateRangesOverlap(a: SchedulerDateRange, b: SchedulerDateRange): boolean {
  const left = normalizeSchedulerDateRange(a);
  const right = normalizeSchedulerDateRange(b);
  if (!left || !right) return false;
  return left.start <= right.end && right.start <= left.end;
}

/** Clamps an ISO date to inclusive range bounds. */
export function clampSchedulerDate(date: string, range: SchedulerDateRange): string {
  const normalized = normalizeSchedulerDateRange(range);
  if (!normalized || !parseSchedulerDate(date)) return date;
  if (date < normalized.start) return normalized.start;
  if (date > normalized.end) return normalized.end;
  return date;
}

/**
 * Resolves the inclusive visible date range for a scheduler view.
 *
 * A valid explicit `range` overrides the view span. Without it, `day` spans one
 * day, `week` and `agenda` span the seven-day week, and `month` spans the full
 * calendar month. Invalid anchors return `null`.
 */
export function schedulerViewRange(
  view: SchedulerView,
  anchor: string,
  options: { firstDayOfWeek?: number; range?: SchedulerDateRange | null } = {},
): SchedulerDateRange | null {
  if (!parseSchedulerDate(anchor)) return null;
  if (options.range) {
    const explicit = normalizeSchedulerDateRange(options.range);
    if (explicit) return explicit;
  }

  switch (view) {
    case 'day':
      return { start: anchor, end: anchor };
    case 'week':
    case 'agenda':
      return {
        start: startOfSchedulerWeek(anchor, options.firstDayOfWeek),
        end: endOfSchedulerWeek(anchor, options.firstDayOfWeek),
      };
    case 'month':
      return { start: startOfSchedulerMonth(anchor), end: endOfSchedulerMonth(anchor) };
    default:
      return null;
  }
}

/** Shifts an inclusive date range by its own day span in either direction. */
export function shiftSchedulerDateRange(
  range: SchedulerDateRange,
  direction: -1 | 1,
): SchedulerDateRange | null {
  const normalized = normalizeSchedulerDateRange(range);
  if (!normalized) return null;
  const delta = schedulerDateRangeDayCount(normalized) * direction;
  return {
    start: addSchedulerDays(normalized.start, delta),
    end: addSchedulerDays(normalized.end, delta),
  };
}

/** Moves an anchor date by one view span: day, week, month or agenda week. */
export function stepSchedulerDate(anchor: string, view: SchedulerView, direction: -1 | 1): string {
  if (!parseSchedulerDate(anchor)) return anchor;
  switch (view) {
    case 'day':
      return addSchedulerDays(anchor, direction);
    case 'week':
    case 'agenda':
      return addSchedulerDays(anchor, 7 * direction);
    case 'month':
      return addSchedulerMonths(anchor, direction);
    default:
      return anchor;
  }
}

/** Returns whether an IANA time zone identifier is accepted by `Intl`. */
export function isValidSchedulerTimeZone(timeZone: string): boolean {
  if (typeof timeZone !== 'string' || timeZone.trim() === '') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(0);
    return true;
  } catch {
    return false;
  }
}

/** Resolves an explicit or system IANA time zone, falling back to `UTC`. */
export function resolveSchedulerTimeZone(timeZone?: string): string {
  if (timeZone && isValidSchedulerTimeZone(timeZone)) return timeZone;
  try {
    const system = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (system && isValidSchedulerTimeZone(system)) return system;
  } catch {
    // Unsupported Intl runtime; use the deterministic fallback below.
  }
  return 'UTC';
}

/**
 * Parses an absolute ISO instant with an explicit offset or `Z` into epoch
 * milliseconds. Floating local date-times and invalid components return `null`.
 */
export function parseSchedulerInstant(value: string): number | null {
  if (typeof value !== 'string') return null;
  const match = ISO_INSTANT.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? 0);
  const millisecond = Number((match[7] ?? '0').padEnd(3, '0'));
  if (
    !parseSchedulerDate(`${match[1]}-${match[2]}-${match[3]}`) ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }
  const zonePart = match[8];
  let offsetMinutes = 0;
  if (zonePart !== 'Z') {
    const offsetHours = Number(match[10]);
    const offsetMinutePart = Number(match[11]);
    if (offsetHours > 23 || offsetMinutePart > 59) return null;
    offsetMinutes = (match[9] === '+' ? 1 : -1) * (offsetHours * 60 + offsetMinutePart);
  }
  const local = new Date(0);
  local.setUTCFullYear(year, month - 1, day);
  local.setUTCHours(hour, minute, second, millisecond);
  const instant = local.getTime() - offsetMinutes * 60_000;
  return Number.isFinite(instant) ? instant : null;
}

/** Returns whether a string is a valid absolute ISO instant with offset or `Z`. */
export function isSchedulerInstant(value: string): boolean {
  return parseSchedulerInstant(value) !== null;
}

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    if (formatterCache.size >= 100) formatterCache.clear();
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

function toInstantMs(value: string | number | Date): number | null {
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : null;
  }
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  return parseSchedulerInstant(value);
}

function zonedPartsFromMs(instantMs: number, timeZone: string): SchedulerZonedParts | null {
  if (!Number.isFinite(instantMs) || !isValidSchedulerTimeZone(timeZone)) return null;
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = formatterFor(timeZone).formatToParts(new Date(instantMs));
  } catch {
    return null;
  }
  const values = new Map<string, number>();
  for (const part of parts) {
    if (
      part.type === 'year' ||
      part.type === 'month' ||
      part.type === 'day' ||
      part.type === 'hour' ||
      part.type === 'minute' ||
      part.type === 'second'
    ) {
      values.set(part.type, Number(part.value));
    }
  }
  const year = values.get('year');
  const month = values.get('month');
  const day = values.get('day');
  const rawHour = values.get('hour');
  const minute = values.get('minute');
  const second = values.get('second');
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    rawHour === undefined ||
    minute === undefined ||
    second === undefined
  ) {
    return null;
  }

  let hour = rawHour;
  let date = `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
  if (hour === 24) {
    hour = 0;
    date = addSchedulerDays(date, 1);
  }
  const dateParts = parseSchedulerDate(date);
  const weekday = schedulerDateWeekday(date);
  if (!dateParts || weekday === null) return null;
  const millisecond = ((Math.trunc(instantMs) % 1000) + 1000) % 1000;
  const localMs = new Date(0);
  localMs.setUTCFullYear(dateParts.year, dateParts.month - 1, dateParts.day);
  localMs.setUTCHours(hour, minute, second, millisecond);
  const offsetMinutes = Math.round((localMs.getTime() - instantMs) / 60_000);
  return {
    year: dateParts.year,
    month: dateParts.month,
    day: dateParts.day,
    hour,
    minute,
    second,
    millisecond,
    weekday,
    date,
    minutes: hour * 60 + minute + second / 60 + millisecond / 60_000,
    offsetMinutes,
  };
}

/** Projects an instant into calendar and wall-clock fields in an IANA zone. */
export function instantToZonedParts(
  instant: string | number | Date,
  timeZone: string,
): SchedulerZonedParts | null {
  const instantMs = toInstantMs(instant);
  if (instantMs === null) return null;
  return zonedPartsFromMs(instantMs, resolveSchedulerTimeZone(timeZone));
}

/** Returns the local `YYYY-MM-DD` date of an instant in an IANA zone. */
export function instantToZonedDate(
  instant: string | number | Date,
  timeZone: string,
): string | null {
  return instantToZonedParts(instant, timeZone)?.date ?? null;
}

/** Returns wall-clock minutes since local midnight (with fractional seconds). */
export function instantToZonedMinutes(
  instant: string | number | Date,
  timeZone: string,
): number | null {
  return instantToZonedParts(instant, timeZone)?.minutes ?? null;
}

/**
 * Resolves a local wall-clock date/time in an IANA zone following the scheduler
 * DST policy: repeated fall-back times return both instants (earliest first),
 * and skipped spring-forward times return no instants.
 */
export function resolveZonedLocalDateTime(
  local: SchedulerLocalDateTime,
  timeZone: string,
): SchedulerLocalResolution {
  const dateParts = parseSchedulerDate(local?.date);
  const zone = resolveSchedulerTimeZone(timeZone);
  const hour = local?.hour;
  const minute = local?.minute;
  const second = local?.second ?? 0;
  const millisecond = local?.millisecond ?? 0;
  if (
    !dateParts ||
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    !Number.isInteger(second) ||
    !Number.isInteger(millisecond) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59 ||
    millisecond < 0 ||
    millisecond > 999
  ) {
    return { valid: false, instants: [], ambiguous: false, skipped: false };
  }

  const target = new Date(0);
  target.setUTCFullYear(dateParts.year, dateParts.month - 1, dateParts.day);
  target.setUTCHours(hour, minute, second, millisecond);
  const targetMs = target.getTime();
  const offsets = new Set<number>();
  for (const hourDelta of [-48, -24, 0, 24, 48]) {
    const probe = zonedPartsFromMs(targetMs + hourDelta * 3_600_000, zone);
    if (probe) offsets.add(probe.offsetMinutes);
  }

  const matches = new Set<number>();
  for (const offset of offsets) {
    const candidate = targetMs - offset * 60_000;
    const resolved = zonedPartsFromMs(candidate, zone);
    if (
      resolved &&
      resolved.year === dateParts.year &&
      resolved.month === dateParts.month &&
      resolved.day === dateParts.day &&
      resolved.hour === hour &&
      resolved.minute === minute &&
      resolved.second === second &&
      resolved.millisecond === millisecond
    ) {
      matches.add(candidate);
    }
  }

  const sorted = [...matches].sort((a, b) => a - b);
  return {
    valid: true,
    instants: sorted.map((value) => new Date(value).toISOString()),
    ambiguous: sorted.length > 1,
    skipped: sorted.length === 0,
  };
}

/**
 * Converts a local date and wall-clock time to the earliest matching absolute
 * ISO instant. Returns `null` for invalid or skipped local times.
 */
export function localDateTimeToInstant(
  local: SchedulerLocalDateTime,
  timeZone: string,
): string | null;
export function localDateTimeToInstant(date: string, time: string, timeZone: string): string | null;
export function localDateTimeToInstant(
  localOrDate: SchedulerLocalDateTime | string,
  timeOrZone: string,
  maybeZone?: string,
): string | null {
  if (typeof localOrDate === 'string') {
    const parts = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(timeOrZone);
    if (!parts) return null;
    const hour = Number(parts[1]);
    const minute = Number(parts[2]);
    const second = Number(parts[3] ?? 0);
    let date = localOrDate;
    let normalizedHour = hour;
    if (hour === 24 && minute === 0 && second === 0) {
      normalizedHour = 0;
      date = addSchedulerDays(date, 1);
    }
    const resolution = resolveZonedLocalDateTime(
      { date, hour: normalizedHour, minute, second },
      maybeZone ?? 'UTC',
    );
    return resolution.instants[0] ?? null;
  }
  return resolveZonedLocalDateTime(localOrDate, timeOrZone).instants[0] ?? null;
}

/**
 * Converts local date + wall-clock minutes since midnight (0–1440 supported)
 * to the earliest matching absolute ISO instant, or `null` when skipped.
 */
export function localDateMinutesToInstant(
  date: string,
  minutes: number,
  timeZone: string,
): string | null {
  if (!Number.isFinite(minutes)) return null;
  const totalMs = Math.round(minutes * 60_000);
  const dayMs = 1440 * 60_000;
  const dayOffset = Math.floor(totalMs / dayMs);
  let remainder = totalMs - dayOffset * dayMs;
  if (remainder < 0) remainder += dayMs;
  const hour = Math.floor(remainder / 3_600_000);
  remainder -= hour * 3_600_000;
  const minute = Math.floor(remainder / 60_000);
  remainder -= minute * 60_000;
  const second = Math.floor(remainder / 1000);
  const millisecond = remainder - second * 1000;
  const resolution = resolveZonedLocalDateTime(
    {
      date: addSchedulerDays(date, dayOffset),
      hour,
      minute,
      second,
      millisecond,
    },
    timeZone,
  );
  return resolution.instants[0] ?? null;
}

/** Returns today's local ISO date in the resolved time zone. */
export function todayInTimeZone(timeZone?: string, now: Date = new Date()): string {
  const zone = resolveSchedulerTimeZone(timeZone);
  return (
    instantToZonedDate(now, zone) ??
    `${pad(now.getUTCFullYear(), 4)}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`
  );
}

/**
 * Returns the inclusive local-date span covered by a controlled event.
 *
 * All-day events keep their date-only bounds with the exclusive end converted
 * to the last covered calendar day. Timed events use `timeZone` and an event
 * ending exactly at local midnight does not spill into the next day.
 */
export function schedulerEventDateSpan(
  event: SchedulerEvent,
  timeZone: string,
): SchedulerDateRange | null {
  if (event.allDay) {
    const start = parseSchedulerDate(event.start);
    const end = parseSchedulerDate(event.end);
    if (!start || !end || event.end <= event.start) return null;
    return { start: event.start, end: addSchedulerDays(event.end, -1) };
  }
  const startMs = parseSchedulerInstant(event.start);
  const endMs = parseSchedulerInstant(event.end);
  if (startMs === null || endMs === null || endMs <= startMs) return null;
  const zone = resolveSchedulerTimeZone(timeZone);
  const startDate = instantToZonedDate(startMs, zone);
  const endDate = instantToZonedDate(endMs - 1, zone);
  if (!startDate || !endDate) return null;
  return { start: startDate, end: endDate };
}

/** Returns the UTC offset in minutes for an instant in an IANA zone. */
export function zonedOffsetMinutes(
  instant: string | number | Date,
  timeZone: string,
): number | null {
  return instantToZonedParts(instant, timeZone)?.offsetMinutes ?? null;
}
