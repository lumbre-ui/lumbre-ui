import { getLocale, msg } from '@lumbre-ui/core/i18n';
import { parseSchedulerInstant, resolveSchedulerTimeZone } from './scheduler-date.js';
import type {
  SchedulerEvent,
  SchedulerEventStatus,
  SchedulerResource,
  SchedulerSlot,
  SchedulerSlotStatus,
  SchedulerTone,
} from './scheduler-types.js';

/** Supported semantic tones shared by events, resources and slots. */
export const SCHEDULER_TONES: readonly SchedulerTone[] = [
  'neutral',
  'primary',
  'success',
  'warning',
  'danger',
];

/** Supported event lifecycle states. */
export const SCHEDULER_EVENT_STATUSES: readonly SchedulerEventStatus[] = [
  'confirmed',
  'tentative',
  'cancelled',
];

/** Supported slot availability states. */
export const SCHEDULER_SLOT_STATUSES: readonly SchedulerSlotStatus[] = [
  'available',
  'unavailable',
  'pending',
];

function isTone(value: unknown): value is SchedulerTone {
  return typeof value === 'string' && SCHEDULER_TONES.includes(value as SchedulerTone);
}

/** Normalizes a controlled event's semantic tone. */
export function schedulerEventTone(event: SchedulerEvent | null | undefined): SchedulerTone {
  return event && isTone(event.tone) ? event.tone : 'primary';
}

/** Normalizes a controlled event's lifecycle state. */
export function schedulerEventStatus(
  event: SchedulerEvent | null | undefined,
): SchedulerEventStatus {
  return event?.status === 'tentative' || event?.status === 'cancelled'
    ? event.status
    : 'confirmed';
}

/** Normalizes a controlled resource's semantic tone. */
export function schedulerResourceTone(
  resource: SchedulerResource | null | undefined,
): SchedulerTone {
  return resource && isTone(resource.tone) ? resource.tone : 'neutral';
}

/** Normalizes a controlled slot's availability state. */
export function schedulerSlotStatus(slot: SchedulerSlot | null | undefined): SchedulerSlotStatus {
  return slot?.status === 'unavailable' || slot?.status === 'pending' ? slot.status : 'available';
}

/** Normalizes a controlled slot's semantic tone, derived from status by default. */
export function schedulerSlotTone(slot: SchedulerSlot | null | undefined): SchedulerTone {
  if (slot && isTone(slot.tone)) return slot.tone;
  switch (schedulerSlotStatus(slot)) {
    case 'unavailable':
      return 'danger';
    case 'pending':
      return 'warning';
    default:
      return 'success';
  }
}

/** Returns a safe CSS color token or value from host data, rejecting declaration injection. */
export function safeSchedulerCssColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 120) return undefined;
  if (!/^[#(),.%\w\s/-]+$/.test(trimmed)) return undefined;
  return trimmed;
}

/** Returns the localized status label for an event's lifecycle state. */
export function schedulerEventStatusLabel(status: SchedulerEventStatus | undefined): string {
  switch (status) {
    case 'tentative':
      return msg('Tentative', { id: 'scheduler.statusTentative' });
    case 'cancelled':
      return msg('Cancelled', { id: 'scheduler.statusCancelled' });
    default:
      return msg('Confirmed', { id: 'scheduler.statusConfirmed' });
  }
}

/** Returns the localized availability label for a slot. */
export function schedulerSlotStatusLabel(status: SchedulerSlotStatus | undefined): string {
  switch (status) {
    case 'unavailable':
      return msg('Unavailable', { id: 'scheduler.unavailable' });
    case 'pending':
      return msg('Pending', { id: 'scheduler.pending' });
    default:
      return msg('Available', { id: 'scheduler.available' });
  }
}

/** Non-color glyph paired with the event status text. */
export function schedulerEventStatusGlyph(status: SchedulerEventStatus): string {
  switch (status) {
    case 'tentative':
      return '?';
    case 'cancelled':
      return '×';
    default:
      return '✓';
  }
}

/** Non-color glyph paired with the slot status text. */
export function schedulerSlotStatusGlyph(status: SchedulerSlotStatus): string {
  switch (status) {
    case 'unavailable':
      return '×';
    case 'pending':
      return '…';
    default:
      return '✓';
  }
}

function formatInstantTime(instantMs: number, locale: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: resolveSchedulerTimeZone(timeZone),
    }).format(new Date(instantMs));
  } catch {
    return '';
  }
}

function formatRange(start: string, end: string, locale: string, timeZone: string): string {
  const startMs = parseSchedulerInstant(start);
  if (startMs === null) return '';
  const startLabel = formatInstantTime(startMs, locale, timeZone);
  if (!startLabel) return '';
  const endMs = parseSchedulerInstant(end);
  if (endMs === null || endMs <= startMs) return startLabel;
  const endLabel = formatInstantTime(endMs, locale, timeZone);
  return endLabel ? `${startLabel} – ${endLabel}` : startLabel;
}

/** Formats an event's localized time summary in the active locale and zone. */
export function schedulerEventTimeLabel(
  event: SchedulerEvent | null | undefined,
  locale: string = getLocale(),
  timeZone = '',
): string {
  if (!event) return '';
  if (event.allDay) return msg('All day', { id: 'scheduler.allDay' });
  return formatRange(event.start, event.end, locale, timeZone);
}

/** Formats a slot's localized time summary in the active locale and zone. */
export function schedulerSlotTimeLabel(
  slot: SchedulerSlot | null | undefined,
  locale: string = getLocale(),
  timeZone = '',
): string {
  if (!slot) return '';
  return formatRange(slot.start, slot.end, locale, timeZone);
}
