/** Visible presentation mode of an `lm-scheduler`. */
export type SchedulerView = 'day' | 'week' | 'month' | 'agenda';

/** Control density axis shared by the design system. */
export type SchedulerSize = 'sm' | 'md' | 'lg';

/** Semantic tone axis shared by the design system. */
export type SchedulerTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

/** Placement strategy for overlapping timed events in grid views. */
export type SchedulerOverlapMode = 'columns' | 'stack';

/** Lifecycle status of an event. */
export type SchedulerEventStatus = 'default' | 'tentative' | 'confirmed' | 'cancelled';

/** Availability status of a bookable slot. */
export type SchedulerSlotStatus = 'available' | 'unavailable';

/** Source of a host-visible scheduler interaction. */
export type SchedulerInteractionSource = 'pointer' | 'keyboard' | 'api';

/** Pointer kind reported alongside pointer interactions. */
export type SchedulerPointerType = 'mouse' | 'touch' | 'pen';

/** Source that produced a view, date or visible range change. */
export type SchedulerRangeChangeSource = 'navigation' | 'view' | 'keyboard' | 'api';

/** Inclusive local-date range (`YYYY-MM-DD`). */
export interface SchedulerDateRange {
  /** Inclusive start date. */
  start: string;
  /** Inclusive end date. */
  end: string;
}

/**
 * Host-provided recurrence summary attached to each expanded instance.
 *
 * The host expands recurring rules into concrete {@link SchedulerEvent}
 * instances. The scheduler renders the summary and never parses or expands
 * rules.
 */
export interface SchedulerRecurrence {
  /** Stable host series identifier shared by every expanded instance. */
  seriesId: string;
  /**
   * Optional RFC 5545 rule or equivalent kept for display and export. Never
   * parsed, expanded or rewritten by the UI.
   */
  rule?: string;
  /** Optional localized summary shown as the recurrence indicator. */
  label?: string;
}

/**
 * One concrete event instance owned by the host.
 *
 * Timed events use ISO 8601 instants (`Z` or explicit offset) for `start` and
 * exclusive `end`. All-day events use inclusive `YYYY-MM-DD` for `start` and
 * exclusive `YYYY-MM-DD` for `end`; the end date is not displayed as an
 * occupied day. The scheduler never mutates events or persists changes.
 */
export interface SchedulerEvent {
  /** Stable unique identifier. */
  id: string;
  /** Primary visible label. */
  title: string;
  /** Optional secondary line shown in agenda rows and editor hints. */
  description?: string;
  /**
   * ISO 8601 instant with `Z` or explicit offset for timed events, or
   * inclusive `YYYY-MM-DD` for all-day events.
   */
  start: string;
  /**
   * Exclusive ISO 8601 instant for timed events, or exclusive `YYYY-MM-DD`
   * for all-day events.
   */
  end: string;
  /** Renders in the all-day band or date cells. Defaults to `false`. */
  allDay?: boolean;
  /**
   * Resource lane identifier. When resources are configured, missing or
   * unknown ids render in the unassigned lane.
   */
  resourceId?: string;
  /** Lifecycle status. Defaults to `default`. */
  status?: SchedulerEventStatus;
  /** Semantic tone. Defaults to `primary`. */
  tone?: SchedulerTone;
  /** Optional CSS color override supplied by the host model. */
  color?: string;
  /**
   * Host validation flag that marks overlap or limit conflicts. The scheduler
   * shows and announces the state but never computes business conflicts.
   */
  conflict?: boolean;
  /** Disallows move, resize, resource-change and delete interactions. */
  locked?: boolean;
  /** Recurrence summary for expanded instances. */
  recurrence?: SchedulerRecurrence;
  /** Opaque host payload. Never interpreted, rendered or mutated. */
  metadata?: Readonly<Record<string, unknown>>;
}

/** A schedulable calendar, professional, room or resource lane. */
export interface SchedulerResource {
  /** Stable identifier matched by `SchedulerEvent.resourceId`. */
  id: string;
  /** Visible lane heading. */
  label: string;
  /** Optional secondary line in the lane header. */
  description?: string;
  /** Semantic tone for the lane header. Defaults to `neutral`. */
  tone?: SchedulerTone;
  /** Optional CSS color override for the lane marker. */
  color?: string;
  /** Keeps the lane visible while blocking slot selection and event drops. */
  disabled?: boolean;
  /** Opaque host payload. Never interpreted or mutated. */
  metadata?: Readonly<Record<string, unknown>>;
}

