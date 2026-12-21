/** Views supported by `lm-scheduler`. */
export type SchedulerView = 'day' | 'week' | 'month' | 'agenda';

/** Lifecycle state of a controlled scheduler event. */
export type SchedulerEventStatus = 'confirmed' | 'tentative' | 'cancelled';

/** Semantic tone of an event, resource or slot. Matches the global tone axis. */
export type SchedulerTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

/** Availability state of a bookable scheduler slot. */
export type SchedulerSlotStatus = 'available' | 'unavailable' | 'pending';

/** How overlapping timed events share horizontal space in a day or week lane. */
export type SchedulerOverlapStrategy = 'columns' | 'stack';

/** Input that produced a scheduler interaction. */
export type SchedulerInteractionSource = 'pointer' | 'touch' | 'keyboard' | 'api';

/** Source of an internal date or range navigation change. */
export type SchedulerNavigationSource = 'previous' | 'next' | 'today' | 'view' | 'api';

/** Host-owned metadata preserved untouched by every scheduler component. */
export type SchedulerMetadata = Readonly<Record<string, unknown>>;

/**
 * Inclusive local calendar-day range in the active view time zone.
 *
 * Dates use strict `YYYY-MM-DD` strings. `start` must not be after `end`.
 */
export interface SchedulerDateRange {
  /** Inclusive first visible day (`YYYY-MM-DD`). */
  start: string;
  /** Inclusive last visible day (`YYYY-MM-DD`). */
  end: string;
}

/**
 * Selected or proposed period.
 *
 * Timed intervals use absolute ISO 8601 instants with an explicit offset or
 * `Z` and follow the half-open convention `[start, end)`. All-day selections
 * use date-only `YYYY-MM-DD` strings with an exclusive `end`.
 */
export interface SchedulerSelection {
  /** Start instant for timed selections, or date (`YYYY-MM-DD`) when `allDay` is true. */
  start: string;
  /** Exclusive end instant or date. Must be after `start`. */
  end: string;
  /** Whether the selection covers whole calendar days. */
  allDay: boolean;
}

/**
 * Controlled event model consumed by `lm-scheduler` and `lm-scheduler-event`.
 *
 * The scheduler treats event objects as read-only host data. A timed event
 * uses absolute instants (`2026-12-20T09:00:00Z` or an explicit offset); an
 * all-day event uses `YYYY-MM-DD` dates with an exclusive `end`. Recurrence is
 * expanded by the host before it reaches the scheduler.
 */
export interface SchedulerEvent {
  /** Stable identifier used by selection, open and change events. */
  id: string;
  /** Visible title and accessible name fallback. */
  title: string;
  /** Start instant for timed events, or `YYYY-MM-DD` when `allDay` is true. */
  start: string;
  /** Exclusive end instant or date. Must be after `start`. */
  end: string;
  /** Renders the event in the all-day band instead of the timed grid. */
  allDay?: boolean;
  /** Resource lane identifier. Missing or unmatched ids use the unassigned lane. */
  resourceId?: string;
  /** Lifecycle state. Defaults to `confirmed`. */
  status?: SchedulerEventStatus;
  /** Semantic tone. Defaults to `primary`; ignored when `color` is present. */
  tone?: SchedulerTone;
  /** Optional CSS color value (or `var(--token)`) overriding `tone`. */
  color?: string;
  /** Opaque host metadata, for example a recurrence series id or external key. */
  metadata?: SchedulerMetadata;
}

/**
 * Controlled resource lane rendered by `lm-scheduler` and
 * `lm-scheduler-resource`.
 */
export interface SchedulerResource {
  /** Stable lane identifier matched by `event.resourceId` and `slot.resourceId`. */
  id: string;
  /** Visible lane title and accessible heading. */
  title: string;
  /** Optional secondary label. */
  subtitle?: string;
  /** Semantic tone. Defaults to `neutral`; ignored when `color` is present. */
  tone?: SchedulerTone;
  /** Optional CSS color value (or `var(--token)`) overriding `tone`. */
  color?: string;
  /** Opaque host metadata preserved untouched. */
  metadata?: SchedulerMetadata;
}

/**
 * Controlled availability or booking slot rendered by `lm-scheduler` and
 * `lm-scheduler-slot`.
 */
export interface SchedulerSlot {
  /** Stable identifier used by selection and opening events. */
  id: string;
  /** Start instant with an explicit offset or `Z`. */
  start: string;
  /** Exclusive end instant. Must be after `start`. */
  end: string;
  /** Resource lane identifier. */
  resourceId?: string;
  /** Availability state. Defaults to `available`. */
  status?: SchedulerSlotStatus;
  /** Optional visible label; falls back to a localized availability label. */
  title?: string;
  /** Semantic tone. Defaults to a tone derived from `status`. */
  tone?: SchedulerTone;
  /** Optional CSS color value (or `var(--token)`) overriding `tone`. */
  color?: string;
  /** Opaque host metadata preserved untouched. */
  metadata?: SchedulerMetadata;
}

/** A selected or opened event. */
export interface SchedulerEventTarget {
  /** Target discriminator. */
  target: 'event';
  /** Selected event object from the controlled model. */
  event: SchedulerEvent;
}

/** A selected or opened slot. */
export interface SchedulerSlotTarget {
  /** Target discriminator. */
  target: 'slot';
  /** Selected slot object from the controlled model. */
  slot: SchedulerSlot;
}

/** A selected or opened empty time range. */
export interface SchedulerRangeTarget {
  /** Target discriminator. */
  target: 'range';
  /** Proposed empty range and its snapping. */
  range: SchedulerSelection;
  /** Resource lane containing the range, when applicable. */
  resourceId?: string;
}

/** Anything a scheduler interaction can select or request to open. */
export type SchedulerTarget = SchedulerEventTarget | SchedulerSlotTarget | SchedulerRangeTarget;

/** Detail of cancelable `lm-schedule-select`. */
export type SchedulerSelectDetail = SchedulerTarget & {
  /** Interaction source that selected the target. */
  source: SchedulerInteractionSource;
};

/** Detail of cancelable `lm-schedule-open`. */
export type SchedulerOpenDetail = SchedulerTarget & {
  /** Interaction source that requested the editor. */
  source: SchedulerInteractionSource;
};

/** Kind of event change proposed by an interaction. */
export type SchedulerChangeKind = 'create' | 'move' | 'resize' | 'resource';

/** Proposed next state of an event interaction. */
export interface SchedulerChangeProposal {
  /** Proposed start instant or `YYYY-MM-DD` date when `allDay` is true. */
  start: string;
  /** Proposed exclusive end instant or date. */
  end: string;
  /** Whether the proposal is all-day. */
  allDay: boolean;
  /** Proposed resource lane identifier, or `undefined` for the default lane. */
  resourceId?: string;
  /** Proposed title for a created or edited event. */
  title?: string;
  /** Proposed lifecycle state. */
  status?: SchedulerEventStatus;
  /** Proposed semantic tone. */
  tone?: SchedulerTone;
  /** Proposed CSS color override. */
  color?: string;
  /** Proposed opaque host metadata. */
  metadata?: SchedulerMetadata;
}

/** Detail of cancelable `lm-schedule-change`. */
export interface SchedulerChangeDetail {
  /** Interaction that produced the proposal. */
  kind: SchedulerChangeKind;
  /** Original event for move, resize and resource changes; absent for create. */
  event?: SchedulerEvent;
  /** Proposed state. The host validates it and updates its own model. */
  next: SchedulerChangeProposal;
  /** Resized edge when `kind` is `resize`. */
  edge?: 'start' | 'end';
  /** Interaction source that produced the proposal. */
  source: SchedulerInteractionSource;
}

/** Detail of `lm-scheduler-date-change`. */
export interface SchedulerDateChangeDetail {
  /** Active anchor date (`YYYY-MM-DD`) after navigation. */
  date: string;
  /** Effective visible range after navigation. */
  range: SchedulerDateRange;
  /** Active view after navigation. */
  view: SchedulerView;
  /** Source of the navigation change. */
  source: SchedulerNavigationSource;
}

/** Detail of `lm-scheduler-view-change`. */
export interface SchedulerViewChangeDetail {
  /** New active view. */
  view: SchedulerView;
  /** Previous active view. */
  previous: SchedulerView;
}

/** Map of scheduler event names to their `detail` types. */
export interface SchedulerEventMap {
  'lm-scheduler-date-change': SchedulerDateChangeDetail;
  'lm-scheduler-view-change': SchedulerViewChangeDetail;
  'lm-schedule-select': SchedulerSelectDetail;
  'lm-schedule-open': SchedulerOpenDetail;
  'lm-schedule-change': SchedulerChangeDetail;
}