/** A bookable, unavailable or blocked availability range. */
export interface SchedulerSlot {
  /** Stable unique identifier. */
  id: string;
  /** Start instant, or inclusive `YYYY-MM-DD` for all-day slots. */
  start: string;
  /** Exclusive end instant, or exclusive `YYYY-MM-DD` for all-day slots. */
  end: string;
  /** Renders in the all-day band or date cells. Defaults to `false`. */
  allDay?: boolean;
  /** Resource lane identifier. */
  resourceId?: string;
  /** Availability status. Defaults to `available`. */
  status?: SchedulerSlotStatus;
  /** Visible label shown inside the block. */
  label?: string;
  /** Semantic tone. Defaults to `neutral`. */
  tone?: SchedulerTone;
  /** Optional CSS color override supplied by the host model. */
  color?: string;
  /**
   * Whether an available slot may be selected or dragged. Defaults to `true`
   * when the status is `available`, and `false` otherwise.
   */
  selectable?: boolean;
  /** Opaque host payload. Never interpreted, rendered or mutated. */
  metadata?: Readonly<Record<string, unknown>>;
}

/**
 * Presentational context shared by the standalone scheduler children.
 * `<lm-scheduler>` supplies it automatically to the pieces it renders.
 */
export interface SchedulerContext {
  /** Active view. Defaults to `week`. */
  view: SchedulerView;
  /** Anchor date (`YYYY-MM-DD`). Empty resolves to today. */
  date: string;
  /** Display IANA time zone. Empty resolves like `lm-scheduler.timeZone`. */
  timeZone: string;
  /** First visible hour (`0`–`23`). Defaults to `0`. */
  hourStart: number;
  /** Exclusive end hour (`1`–`24`). Defaults to `24`. */
  hourEnd: number;
  /** Duration of a generated slot in minutes. Defaults to `30`. */
  slotDuration: number;
  /** Snapping step for direct interactions in minutes. Defaults to `15`. */
  snapMinutes: number;
  /** Whether direct editing interactions are allowed. Defaults to `true`. */
  editable: boolean;
  /** BCP 47 locale override. Empty resolves to the active locale. */
  locale: string;
}

/** Proposed timing and resource fields for a direct schedule change. */
export interface SchedulerEventDraft {
  /** Proposed start in the same format as {@link SchedulerEvent.start}. */
  start: string;
  /** Proposed exclusive end in the same format as {@link SchedulerEvent.end}. */
  end: string;
  /** Whether the proposal is all-day. */
  allDay: boolean;
  /** Proposed resource lane identifier. */
  resourceId?: string;
}

/**
 * Direct manipulation actions covered by change guards. Creation is initiated
 * through {@link SchedulerSelectionDetail} and confirmed by the host editor.
 */
export type SchedulerChangeAction = 'move' | 'resize' | 'resource' | 'delete';

/** Detail of the `lm-change` event for navigation, view and date changes. */
export interface SchedulerRangeChangeDetail {
  /** Active view after the change. */
  view: SchedulerView;
  /** Active anchor date (`YYYY-MM-DD`) after the change. */
  date: string;
  /** Visible inclusive date range after the change. */
  range: SchedulerDateRange;
  /** Interaction that produced the change. */
  source: SchedulerRangeChangeSource;
}

/**
 * Detail of `lm-schedule-select`. Selecting an empty range starts event
 * creation in the host editor; selecting an event starts editing or details.
 */
export interface SchedulerSelectionDetail {
  /** Selected target kind. */
  target: 'slot' | 'event';
  /** Selected start instant or inclusive date. */
  start: string;
  /** Selected exclusive end instant or date. */
  end: string;
  /** Whether the selection is all-day. */
  allDay: boolean;
  /** Selected event identifier when `target` is `event`. */
  eventId?: string;
  /** Selected slot identifier when an existing availability slot was chosen. */
  slotId?: string;
  /** Selected resource lane identifier. */
  resourceId?: string;
  /** Interaction source. */
  source: SchedulerInteractionSource;
  /** Pointer kind when `source` is `pointer`. */
  pointerType?: SchedulerPointerType;
}

/**
 * Detail of `lm-before-schedule-change` (cancelable) and `lm-schedule-change`
 * (accepted). `after` is `null` for `delete`; the host applies the proposal to
 * its own model and updates the scheduler's `events` property.
 */
export interface SchedulerScheduleChangeDetail {
  /** Direct manipulation action. */
  action: SchedulerChangeAction;
  /** Identifier of the event being changed. */
  eventId: string;
  /** Current event timing and resource fields. */
  before: SchedulerEventDraft;
  /** Proposed timing and resource fields, or `null` for deletion. */
  after: SchedulerEventDraft | null;
  /** Interaction source. */
  source: SchedulerInteractionSource;
  /** Pointer kind when `source` is `pointer`. */
  pointerType?: SchedulerPointerType;
}
