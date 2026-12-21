import { html, nothing, type PropertyValues } from 'lit';
import { createId, defineElement, LumbreElement, ViewportController } from '@lumbre-ui/core';
import { enableLocaleUpdates, getLocale, msg } from '@lumbre-ui/core/i18n';
import {
  addSchedulerDays,
  enumerateSchedulerDates,
  instantToZonedDate,
  instantToZonedMinutes,
  instantToZonedParts,
  isSchedulerDate,
  localDateMinutesToInstant,
  normalizeSchedulerDateRange,
  parseSchedulerDate,
  parseSchedulerInstant,
  resolveSchedulerTimeZone,
  schedulerDateRangeDayCount,
  schedulerMonthGrid,
  schedulerViewRange,
  shiftSchedulerDateRange,
  stepSchedulerDate,
  todayInTimeZone,
} from './scheduler-date.js';
import {
  SCHEDULER_DAY_MINUTES,
  assignSchedulerLanes,
  clampSchedulerMinutes,
  eventDaySegments,
  formatSchedulerClock,
  generateSchedulerTimeSlots,
  layoutSchedulerAllDayRows,
  layoutSchedulerOverlaps,
  moveSchedulerTimeRange,
  resizeSchedulerTimeRange,
  snapSchedulerMinutes,
  snapSchedulerWallMinutes,
  type SchedulerDaySegment,
  type SchedulerOverlapBox,
  type SchedulerTimeSlot,
} from './scheduler-geometry.js';
import {
  schedulerEventStatus,
  schedulerEventStatusLabel,
  schedulerEventTimeLabel,
  schedulerEventTone,
  schedulerSlotStatus,
  schedulerSlotStatusLabel,
  schedulerSlotTimeLabel,
  schedulerSlotTone,
} from './scheduler-format.js';
import type {
  SchedulerChangeDetail,
  SchedulerChangeKind,
  SchedulerChangeProposal,
  SchedulerDateChangeDetail,
  SchedulerDateRange,
  SchedulerEvent,
  SchedulerInteractionSource,
  SchedulerOpenDetail,
  SchedulerOverlapStrategy,
  SchedulerRangeTarget,
  SchedulerResource,
  SchedulerSelectDetail,
  SchedulerSelection,
  SchedulerSlot,
  SchedulerSlotStatus,
  SchedulerTarget,
  SchedulerView,
  SchedulerViewChangeDetail,
} from './scheduler-types.js';
import { schedulerStyles } from './scheduler.styles.js';
import '../scheduler-event/index.js';
import '../scheduler-resource/index.js';
import '../scheduler-slot/index.js';

const VIEWS: readonly SchedulerView[] = ['day', 'week', 'month', 'agenda'];
const DAY_MS = 86_400_000;

interface LayoutEvent {
  id: string;
  startMinutes: number;
  endMinutes: number;
  event: SchedulerEvent;
  continuesBefore: boolean;
  continuesAfter: boolean;
}

interface TimedEventEntry {
  event: SchedulerEvent;
  segment: SchedulerDaySegment;
  resourceId?: string;
  laneIndex?: number;
}

interface SlotEntry {
  slot: SchedulerSlot;
  segment: SchedulerDaySegment;
  resourceId?: string;
  laneIndex?: number;
}

interface AllDayEventEntry {
  event: SchedulerEvent;
  segments: SchedulerDaySegment[];
  range: SchedulerDateRange;
  resourceId?: string;
  laneIndex?: number;
}

interface AgendaEntry {
  event: SchedulerEvent;
  date: string;
  timeLabel: string;
  sortKey: number;
  allDay: boolean;
}

interface InteractionPreview {
  kind: SchedulerChangeKind;
  source: SchedulerInteractionSource;
  event?: SchedulerEvent;
  edge?: 'start' | 'end';
  day: string;
  laneIndex: number;
  startMinutes: number;
  endMinutes: number;
  proposal: SchedulerChangeProposal;
}

interface PointerInteraction {
  pointerId: number;
  source: 'pointer' | 'touch';
  kind: 'event' | 'slot' | 'body' | 'resize-start' | 'resize-end';
  event?: SchedulerEvent;
  slot?: SchedulerSlot;
  edge?: 'start' | 'end';
  startClientX: number;
  startClientY: number;
  originDay: string;
  originLaneIndex: number;
  originResourceId?: string;
  originBody: HTMLElement | null;
  focusTarget: HTMLElement;
  started: boolean;
  anchorMinutes?: number;
}

interface RangeOverlay {
  day: string;
  laneIndex: number;
  startMinutes: number;
  endMinutes: number;
}

interface WeekInfo {
  firstDay?: number;
}

function instantToIso(ms: number): string {
  const value = new Date(ms).toISOString();
  return value.endsWith('.000Z') ? `${value.slice(0, -5)}Z` : value;
}

function localeFirstDay(locale: string): number {
  try {
    const info = (new Intl.Locale(locale) as Intl.Locale & { weekInfo?: WeekInfo }).weekInfo;
    if (info?.firstDay) return info.firstDay % 7;
  } catch {
    // Older engines fall back to Sunday.
  }
  return 0;
}

function dateFromISO(value: string): Date | null {
  const parts = parseSchedulerDate(value);
  if (!parts) return null;
  const date = new Date(0);
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

function formatCalendarDate(
  value: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  const date = dateFromISO(value);
  if (!date) return value;
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(date);
  } catch {
    return value;
  }
}

function dateSortKey(value: string): number {
  return dateFromISO(value)?.getTime() ?? 0;
}

function differenceInDays(from: string, to: string): number {
  const start = dateFromISO(from);
  const end = dateFromISO(to);
  if (!start || !end) return 0;
  return Math.round((end.getTime() - start.getTime()) / DAY_MS);
}

function slotDaySegments(
  slot: SchedulerSlot,
  options: { timeZone: string; range: SchedulerDateRange },
): SchedulerDaySegment[] {
  if (!slot) return [];
  return eventDaySegments(
    {
      id: slot.id,
      title: slot.title ?? '',
      start: slot.start,
      end: slot.end,
    },
    options,
  );
}

/**
 * A controlled scheduling container with day, week, month and agenda views.
 *
 * The host owns the controlled `events`, `resources` and `slots` model and the
 * business rules. `lm-scheduler` owns view state, internal navigation, localized
 * labels, time-zone projection, the current-time marker and the semantic agenda
 * alternative. Programmatic property updates do not emit user events; internal
 * navigation updates the properties and emits `lm-scheduler-date-change` and
 * `lm-scheduler-view-change`.
 *
 * @summary Accessible scheduling container with day, week, month and agenda views.
 *
 * @customElement lm-scheduler
 *
 * @slot header - Replaces the visible range title in the header.
 * @slot toolbar - Host actions added to the header.
 * @slot empty - Content shown when the agenda view has no events.
 *
 * @part base - The scheduler surface.
 * @part header - The header row.
 * @part navigation - Previous, today and next controls.
 * @part previous - Previous span button.
 * @part today - Today button.
 * @part next - Next span button.
 * @part title - Visible range title.
 * @part view-switcher - View selector group.
 * @part view-button - View selector button.
 * @part toolbar - Host toolbar wrapper.
 * @part viewport - View viewport wrapper.
 * @part day-header - Day column header.
 * @part all-day - All-day band.
 * @part time-axis - Time axis.
 * @part time-grid - Timed day grid.
 * @part day - One day column.
 * @part day-body - One day timed body.
 * @part resource - A rendered resource lane.
 * @part lane-body - A lane timed body inside a resource.
 * @part event - Rendered event piece.
 * @part slot - Rendered availability slot piece.
 * @part selection - Selection, create, move and resize preview overlay.
 * @part now - Current-time marker.
 * @part month - Month day grid.
 * @part month-day - One month day cell.
 * @part month-all-day-rows - Row-packed all-day events in a month week.
 * @part agenda - Semantic agenda table.
 * @part agenda-row - One agenda event row.
 * @part agenda-empty - Empty agenda state.
 * @part status - Polite live status region.
 *
 * @cssprop --lm-scheduler-bg - Scheduler background.
 * @cssprop --lm-scheduler-fg - Primary text color.
 * @cssprop --lm-scheduler-muted - Secondary and axis text.
 * @cssprop --lm-scheduler-border - Grid and lane borders.
 * @cssprop --lm-scheduler-slot-height - Height of one `slotMinutes` row.
 * @cssprop --lm-scheduler-axis-width - Time-axis gutter width.
 * @cssprop --lm-scheduler-resource-width - Resource lane width in horizontal layouts.
 * @cssprop --lm-scheduler-event-bg - Event background.
 * @cssprop --lm-scheduler-event-fg - Event text color.
 * @cssprop --lm-scheduler-event-border - Event border color.
 * @cssprop --lm-scheduler-event-radius - Event corner radius.
 * @cssprop --lm-scheduler-event-stack-offset - Visual offset for stacked overlaps.
 * @cssprop --lm-scheduler-slot-bg - Slot surface background.
 * @cssprop --lm-scheduler-slot-available - Available slot accent.
 * @cssprop --lm-scheduler-slot-unavailable - Unavailable slot accent.
 * @cssprop --lm-scheduler-slot-pending - Pending slot accent.
 * @cssprop --lm-scheduler-selection-bg - Selection preview background.
 * @cssprop --lm-scheduler-now-color - Current-time marker color.
 * @cssprop --lm-scheduler-lane-header-height - Resource lane header row height.
 * @cssprop --lm-scheduler-all-day-row-height - One all-day row height.
 *
 * @fires lm-scheduler-view-change - Emitted when the active view changes.
 * @fires lm-scheduler-date-change - Emitted when internal navigation changes the date/range.
 * @fires lm-schedule-select - Cancelable selection of an event, slot or range.
 * @fires lm-schedule-open - Cancelable request to open an event, slot or range in an editor.
 * @fires lm-schedule-change - Cancelable create, move, resize or resource proposal.
 */
export class LmScheduler extends LumbreElement {
  static styles = schedulerStyles;

  static properties = {
    view: { type: String, reflect: true },
    date: { type: String },
    range: { attribute: false },
    views: { attribute: false },
    timeZone: { attribute: 'time-zone', type: String },
    locale: { type: String },
    firstDayOfWeek: { attribute: 'first-day-of-week', type: Number },
    resources: { attribute: false },
    events: { attribute: false },
    slots: { attribute: false },
    overlapStrategy: { attribute: 'overlap-strategy', type: String, reflect: true },
    slotMinutes: { attribute: 'slot-minutes', type: Number },
    snapMinutes: { attribute: 'snap-minutes', type: Number },
    scrollHour: { attribute: 'scroll-hour', type: Number },
    showCurrentTime: { attribute: 'show-current-time', type: Boolean, reflect: true },
    cues: { type: Boolean, reflect: true },
    interactive: { type: Boolean, reflect: true },
    label: { type: String },
    announcement: { state: true },
  };

  /** Active view: day, week, month or agenda. */
  declare view: SchedulerView;
  /** Active anchor date (`YYYY-MM-DD`) in the display time zone. */
  declare date: string;
  /** Optional explicit inclusive visible date range. */
  declare range: SchedulerDateRange | null;
  /** Views offered in the switcher, in order. */
  declare views: readonly SchedulerView[];
  /** IANA display time zone; invalid values fall back to the system zone then UTC. */
  declare timeZone: string;
  /** BCP 47 locale override for labels and date formatting. */
  declare locale: string;
  /** First weekday: 0 Sunday … 6 Saturday; derived from the locale when unset. */
  declare firstDayOfWeek: number | undefined;
  /** Controlled resource lanes. */
  declare resources: readonly SchedulerResource[];
  /** Controlled events. */
  declare events: readonly SchedulerEvent[];
  /** Controlled availability slots. */
  declare slots: readonly SchedulerSlot[];
  /** Overlap layout strategy for timed events. */
  declare overlapStrategy: SchedulerOverlapStrategy;
  /** Time-grid row increment in minutes. */
  declare slotMinutes: number;
  /** Interaction snapping increment in minutes. */
  declare snapMinutes: number;
  /** Initial vertical scroll hour for day and week grids. */
  declare scrollHour: number;
  /** Renders the current-time marker when today is visible. */
  declare showCurrentTime: boolean;
  /** Adds non-color pattern cues to event, resource and slot tones. */
  declare cues: boolean;
  /** Enables optional pointer, touch and keyboard interactions. */
  declare interactive: boolean;
  /** Accessible name for the scheduler region. */
  declare label: string;
  declare private announcement: string;

  private readonly statusId = createId('lm-scheduler-status');
  private now = new Date(0);
  private timer: number | undefined;
  private scrollFrame: number | undefined;
  private lastScrollKey = '';
  private focusKey: string | null = null;
  private selectedTarget: SchedulerTarget | null = null;
  private selectedRangeOverlay: RangeOverlay | null = null;
  private preview: InteractionPreview | null = null;
  private pointerInteraction: PointerInteraction | null = null;
  private pendingFocus: { eventId?: string; slotId?: string; focusKey?: string } | null = null;
  private suppressNextClick = false;
  private suppressTimer: number | undefined;

  constructor() {
    super();
    this.view = 'week';
    this.date = '';
    this.range = null;
    this.views = [...VIEWS];
    this.timeZone = '';
    this.locale = '';
    this.firstDayOfWeek = undefined;
    this.resources = [];
    this.events = [];
    this.slots = [];
    this.overlapStrategy = 'columns';
    this.slotMinutes = 30;
    this.snapMinutes = 15;
    this.scrollHour = 8;
    this.showCurrentTime = true;
    this.cues = false;
    this.interactive = false;
    this.label = '';
    this.announcement = '';
    enableLocaleUpdates(this);
    new ViewportController(this, { reflect: true });
  }

  /** Effective inclusive visible date range in the resolved time zone. */
  get visibleRange(): SchedulerDateRange {
    const explicit = this.range ? normalizeRange(this.range) : null;
    if (explicit) return explicit;
    const range = schedulerViewRange(this.resolvedView, this.effectiveDate, {
      firstDayOfWeek: this.resolvedFirstDayOfWeek,
    });
    return range ?? { start: this.effectiveDate, end: this.effectiveDate };
  }

  /** Effective IANA time zone used for projection. */
  get resolvedTimeZone(): string {
    return resolveSchedulerTimeZone(this.timeZone);
  }

  /** Effective BCP 47 locale used for labels and formatting. */
  get resolvedLocale(): string {
    return this.locale || getLocale();
  }

  /** Normalized active view after checking `views`. */
  get resolvedView(): SchedulerView {
    const current = this.view as SchedulerView;
    const views = this.enabledViews;
    return views.includes(current) ? current : (views[0] ?? 'week');
  }

  private get effectiveDate(): string {
    return isSchedulerDate(this.date) ? this.date : todayInTimeZone(this.resolvedTimeZone);
  }

  private get enabledViews(): SchedulerView[] {
    const raw = Array.isArray(this.views) ? this.views : [];
    const views: SchedulerView[] = [];
    for (const candidate of raw) {
      if (VIEWS.includes(candidate) && !views.includes(candidate)) views.push(candidate);
    }
    return views.length > 0 ? views : ['week'];
  }

  private get resolvedFirstDayOfWeek(): number {
    const value = this.firstDayOfWeek;
    if (value !== undefined && Number.isInteger(value) && value >= 0 && value <= 6) {
      return value % 7;
    }
    return localeFirstDay(this.resolvedLocale);
  }

  private get resolvedSlotMinutes(): number {
    const value = this.slotMinutes;
    if (!Number.isFinite(value) || value <= 0) return 30;
    return Math.min(720, Math.max(1, Math.trunc(value)));
  }

  private get resolvedScrollHour(): number {
    const value = this.scrollHour;
    if (!Number.isFinite(value)) return 8;
    return Math.min(23, Math.max(0, Math.trunc(value)));
  }

  private get resolvedSnapMinutes(): number {
    const value = this.snapMinutes;
    if (!Number.isFinite(value) || value <= 0) return 15;
    return Math.min(720, Math.max(1, Math.trunc(value)));
  }

  private get resolvedOverlapStrategy(): SchedulerOverlapStrategy {
    return this.overlapStrategy === 'stack' ? 'stack' : 'columns';
  }

  private get eventList(): readonly SchedulerEvent[] {
    return Array.isArray(this.events) ? this.events : [];
  }

  private get resourceList(): readonly SchedulerResource[] {
    return Array.isArray(this.resources) ? this.resources : [];
  }

  private get slotList(): readonly SchedulerSlot[] {
    return Array.isArray(this.slots) ? this.slots : [];
  }

  /** Moves the active date or range back one view span. */
  previous(): void {
    const explicit = this.range ? normalizeRange(this.range) : null;
    const current = this.effectiveDate;
    if (explicit) {
      const shifted = shiftSchedulerDateRange(explicit, -1);
      if (shifted) {
        const delta = -schedulerDateRangeDayCount(explicit);
        this.commitDate(addSchedulerDays(current, delta), 'previous', shifted);
        return;
      }
    }
    this.commitDate(stepSchedulerDate(current, this.resolvedView, -1), 'previous');
  }

  /** Moves the active date or range forward one view span. */
  next(): void {
    const explicit = this.range ? normalizeRange(this.range) : null;
    const current = this.effectiveDate;
    if (explicit) {
      const shifted = shiftSchedulerDateRange(explicit, 1);
      if (shifted) {
        const delta = schedulerDateRangeDayCount(explicit);
        this.commitDate(addSchedulerDays(current, delta), 'next', shifted);
        return;
      }
    }
    this.commitDate(stepSchedulerDate(current, this.resolvedView, 1), 'next');
  }

  /** Moves to today in the resolved time zone. */
  today(): void {
    this.commitDate(todayInTimeZone(this.resolvedTimeZone), 'today');
  }

  /** Sets an ISO anchor date (`YYYY-MM-DD`) and emits navigation events. */
  goToDate(date: string): boolean {
    if (!isSchedulerDate(date)) return false;
    this.commitDate(date, 'api');
    return true;
  }

  /** Switches to one of the enabled views; returns false when unavailable. */
  setView(view: SchedulerView): boolean {
    if (!VIEWS.includes(view) || !this.enabledViews.includes(view)) return false;
    const previous = this.resolvedView;
    if (previous === view) return true;
    const previousRange = this.visibleRange;
    this.view = view;
    const nextRange = this.visibleRange;
    const detail: SchedulerViewChangeDetail = { view: this.resolvedView, previous };
    this.emit('lm-scheduler-view-change', detail);
    if (previousRange.start !== nextRange.start || previousRange.end !== nextRange.end) {
      const dateDetail: SchedulerDateChangeDetail = {
        date: this.effectiveDate,
        range: nextRange,
        view: this.resolvedView,
        source: 'view',
      };
      this.emit('lm-scheduler-date-change', dateDetail);
    }
    this.announcement = this.rangeTitle;
    this.requestUpdate();
    return true;
  }

  /** Focuses and reveals an event by id; returns false when unavailable. */
  focusEvent(id: string): boolean {
    return this.focusById('eventId', id);
  }

  /** Focuses and reveals a slot by id; returns false when unavailable. */
  focusSlot(id: string): boolean {
    return this.focusById('slotId', id);
  }

  private focusById(attribute: 'eventId' | 'slotId', id: string): boolean {
    if (!id || !this.renderRoot) return false;
    const nodes = this.renderRoot.querySelectorAll<HTMLElement>('[data-event-id], [data-slot-id]');
    for (const node of nodes) {
      if (node.dataset[attribute] !== id) continue;
      if (node.tabIndex < 0 && !this.interactive) node.tabIndex = -1;
      this.focusElement(node);
      return true;
    }
    return false;
  }

  private commitDate(
    targetDate: string,
    source: 'previous' | 'next' | 'today' | 'api',
    explicitNextRange?: SchedulerDateRange | null,
  ): void {
    const previousDate = this.effectiveDate;
    if (explicitNextRange) {
      this.range = explicitNextRange;
    } else if (this.range) {
      const explicit = normalizeRange(this.range);
      if (explicit) {
        const delta = differenceInDays(previousDate, targetDate);
        if (delta !== 0) {
          this.range = {
            start: addSchedulerDays(explicit.start, delta),
            end: addSchedulerDays(explicit.end, delta),
          };
        }
      }
    }
    this.date = targetDate;
    const detail: SchedulerDateChangeDetail = {
      date: this.effectiveDate,
      range: this.visibleRange,
      view: this.resolvedView,
      source,
    };
    this.emit('lm-scheduler-date-change', detail);
    this.announcement = this.rangeTitle;
    this.requestUpdate();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.showCurrentTime) this.startTimer();
    this.addEventListener('pointerdown', this.handlePointerDown);
    this.addEventListener('pointermove', this.handlePointerMove);
    this.addEventListener('pointerup', this.handlePointerUp);
    this.addEventListener('pointercancel', this.handlePointerCancel);
    this.addEventListener('lostpointercapture', this.handleLostPointerCapture);
    this.addEventListener('click', this.handleClick);
    this.addEventListener('dblclick', this.handleDoubleClick);
    this.addEventListener('keydown', this.handleKeyDown);
    this.addEventListener('focusin', this.handleFocusIn);
  }

  override disconnectedCallback(): void {
    this.stopTimer();
    this.removeEventListener('pointerdown', this.handlePointerDown);
    this.removeEventListener('pointermove', this.handlePointerMove);
    this.removeEventListener('pointerup', this.handlePointerUp);
    this.removeEventListener('pointercancel', this.handlePointerCancel);
    this.removeEventListener('lostpointercapture', this.handleLostPointerCapture);
    this.removeEventListener('click', this.handleClick);
    this.removeEventListener('dblclick', this.handleDoubleClick);
    this.removeEventListener('keydown', this.handleKeyDown);
    this.removeEventListener('focusin', this.handleFocusIn);
    if (this.pointerInteraction) this.releasePointer(this.pointerInteraction.pointerId);
    this.pointerInteraction = null;
    this.preview = null;
    this.removeAttribute('data-interacting');
    if (this.suppressTimer !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(this.suppressTimer);
      this.suppressTimer = undefined;
    }
    this.suppressNextClick = false;
    if (this.scrollFrame !== undefined && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.scrollFrame);
      this.scrollFrame = undefined;
    }
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (!isSchedulerDate(this.date)) {
      this.date = todayInTimeZone(this.resolvedTimeZone);
    }
    if (changed.has('range') && this.range) {
      const normalized = normalizeRange(this.range);
      if (!normalized) {
        this.range = null;
      } else if (normalized.start !== this.range.start || normalized.end !== this.range.end) {
        this.range = normalized;
      }
    }
    if (changed.has('view') || changed.has('views')) {
      const resolved = this.resolvedView;
      if (this.view !== resolved) this.view = resolved;
    }
    if (changed.has('interactive') && !this.interactive) {
      this.clearInteractionState();
    }
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    if (changed.has('showCurrentTime')) {
      if (this.showCurrentTime) this.startTimer();
      else this.stopTimer();
    }
    this.applyInitialScroll();
    this.syncRovingTabStops();
    this.flushPendingFocus();
  }

  private startTimer(): void {
    if (typeof window === 'undefined' || this.timer !== undefined) return;
    this.now = new Date();
    this.timer = window.setInterval(() => {
      this.now = new Date();
      this.requestUpdate();
    }, 60_000);
  }

  private stopTimer(): void {
    if (this.timer === undefined) return;
    if (typeof window !== 'undefined') window.clearInterval(this.timer);
    this.timer = undefined;
  }

  private applyInitialScroll(): void {
    if (typeof window === 'undefined') return;
    if (this.scrollFrame !== undefined) {
      window.cancelAnimationFrame(this.scrollFrame);
      this.scrollFrame = undefined;
    }
    this.scrollToInitialHour();
  }

  private scrollToInitialHour(): void {
    const view = this.resolvedView;
    if (view !== 'day' && view !== 'week') {
      this.lastScrollKey = '';
      return;
    }
    const range = this.visibleRange;
    const key = `${view}:${this.resolvedScrollHour}:${range.start}:${range.end}`;
    if (key === this.lastScrollKey) return;
    const scroll = this.renderRoot?.querySelector<HTMLElement>('[data-scroll]');
    const body = this.renderRoot?.querySelector<HTMLElement>('.day-body');
    if (!scroll || !body) {
      this.scheduleInitialScroll();
      return;
    }
    const height =
      body.scrollHeight || body.offsetHeight || body.getBoundingClientRect().height || 0;
    if (height <= 0) {
      this.scheduleInitialScroll();
      return;
    }
    this.lastScrollKey = key;
    scroll.scrollTop = (this.resolvedScrollHour * 60 * height) / 1440;
  }

  private scheduleInitialScroll(): void {
    if (typeof window === 'undefined' || this.scrollFrame !== undefined) return;
    this.scrollFrame = window.requestAnimationFrame(() => {
      this.scrollFrame = undefined;
      if (!this.isConnected) return;
      this.applyInitialScroll();
    });
  }

  private get rangeTitle(): string {
    const range = this.visibleRange;
    const locale = this.resolvedLocale;
    const view = this.resolvedView;
    const sameMonth = range.start.slice(0, 7) === range.end.slice(0, 7);
    if (view === 'month') {
      if (sameMonth) {
        return formatCalendarDate(range.start, locale, { month: 'long', year: 'numeric' });
      }
      const start = formatCalendarDate(range.start, locale, { month: 'short', day: 'numeric' });
      const end = formatCalendarDate(range.end, locale, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      return `${start} – ${end}`;
    }
    if (view === 'day' || range.start === range.end) {
      return formatCalendarDate(range.start, locale, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    }
    const start = formatCalendarDate(range.start, locale, { month: 'short', day: 'numeric' });
    const end = formatCalendarDate(range.end, locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    return `${start} – ${end}`;
  }

  private viewLabel(view: SchedulerView): string {
    switch (view) {
      case 'day':
        return msg('Day', { id: 'scheduler.day' });
      case 'week':
        return msg('Week', { id: 'scheduler.week' });
      case 'month':
        return msg('Month', { id: 'scheduler.month' });
      case 'agenda':
        return msg('Agenda', { id: 'scheduler.agenda' });
      default:
        return view;
    }
  }

  private statusLabel(status: SchedulerEvent['status']): string {
    return schedulerEventStatusLabel(status);
  }

  private slotStatusLabel(status: SchedulerSlotStatus | undefined): string {
    return schedulerSlotStatusLabel(status);
  }

  private resourceLabel(resourceId: string | undefined): string {
    if (resourceId) {
      const resource = this.resourceList.find((entry) => entry.id === resourceId);
      if (resource) return resource.title;
    }
    return msg('Unassigned', { id: 'scheduler.unassigned' });
  }

  private eventTimeLabel(event: SchedulerEvent): string {
    return schedulerEventTimeLabel(event, this.resolvedLocale, this.resolvedTimeZone);
  }

  private slotLabel(slot: SchedulerSlot, date: string): string {
    const dateLabel = formatCalendarDate(date, this.resolvedLocale, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    const status = schedulerSlotStatus(slot);
    const title = slot.title?.trim() ?? '';
    return [
      title || this.slotStatusLabel(status),
      dateLabel,
      schedulerSlotTimeLabel(slot, this.resolvedLocale, this.resolvedTimeZone),
      this.resourceLabel(slot.resourceId),
    ]
      .filter(Boolean)
      .join(' · ');
  }

  private eventTone(event: SchedulerEvent) {
    return schedulerEventTone(event);
  }

  private eventStatus(event: SchedulerEvent) {
    return schedulerEventStatus(event);
  }

  private eventLabel(event: SchedulerEvent, date: string): string {
    const dateLabel = formatCalendarDate(date, this.resolvedLocale, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    return [
      event.title,
      dateLabel,
      this.eventTimeLabel(event),
      this.statusLabel(event.status),
      this.resourceLabel(event.resourceId),
    ]
      .filter(Boolean)
      .join(' · ');
  }

  private formatWallClock(minutes: number): string {
    try {
      const date = new Date(Date.UTC(2000, 0, 1, 0, 0) + minutes * 60_000);
      return new Intl.DateTimeFormat(this.resolvedLocale, {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'UTC',
      }).format(date);
    } catch {
      return formatSchedulerClock(minutes);
    }
  }

  private readonly handleViewSelect = (view: SchedulerView): void => {
    this.setView(view);
  };

  private readonly handleViewKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    const view = target?.dataset.schedulerView as SchedulerView | undefined;
    if (!view) return;
    const views = this.enabledViews;
    const index = views.indexOf(view);
    if (index < 0) return;
    const rtl = this.matches(':dir(rtl)');
    let nextIndex: number;
    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (index + (rtl ? -1 : 1) + views.length) % views.length;
        break;
      case 'ArrowLeft':
        nextIndex = (index + (rtl ? 1 : -1) + views.length) % views.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = views.length - 1;
        break;
      default:
        return;
    }
    const nextView = views[nextIndex];
    if (!nextView) return;
    event.preventDefault();
    if (this.setView(nextView)) {
      void this.updateComplete.then(() => this.focusViewButton(nextView));
    }
  };

  private focusViewButton(view: SchedulerView): void {
    this.renderRoot
      ?.querySelector<HTMLElement>(`[data-scheduler-view="${view}"]`)
      ?.focus({ preventScroll: true });
  }

  private canonicalInstant(value: string): string {
    const ms = parseSchedulerInstant(value);
    return ms === null ? value : instantToIso(ms);
  }

  private eventById(id: string | undefined): SchedulerEvent | null {
    if (!id) return null;
    return this.eventList.find((event) => event && event.id === id) ?? null;
  }

  private slotById(id: string | undefined): SchedulerSlot | null {
    if (!id) return null;
    return this.slotList.find((slot) => slot && slot.id === id) ?? null;
  }

  private bodyFocusKey(day: string, laneIndex: number): string {
    return `body:${day}:${laneIndex}`;
  }

  private eventFocusKey(event: SchedulerEvent, day: string, laneIndex: number): string {
    return `event:${event.id}:${day}:${laneIndex}`;
  }

  private slotFocusKey(slot: SchedulerSlot, day: string, laneIndex: number): string {
    return `slot:${slot.id}:${day}:${laneIndex}`;
  }

  private rowFocusKey(event: SchedulerEvent): string {
    return `row:${event.id}`;
  }

  private isEventSelected(event: SchedulerEvent): boolean {
    return this.selectedTarget?.target === 'event' && this.selectedTarget.event.id === event.id;
  }

  private isSlotSelected(slot: SchedulerSlot): boolean {
    return this.selectedTarget?.target === 'slot' && this.selectedTarget.slot.id === slot.id;
  }

  private renderSelectionOverlay(overlay: RangeOverlay, active: boolean) {
    const start = clampSchedulerMinutes(
      Math.min(overlay.startMinutes, overlay.endMinutes),
      0,
      1440,
    );
    const end = clampSchedulerMinutes(Math.max(overlay.startMinutes, overlay.endMinutes), 0, 1440);
    if (end <= start) return nothing;
    const top = (start / 1440) * 100;
    const height = Math.max(0, ((end - start) / 1440) * 100);
    return html`
      <div
        part="selection"
        class="selection-preview${active ? ' selection-active' : ''}"
        data-preview=${active ? 'active' : 'selected'}
        aria-hidden="true"
        style=${`inset-block-start: ${top}%; block-size: ${height}%; inset-inline: 0;`}
      ></div>
    `;
  }

  private isRtl(): boolean {
    try {
      if (this.matches(':dir(rtl)')) return true;
    } catch {
      // Older engines do not support :dir(); fall back to dir/direction below.
    }
    if (this.closest('[dir="rtl"], [dir="auto"]')) {
      const dir = this.closest('[dir]')?.getAttribute('dir');
      if (dir === 'rtl') return true;
    }
    if (typeof document !== 'undefined' && document.documentElement.getAttribute('dir') === 'rtl') {
      return true;
    }
    try {
      return getComputedStyle(this).direction === 'rtl';
    } catch {
      return false;
    }
  }

  private announce(message: string): void {
    if (!message) return;
    if (this.announcement === message) {
      this.announcement = '';
      void this.updateComplete.then(() => {
        this.announcement = message;
      });
      return;
    }
    this.announcement = message;
  }

  private clearInteractionState(): void {
    if (this.pointerInteraction) {
      this.releasePointer(this.pointerInteraction.pointerId);
      this.pointerInteraction = null;
    }
    this.preview = null;
    this.removeAttribute('data-interacting');
    this.suppressNextClick = false;
    if (this.suppressTimer !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(this.suppressTimer);
      this.suppressTimer = undefined;
    }
    this.selectedTarget = null;
    this.selectedRangeOverlay = null;
    this.focusKey = null;
    this.pendingFocus = null;
  }

  private focusableItems(): HTMLElement[] {
    const nodes = [...(this.renderRoot?.querySelectorAll<HTMLElement>('[data-focus-key]') ?? [])];
    return nodes
      .map((node, index) => ({
        node,
        index,
        date: node.dataset.date ?? '',
        lane: Number(node.dataset.laneIndex ?? 0),
        start:
          node.dataset.focusKind === 'body'
            ? Number.POSITIVE_INFINITY
            : Number(node.dataset.startMinute ?? 0),
        kind: node.dataset.focusKind ?? '',
      }))
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.lane - b.lane ||
          a.start - b.start ||
          Number(a.kind === 'body') - Number(b.kind === 'body') ||
          a.index - b.index,
      )
      .map((entry) => entry.node);
  }

  private syncRovingTabStops(): void {
    const nodes = this.focusableItems();
    if (nodes.length === 0) return;
    if (!this.interactive) {
      for (const node of nodes) node.tabIndex = -1;
      return;
    }
    let active = this.focusKey
      ? nodes.find((node) => node.dataset.focusKey === this.focusKey)
      : undefined;
    if (!active) {
      active =
        nodes.find(
          (node) =>
            node.dataset.focusKind === 'event' ||
            node.dataset.focusKind === 'slot' ||
            node.dataset.focusKind === 'row',
        ) ?? nodes[0];
    }
    for (const node of nodes) node.tabIndex = node === active ? 0 : -1;
    this.focusKey = active?.dataset.focusKey ?? null;
  }

  private focusElement(node: HTMLElement, reveal = true): void {
    if (!node) return;
    const key = node.dataset.focusKey;
    if (key) this.focusKey = key;
    this.syncRovingTabStops();
    node.focus({ preventScroll: true });
    if (reveal) node.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  private flushPendingFocus(): void {
    const pending = this.pendingFocus;
    if (!pending) return;
    this.pendingFocus = null;
    let node: HTMLElement | undefined;
    if (pending.eventId) {
      node = [...(this.renderRoot?.querySelectorAll<HTMLElement>('[data-event-id]') ?? [])].find(
        (element) => element.dataset.eventId === pending.eventId,
      );
    } else if (pending.slotId) {
      node = [...(this.renderRoot?.querySelectorAll<HTMLElement>('[data-slot-id]') ?? [])].find(
        (element) => element.dataset.slotId === pending.slotId,
      );
    } else if (pending.focusKey) {
      node = [...(this.renderRoot?.querySelectorAll<HTMLElement>('[data-focus-key]') ?? [])].find(
        (element) => element.dataset.focusKey === pending.focusKey,
      );
    }
    if (node) this.focusElement(node);
  }

  private pathElements(event: Event): HTMLElement[] {
    if (typeof HTMLElement === 'undefined') return [];
    return event.composedPath().filter((node): node is HTMLElement => node instanceof HTMLElement);
  }

  private resolveTargetFromPath(path: readonly HTMLElement[]): {
    kind: 'event' | 'slot' | 'body';
    eventHost?: HTMLElement;
    slotHost?: HTMLElement;
    body?: HTMLElement;
    handle?: 'start' | 'end';
  } | null {
    const handleElement = path.find(
      (element) =>
        element.dataset.schedulerHandle === 'start' || element.dataset.schedulerHandle === 'end',
    );
    const handle = handleElement?.dataset.schedulerHandle as 'start' | 'end' | undefined;
    const eventHost = path.find(
      (element) =>
        (element.localName === 'lm-scheduler-event' || element.localName === 'tr') &&
        Boolean(element.dataset.eventId),
    );
    const slotHost = path.find(
      (element) => element.localName === 'lm-scheduler-slot' && Boolean(element.dataset.slotId),
    );
    const body = path.find((element) => element.classList.contains('day-body'));
    if (eventHost) return { kind: 'event', eventHost, body, handle };
    if (slotHost) return { kind: 'slot', slotHost, body };
    if (body) return { kind: 'body', body };
    return null;
  }

  private pointerSource(event: PointerEvent): 'pointer' | 'touch' {
    return event.pointerType === 'touch' ? 'touch' : 'pointer';
  }

  private capturePointer(pointerId: number): void {
    try {
      this.setPointerCapture?.(pointerId);
    } catch {
      // Pointer capture is best effort (unsupported in some test environments).
    }
  }

  private releasePointer(pointerId: number): void {
    try {
      if (this.hasPointerCapture?.(pointerId)) this.releasePointerCapture?.(pointerId);
    } catch {
      // Ignore capture cleanup errors.
    }
  }

  private suppressClick(): void {
    this.suppressNextClick = true;
    if (this.suppressTimer !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(this.suppressTimer);
    }
    if (typeof window !== 'undefined') {
      this.suppressTimer = window.setTimeout(() => {
        this.suppressNextClick = false;
        this.suppressTimer = undefined;
      }, 0);
    }
  }

  private pointerMinute(
    clientY: number,
    body: HTMLElement,
    mode: 'floor' | 'round' = 'round',
  ): number {
    const rect = body.getBoundingClientRect();
    if (rect.height <= 0) return this.resolvedScrollHour * 60;
    const raw = ((clientY - rect.top) / rect.height) * SCHEDULER_DAY_MINUTES;
    return snapSchedulerWallMinutes(raw, {
      step: this.resolvedSnapMinutes,
      min: 0,
      max: SCHEDULER_DAY_MINUTES,
      mode,
    });
  }

  private bodyAtPoint(clientX: number, clientY: number): HTMLElement | null {
    const bodies = [
      ...(this.renderRoot?.querySelectorAll<HTMLElement>('.day-body[data-date]') ?? []),
    ];
    for (const body of bodies) {
      const rect = body.getBoundingClientRect();
      if (
        rect.width > 0 &&
        rect.height > 0 &&
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        return body;
      }
    }
    return null;
  }

  private eventTimeMetrics(event: SchedulerEvent): {
    startMs: number;
    endMs: number;
    durationMs: number;
    durationMinutes: number;
    startDate: string;
    startMinutes: number;
  } | null {
    if (event.allDay) return null;
    const startMs = parseSchedulerInstant(event.start);
    const endMs = parseSchedulerInstant(event.end);
    if (startMs === null || endMs === null || endMs <= startMs) return null;
    const parts = instantToZonedParts(startMs, this.resolvedTimeZone);
    if (!parts) return null;
    const durationMs = endMs - startMs;
    return {
      startMs,
      endMs,
      durationMs,
      durationMinutes: durationMs / 60_000,
      startDate: parts.date,
      startMinutes: parts.minutes,
    };
  }

  private makeRangeTarget(
    day: string,
    startMinutes: number,
    endMinutes: number,
    resourceId?: string,
  ): SchedulerRangeTarget | null {
    const start = clampSchedulerMinutes(Math.min(startMinutes, endMinutes), 0, 1440);
    const end = clampSchedulerMinutes(Math.max(startMinutes, endMinutes), 0, 1440);
    if (end <= start) return null;
    const startIso = localDateMinutesToInstant(day, start, this.resolvedTimeZone);
    const endIso = localDateMinutesToInstant(day, end, this.resolvedTimeZone);
    if (!startIso || !endIso) return null;
    const range: SchedulerSelection = {
      start: this.canonicalInstant(startIso),
      end: this.canonicalInstant(endIso),
      allDay: false,
    };
    const target: SchedulerRangeTarget = { target: 'range', range };
    if (resourceId) target.resourceId = resourceId;
    return target;
  }

  private rangeOverlayFromTarget(
    target: SchedulerRangeTarget,
    fallbackDay?: string,
    fallbackLaneIndex?: number,
    fallbackMinutes?: { start: number; end: number },
  ): RangeOverlay | null {
    if (fallbackDay !== undefined && fallbackMinutes) {
      return {
        day: fallbackDay,
        laneIndex: fallbackLaneIndex ?? 0,
        startMinutes: fallbackMinutes.start,
        endMinutes: fallbackMinutes.end,
      };
    }
    const range = target.range;
    if (range.allDay) return null;
    const startMs = parseSchedulerInstant(range.start);
    if (startMs === null) return null;
    const day = instantToZonedDate(startMs, this.resolvedTimeZone);
    if (!day) return null;
    const startMinutes = instantToZonedMinutes(range.start, this.resolvedTimeZone) ?? 0;
    const endMs = parseSchedulerInstant(range.end);
    let endMinutes = 1440;
    if (endMs !== null) {
      const endDate = instantToZonedDate(endMs, this.resolvedTimeZone);
      endMinutes =
        endDate === day ? (instantToZonedMinutes(range.end, this.resolvedTimeZone) ?? 1440) : 1440;
    }
    let laneIndex = fallbackLaneIndex ?? 0;
    if (target.resourceId) {
      const bodies = [
        ...(this.renderRoot?.querySelectorAll<HTMLElement>(
          `.day-body[data-date="${day}"][data-resource-id="${target.resourceId}"]`,
        ) ?? []),
      ];
      const body = bodies[0];
      if (body) laneIndex = Number(body.dataset.laneIndex ?? laneIndex);
    }
    return { day, laneIndex, startMinutes, endMinutes };
  }

  private selectionLabel(selection: SchedulerSelection): string {
    if (selection.allDay) return `${selection.start} – ${selection.end}`;
    return (
      schedulerEventTimeLabel(
        {
          id: '',
          title: '',
          start: selection.start,
          end: selection.end,
          allDay: false,
        },
        this.resolvedLocale,
        this.resolvedTimeZone,
      ) || `${selection.start} – ${selection.end}`
    );
  }

  private targetLabel(target: SchedulerTarget): string {
    if (target.target === 'event') return target.event.title;
    if (target.target === 'slot') {
      const title = target.slot.title?.trim();
      return title || this.slotStatusLabel(schedulerSlotStatus(target.slot));
    }
    return this.selectionLabel(target.range);
  }

  private emitSelection(
    target: SchedulerTarget,
    source: SchedulerInteractionSource,
    focusTarget?: HTMLElement | null,
    overlay?: RangeOverlay | null,
  ): boolean {
    const detail = { ...target, source } as SchedulerSelectDetail;
    const request = this.emit('lm-schedule-select', detail, { cancelable: true });
    if (request.defaultPrevented) {
      this.announce(msg('Selection rejected', { id: 'scheduler.selectionRejected' }));
      return false;
    }
    this.selectedTarget = target;
    this.selectedRangeOverlay =
      target.target === 'range' ? (overlay ?? this.rangeOverlayFromTarget(target)) : null;
    this.announce(`${msg('Selected', { id: 'scheduler.selected' })}: ${this.targetLabel(target)}`);
    this.requestUpdate();
    if (focusTarget) this.focusElement(focusTarget);
    return true;
  }

  private emitOpen(
    target: SchedulerTarget,
    source: SchedulerInteractionSource,
    focusTarget?: HTMLElement | null,
  ): boolean {
    const detail = { ...target, source } as SchedulerOpenDetail;
    const request = this.emit('lm-schedule-open', detail, { cancelable: true });
    if (request.defaultPrevented) {
      this.announce(msg('Open request rejected', { id: 'scheduler.openRejected' }));
      return false;
    }
    this.announce(
      `${msg('Editor requested', { id: 'scheduler.openRequested' })}: ${this.targetLabel(target)}`,
    );
    if (focusTarget) this.focusElement(focusTarget);
    return true;
  }

  private changeAnnouncement(preview: InteractionPreview): string {
    const label =
      preview.event?.title ??
      this.selectionLabel({
        start: preview.proposal.start,
        end: preview.proposal.end,
        allDay: preview.proposal.allDay,
      });
    switch (preview.kind) {
      case 'create':
        return `${msg('Created', { id: 'scheduler.created' })}: ${label}`;
      case 'resize':
        return `${msg('Resized', { id: 'scheduler.resized' })}: ${label}`;
      case 'resource':
        return `${msg('Resource changed', { id: 'scheduler.resourceChanged' })}: ${label}`;
      default:
        return `${msg('Moved', { id: 'scheduler.moved' })}: ${label}`;
    }
  }

  private emitChangePreview(
    preview: InteractionPreview,
    focusTarget?: HTMLElement | null,
  ): boolean {
    const detail: SchedulerChangeDetail = {
      kind: preview.kind,
      next: preview.proposal,
      source: preview.source,
    };
    if (preview.event) detail.event = preview.event;
    if (preview.edge) detail.edge = preview.edge;
    this.preview = preview;
    const request = this.emit('lm-schedule-change', detail, { cancelable: true });
    if (request.defaultPrevented) {
      this.preview = null;
      this.announce(msg('Change rejected', { id: 'scheduler.changeRejected' }));
      this.requestUpdate();
      if (focusTarget) this.focusElement(focusTarget);
      else if (preview.event) this.pendingFocus = { eventId: preview.event.id };
      return false;
    }
    this.preview = null;
    this.announce(this.changeAnnouncement(preview));
    if (preview.event) {
      this.pendingFocus = { eventId: preview.event.id };
    } else if (focusTarget?.dataset.focusKey) {
      this.pendingFocus = { focusKey: focusTarget.dataset.focusKey };
    } else if (focusTarget) {
      this.pendingFocus = null;
    }
    this.requestUpdate();
    void this.updateComplete.then(() => this.flushPendingFocus());
    return true;
  }

  private createMovePreview(
    interaction: PointerInteraction,
    event: SchedulerEvent,
    clientX: number,
    clientY: number,
  ): InteractionPreview | null {
    const metrics = this.eventTimeMetrics(event);
    if (!metrics) return null;
    const targetBody = this.bodyAtPoint(clientX, clientY) ?? interaction.originBody;
    const targetDay = targetBody?.dataset.date ?? interaction.originDay;
    const targetLaneIndex = Number(targetBody?.dataset.laneIndex ?? interaction.originLaneIndex);
    const targetResourceId = targetBody
      ? targetBody.dataset.resourceId || undefined
      : interaction.originResourceId;
    const rect = interaction.originBody?.getBoundingClientRect();
    const height = rect?.height || targetBody?.getBoundingClientRect().height || 0;
    const deltaMinutes = height > 0 ? ((clientY - interaction.startClientY) / height) * 1440 : 0;
    const range = moveSchedulerTimeRange(
      {
        startMinutes: metrics.startMinutes,
        endMinutes: metrics.startMinutes + metrics.durationMinutes,
      },
      deltaMinutes,
      {
        step: this.resolvedSnapMinutes,
        min: 0,
        max: SCHEDULER_DAY_MINUTES,
      },
    );
    const deltaDays = differenceInDays(interaction.originDay, targetDay);
    const targetStartDate = addSchedulerDays(metrics.startDate, deltaDays);
    const startIso = localDateMinutesToInstant(
      targetStartDate,
      range.startMinutes,
      this.resolvedTimeZone,
    );
    if (!startIso) return null;
    const startMs = parseSchedulerInstant(startIso);
    if (startMs === null) return null;
    const endMs = startMs + metrics.durationMs;
    const timeChanged = startMs !== metrics.startMs || endMs !== metrics.endMs;
    const resourceChanged = (targetResourceId ?? '') !== (event.resourceId ?? '');
    if (!timeChanged && !resourceChanged) return null;
    const kind: SchedulerChangeKind = timeChanged ? 'move' : 'resource';
    const proposal: SchedulerChangeProposal = {
      start: instantToIso(startMs),
      end: instantToIso(endMs),
      allDay: false,
      resourceId: targetResourceId,
    };
    return {
      kind,
      source: interaction.source,
      event,
      day: targetDay,
      laneIndex: targetLaneIndex,
      startMinutes: range.startMinutes,
      endMinutes: Math.min(SCHEDULER_DAY_MINUTES, range.startMinutes + metrics.durationMinutes),
      proposal,
    };
  }

  private createResizePreview(
    interaction: PointerInteraction,
    event: SchedulerEvent,
    edge: 'start' | 'end',
    clientY: number,
  ): InteractionPreview | null {
    const metrics = this.eventTimeMetrics(event);
    if (!metrics) return null;
    const rect = interaction.originBody?.getBoundingClientRect();
    const height = rect?.height || 0;
    const deltaMinutes = height > 0 ? ((clientY - interaction.startClientY) / height) * 1440 : 0;
    return this.buildResizePreview(event, metrics, edge, deltaMinutes, {
      source: interaction.source,
      day: interaction.originDay,
      laneIndex: interaction.originLaneIndex,
    });
  }

  private buildResizePreview(
    event: SchedulerEvent,
    metrics: NonNullable<ReturnType<LmScheduler['eventTimeMetrics']>>,
    edge: 'start' | 'end',
    deltaMinutes: number,
    source: {
      source: SchedulerInteractionSource;
      day: string;
      laneIndex: number;
    },
  ): InteractionPreview | null {
    const range = resizeSchedulerTimeRange(
      {
        startMinutes: metrics.startMinutes,
        endMinutes: metrics.startMinutes + metrics.durationMinutes,
      },
      edge,
      deltaMinutes,
      {
        step: this.resolvedSnapMinutes,
        min: 0,
        max: SCHEDULER_DAY_MINUTES,
      },
    );
    let newStartMs = metrics.startMs;
    let newEndMs = metrics.endMs;
    if (edge === 'start') {
      const startIso = localDateMinutesToInstant(
        metrics.startDate,
        range.startMinutes,
        this.resolvedTimeZone,
      );
      if (!startIso) return null;
      const startMs = parseSchedulerInstant(startIso);
      if (startMs === null || startMs >= metrics.endMs) return null;
      newStartMs = startMs;
    } else {
      const endIso = localDateMinutesToInstant(
        metrics.startDate,
        range.endMinutes,
        this.resolvedTimeZone,
      );
      if (!endIso) return null;
      const endMs = parseSchedulerInstant(endIso);
      if (endMs === null || endMs <= metrics.startMs) return null;
      newEndMs = endMs;
    }
    if (newStartMs === metrics.startMs && newEndMs === metrics.endMs) return null;
    const proposal: SchedulerChangeProposal = {
      start: instantToIso(newStartMs),
      end: instantToIso(newEndMs),
      allDay: false,
      resourceId: event.resourceId,
    };
    const dayOffset = differenceInDays(metrics.startDate, source.day);
    const startMinutes = Math.max(0, range.startMinutes - dayOffset * 1440);
    const endMinutes = Math.min(SCHEDULER_DAY_MINUTES, range.endMinutes - dayOffset * 1440);
    return {
      kind: 'resize',
      source: source.source,
      event,
      edge,
      day: source.day,
      laneIndex: source.laneIndex,
      startMinutes,
      endMinutes,
      proposal,
    };
  }

  private createCreatePreview(
    day: string,
    laneIndex: number,
    resourceId: string | undefined,
    start: number,
    end: number,
    source: SchedulerInteractionSource,
  ): InteractionPreview | null {
    const startMinutes = clampSchedulerMinutes(Math.min(start, end), 0, 1440);
    let endMinutes = clampSchedulerMinutes(Math.max(start, end), 0, 1440);
    if (endMinutes <= startMinutes) {
      endMinutes = Math.min(1440, startMinutes + this.resolvedSnapMinutes);
    }
    if (endMinutes <= startMinutes) return null;
    const startIso = localDateMinutesToInstant(day, startMinutes, this.resolvedTimeZone);
    const endIso = localDateMinutesToInstant(day, endMinutes, this.resolvedTimeZone);
    if (!startIso || !endIso) return null;
    return {
      kind: 'create',
      source,
      day,
      laneIndex,
      startMinutes,
      endMinutes,
      proposal: {
        start: this.canonicalInstant(startIso),
        end: this.canonicalInstant(endIso),
        allDay: false,
        resourceId,
      },
    };
  }

  private createKeyboardMovePreview(
    event: SchedulerEvent,
    deltaMinutes: number,
    source: {
      day: string;
      laneIndex: number;
      deltaDays?: number;
      resourceId?: string;
      changeResource?: boolean;
    },
  ): InteractionPreview | null {
    const metrics = this.eventTimeMetrics(event);
    if (!metrics) return null;
    const deltaDays = source.deltaDays ?? 0;
    const startDate = addSchedulerDays(metrics.startDate, deltaDays);
    const range = moveSchedulerTimeRange(
      {
        startMinutes: metrics.startMinutes,
        endMinutes: metrics.startMinutes + metrics.durationMinutes,
      },
      deltaMinutes,
      {
        step: this.resolvedSnapMinutes,
        min: 0,
        max: SCHEDULER_DAY_MINUTES,
      },
    );
    const startIso = localDateMinutesToInstant(
      startDate,
      range.startMinutes,
      this.resolvedTimeZone,
    );
    if (!startIso) return null;
    const startMs = parseSchedulerInstant(startIso);
    if (startMs === null) return null;
    const endMs = startMs + metrics.durationMs;
    const resourceId = source.changeResource
      ? source.resourceId
      : (source.resourceId ?? event.resourceId);
    const resourceChanged = (resourceId ?? '') !== (event.resourceId ?? '');
    const timeChanged = startMs !== metrics.startMs || endMs !== metrics.endMs;
    if (!timeChanged && !resourceChanged) return null;
    const kind: SchedulerChangeKind = timeChanged ? 'move' : 'resource';
    return {
      kind,
      source: 'keyboard',
      event,
      day: source.day,
      laneIndex: source.laneIndex,
      startMinutes: range.startMinutes,
      endMinutes: Math.min(1440, range.startMinutes + metrics.durationMinutes),
      proposal: {
        start: instantToIso(startMs),
        end: instantToIso(endMs),
        allDay: false,
        resourceId,
      },
    };
  }

  private createKeyboardResizePreview(
    event: SchedulerEvent,
    edge: 'start' | 'end',
    deltaMinutes: number,
    source: { day: string; laneIndex: number },
  ): InteractionPreview | null {
    const metrics = this.eventTimeMetrics(event);
    if (!metrics) return null;
    return this.buildResizePreview(event, metrics, edge, deltaMinutes, {
      source: 'keyboard',
      day: source.day,
      laneIndex: source.laneIndex,
    });
  }

  private keyboardRangeTarget(body: HTMLElement): {
    target: SchedulerRangeTarget;
    overlay: RangeOverlay;
  } | null {
    const day = body.dataset.date ?? this.effectiveDate;
    const laneIndex = Number(body.dataset.laneIndex ?? 0);
    const resourceId = body.dataset.resourceId || undefined;
    const scroll = this.renderRoot?.querySelector<HTMLElement>('[data-scroll]');
    const bodyRect = body.getBoundingClientRect();
    const scrollRect = scroll?.getBoundingClientRect();
    let fraction = 0.5;
    if (scrollRect && bodyRect.height > 0) {
      fraction = (scrollRect.top + scrollRect.height / 2 - bodyRect.top) / bodyRect.height;
    }
    const raw = clampSchedulerMinutes(fraction * 1440, 0, 1440);
    const step = this.resolvedSnapMinutes;
    const duration = Math.min(1440, Math.max(step, this.resolvedSlotMinutes));
    let start = clampSchedulerMinutes(snapSchedulerMinutes(raw, step, 'floor'), 0, 1440);
    let end = Math.min(1440, start + duration);
    if (end - start < duration) {
      start = Math.max(0, 1440 - duration);
      end = 1440;
    }
    const target = this.makeRangeTarget(day, start, end, resourceId);
    if (!target) return null;
    return {
      target,
      overlay: { day, laneIndex, startMinutes: start, endMinutes: end },
    };
  }

  private pointerRangeTarget(
    body: HTMLElement,
    clientY: number,
  ): {
    target: SchedulerRangeTarget;
    overlay: RangeOverlay;
    laneIndex: number;
  } | null {
    const day = body.dataset.date ?? this.effectiveDate;
    const laneIndex = Number(body.dataset.laneIndex ?? 0);
    const resourceId = body.dataset.resourceId || undefined;
    const duration = Math.min(1440, Math.max(this.resolvedSnapMinutes, this.resolvedSlotMinutes));
    let start = this.pointerMinute(clientY, body, 'floor');
    let end = Math.min(1440, start + duration);
    if (end - start < duration) {
      start = Math.max(0, 1440 - duration);
      end = 1440;
    }
    const target = this.makeRangeTarget(day, start, end, resourceId);
    if (!target) return null;
    return { target, overlay: { day, laneIndex, startMinutes: start, endMinutes: end }, laneIndex };
  }

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (!this.interactive || event.defaultPrevented) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (this.pointerInteraction) return;
    const path = this.pathElements(event);
    const target = this.resolveTargetFromPath(path);
    if (!target) return;
    const source = this.pointerSource(event);
    let interaction: PointerInteraction | null = null;
    if (target.kind === 'event' && target.eventHost) {
      const controlled = this.eventById(target.eventHost.dataset.eventId);
      if (!controlled) return;
      const day = target.eventHost.dataset.date ?? this.effectiveDate;
      const laneIndex = Number(target.eventHost.dataset.laneIndex ?? 0);
      const edge = target.handle;
      interaction = {
        pointerId: event.pointerId,
        source,
        kind: edge === 'start' ? 'resize-start' : edge === 'end' ? 'resize-end' : 'event',
        event: controlled,
        edge,
        startClientX: event.clientX,
        startClientY: event.clientY,
        originDay: day,
        originLaneIndex: laneIndex,
        originResourceId: controlled.resourceId,
        originBody: target.body ?? null,
        focusTarget: target.eventHost,
        started: false,
      };
    } else if (target.kind === 'slot' && target.slotHost) {
      const controlled = this.slotById(target.slotHost.dataset.slotId);
      if (!controlled) return;
      interaction = {
        pointerId: event.pointerId,
        source,
        kind: 'slot',
        slot: controlled,
        startClientX: event.clientX,
        startClientY: event.clientY,
        originDay: target.slotHost.dataset.date ?? this.effectiveDate,
        originLaneIndex: Number(target.slotHost.dataset.laneIndex ?? 0),
        originResourceId: controlled.resourceId,
        originBody: target.body ?? null,
        focusTarget: target.slotHost,
        started: false,
      };
    } else if (target.kind === 'body' && target.body) {
      const body = target.body;
      const day = body.dataset.date ?? this.effectiveDate;
      const laneIndex = Number(body.dataset.laneIndex ?? 0);
      interaction = {
        pointerId: event.pointerId,
        source,
        kind: 'body',
        startClientX: event.clientX,
        startClientY: event.clientY,
        originDay: day,
        originLaneIndex: laneIndex,
        originResourceId: body.dataset.resourceId || undefined,
        originBody: body,
        focusTarget: body,
        started: false,
        anchorMinutes: this.pointerMinute(event.clientY, body, 'floor'),
      };
    }
    if (!interaction) return;
    this.pointerInteraction = interaction;
    this.suppressNextClick = false;
    this.setAttribute('data-interacting', '');
    this.capturePointer(event.pointerId);
    this.focusElement(interaction.focusTarget, false);
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    const interaction = this.pointerInteraction;
    if (!interaction || event.pointerId !== interaction.pointerId) return;
    const distance = Math.hypot(
      event.clientX - interaction.startClientX,
      event.clientY - interaction.startClientY,
    );
    if (!interaction.started) {
      const threshold = interaction.source === 'touch' ? 8 : 4;
      if (distance < threshold) return;
      if (interaction.kind === 'slot') return;
      if (interaction.kind === 'event' && interaction.event?.allDay) return;
      interaction.started = true;
    }
    if (interaction.started) event.preventDefault();
    if (interaction.kind === 'resize-start' || interaction.kind === 'resize-end') {
      if (!interaction.event || !interaction.edge) return;
      const preview = this.createResizePreview(
        interaction,
        interaction.event,
        interaction.edge,
        event.clientY,
      );
      this.preview = preview;
      this.requestUpdate();
    } else if (interaction.kind === 'event' && interaction.event) {
      const preview = this.createMovePreview(
        interaction,
        interaction.event,
        event.clientX,
        event.clientY,
      );
      this.preview = preview;
      this.requestUpdate();
    } else if (interaction.kind === 'body' && interaction.originBody) {
      const body = this.bodyAtPoint(event.clientX, event.clientY) ?? interaction.originBody;
      const day = body.dataset.date ?? interaction.originDay;
      const laneIndex = Number(body.dataset.laneIndex ?? interaction.originLaneIndex);
      const resourceId = body.dataset.resourceId || undefined;
      const current = this.pointerMinute(event.clientY, body, 'round');
      const anchor = interaction.anchorMinutes ?? current;
      let start = Math.min(anchor, current);
      let end = Math.max(anchor, current);
      if (end <= start) end = Math.min(1440, start + this.resolvedSnapMinutes);
      if (end <= start) {
        end = 1440;
        start = Math.max(0, 1440 - this.resolvedSnapMinutes);
      }
      this.preview = this.createCreatePreview(
        day,
        laneIndex,
        resourceId,
        start,
        end,
        interaction.source,
      );
      this.requestUpdate();
    }
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    const interaction = this.pointerInteraction;
    if (!interaction || event.pointerId !== interaction.pointerId) return;
    this.pointerInteraction = null;
    this.releasePointer(event.pointerId);
    this.removeAttribute('data-interacting');
    const preview = this.preview;
    if (interaction.started) {
      if (preview) {
        this.suppressClick();
        this.emitChangePreview(preview, interaction.focusTarget);
      } else {
        this.preview = null;
        this.requestUpdate();
      }
      return;
    }
    this.preview = null;
    this.requestUpdate();
    if (interaction.kind === 'event' && interaction.event) {
      this.suppressClick();
      this.emitSelection(
        { target: 'event', event: interaction.event },
        interaction.source,
        interaction.focusTarget,
      );
      return;
    }
    if (interaction.kind === 'slot' && interaction.slot) {
      this.suppressClick();
      this.emitSelection(
        { target: 'slot', slot: interaction.slot },
        interaction.source,
        interaction.focusTarget,
      );
      return;
    }
    if (interaction.kind === 'body' && interaction.originBody) {
      const body = interaction.originBody;
      const day = body.dataset.date ?? interaction.originDay;
      const laneIndex = Number(body.dataset.laneIndex ?? interaction.originLaneIndex);
      const resourceId = body.dataset.resourceId || undefined;
      const duration = Math.min(1440, Math.max(this.resolvedSnapMinutes, this.resolvedSlotMinutes));
      let start = interaction.anchorMinutes ?? this.pointerMinute(event.clientY, body, 'floor');
      let end = Math.min(1440, start + duration);
      if (end - start < duration) {
        start = Math.max(0, 1440 - duration);
        end = 1440;
      }
      const rangeTarget = this.makeRangeTarget(day, start, end, resourceId);
      if (rangeTarget) {
        this.suppressClick();
        this.emitSelection(rangeTarget, interaction.source, interaction.focusTarget, {
          day,
          laneIndex,
          startMinutes: start,
          endMinutes: end,
        });
      }
    }
  };

  private readonly handlePointerCancel = (event: PointerEvent): void => {
    const interaction = this.pointerInteraction;
    if (!interaction || event.pointerId !== interaction.pointerId) return;
    this.cancelPointerInteraction();
  };

  private readonly handleLostPointerCapture = (event: PointerEvent): void => {
    const interaction = this.pointerInteraction;
    if (!interaction || event.pointerId !== interaction.pointerId) return;
    this.cancelPointerInteraction();
  };

  private cancelPointerInteraction(): void {
    const interaction = this.pointerInteraction;
    this.pointerInteraction = null;
    if (interaction) this.releasePointer(interaction.pointerId);
    this.preview = null;
    this.removeAttribute('data-interacting');
    this.suppressClick();
    this.announce(msg('Interaction canceled', { id: 'scheduler.interactionCanceled' }));
    this.requestUpdate();
    if (interaction) this.focusElement(interaction.focusTarget);
  }

  private readonly handleClick = (event: MouseEvent): void => {
    if (this.suppressNextClick) {
      this.suppressNextClick = false;
      if (this.suppressTimer !== undefined && typeof window !== 'undefined') {
        window.clearTimeout(this.suppressTimer);
        this.suppressTimer = undefined;
      }
      return;
    }
    if (!this.interactive || event.defaultPrevented) return;
    const path = this.pathElements(event);
    if (
      path.some((element) =>
        element.matches('button, a[href], input, select, textarea, [contenteditable="true"]'),
      )
    ) {
      return;
    }
    const target = this.resolveTargetFromPath(path);
    if (!target) return;
    if (target.kind === 'event' && target.eventHost) {
      const controlled = this.eventById(target.eventHost.dataset.eventId);
      if (controlled) {
        this.emitSelection({ target: 'event', event: controlled }, 'pointer', target.eventHost);
      }
    } else if (target.kind === 'slot' && target.slotHost) {
      const controlled = this.slotById(target.slotHost.dataset.slotId);
      if (controlled) {
        this.emitSelection({ target: 'slot', slot: controlled }, 'pointer', target.slotHost);
      }
    } else if (target.kind === 'body' && target.body) {
      const body = target.body;
      const range = this.pointerRangeTarget(body, event.clientY);
      if (range) {
        this.emitSelection(range.target, 'pointer', body, range.overlay);
      }
    }
  };

  private readonly handleDoubleClick = (event: MouseEvent): void => {
    if (!this.interactive || event.defaultPrevented) return;
    const target = this.resolveTargetFromPath(this.pathElements(event));
    if (!target) return;
    if (target.kind === 'event' && target.eventHost) {
      const controlled = this.eventById(target.eventHost.dataset.eventId);
      if (controlled)
        this.emitOpen({ target: 'event', event: controlled }, 'pointer', target.eventHost);
    } else if (target.kind === 'slot' && target.slotHost) {
      const controlled = this.slotById(target.slotHost.dataset.slotId);
      if (controlled)
        this.emitOpen({ target: 'slot', slot: controlled }, 'pointer', target.slotHost);
    } else if (target.kind === 'body' && target.body) {
      const range = this.pointerRangeTarget(target.body, event.clientY);
      if (range) this.emitOpen(range.target, 'pointer', target.body);
    }
  };

  private readonly handleFocusIn = (event: FocusEvent): void => {
    const item = this.pathElements(event).find((element) => Boolean(element.dataset.focusKey));
    if (!item?.dataset.focusKey) return;
    this.focusKey = item.dataset.focusKey;
    this.syncRovingTabStops();
  };

  private moveFocus(current: HTMLElement, event: KeyboardEvent): boolean {
    const allItems = this.focusableItems();
    if (allItems.length === 0) return false;
    const contentItems = allItems.filter((node) => node.dataset.focusKind !== 'body');
    const items =
      (event.key === 'Home' || event.key === 'End') && contentItems.length > 0
        ? contentItems
        : allItems;
    let index = items.indexOf(current);
    if (index < 0) index = 0;
    const rtl = this.isRtl();
    switch (event.key) {
      case 'Home':
        index = 0;
        break;
      case 'End':
        index = items.length - 1;
        break;
      case 'ArrowUp':
        index = Math.max(0, index - 1);
        break;
      case 'ArrowDown':
        index = Math.min(items.length - 1, index + 1);
        break;
      case 'ArrowLeft':
        index = Math.max(0, index + (rtl ? 1 : -1));
        break;
      case 'ArrowRight':
        index = Math.min(items.length - 1, index + (rtl ? -1 : 1));
        break;
      default:
        return false;
    }
    event.preventDefault();
    const next = items[index];
    if (next) this.focusElement(next);
    return true;
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (!this.interactive || event.defaultPrevented || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape' && (this.pointerInteraction || this.preview)) {
      event.preventDefault();
      this.cancelPointerInteraction();
      return;
    }
    const path = this.pathElements(event);
    const item = path.find((element) => Boolean(element.dataset.focusKey));
    if (!item) return;
    const target = this.resolveTargetFromPath(path);
    if (!target) return;
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      if (event.key === 'PageUp') this.previous();
      else this.next();
      return;
    }
    if (
      event.altKey &&
      (event.key === 'ArrowUp' ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight')
    ) {
      if (target.kind === 'event' && target.eventHost) {
        const controlled = this.eventById(target.eventHost.dataset.eventId);
        if (controlled) this.handleEventAltArrow(event, controlled, item, path);
      }
      return;
    }
    if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      if (target.kind === 'event' && target.eventHost) {
        const controlled = this.eventById(target.eventHost.dataset.eventId);
        if (controlled) {
          this.emitSelection({ target: 'event', event: controlled }, 'keyboard', item);
        }
      } else if (target.kind === 'slot' && target.slotHost) {
        const controlled = this.slotById(target.slotHost.dataset.slotId);
        if (controlled) {
          this.emitSelection({ target: 'slot', slot: controlled }, 'keyboard', item);
        }
      } else if (target.kind === 'body' && target.body) {
        const range = this.keyboardRangeTarget(target.body);
        if (range) {
          this.emitSelection(range.target, 'keyboard', item, range.overlay);
        }
      }
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (target.kind === 'event' && target.eventHost) {
        const controlled = this.eventById(target.eventHost.dataset.eventId);
        if (controlled) this.emitOpen({ target: 'event', event: controlled }, 'keyboard', item);
      } else if (target.kind === 'slot' && target.slotHost) {
        const controlled = this.slotById(target.slotHost.dataset.slotId);
        if (controlled) this.emitOpen({ target: 'slot', slot: controlled }, 'keyboard', item);
      } else if (target.kind === 'body' && target.body) {
        const range = this.keyboardRangeTarget(target.body);
        if (range) this.emitOpen(range.target, 'keyboard', item);
      }
      return;
    }
    if (event.altKey) return;
    if (
      event.key === 'ArrowUp' ||
      event.key === 'ArrowDown' ||
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowRight' ||
      event.key === 'Home' ||
      event.key === 'End'
    ) {
      this.moveFocus(item, event);
    }
  };

  private handleEventAltArrow(
    event: KeyboardEvent,
    controlled: SchedulerEvent,
    item: HTMLElement,
    path: readonly HTMLElement[],
  ): void {
    const key = event.key;
    const rtl = this.isRtl();
    const snap = this.resolvedSnapMinutes;
    const day = item.dataset.date ?? this.effectiveDate;
    const laneIndex = Number(item.dataset.laneIndex ?? 0);
    const handleElement = path.find(
      (element) =>
        element.dataset.schedulerHandle === 'start' || element.dataset.schedulerHandle === 'end',
    );
    const handleEdge = handleElement?.dataset.schedulerHandle as 'start' | 'end' | undefined;
    const horizontal = (key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0) * (rtl ? -1 : 1);
    if (event.shiftKey) {
      if (controlled.allDay) {
        if (key !== 'ArrowLeft' && key !== 'ArrowRight') return;
        const direction = horizontal || (key === 'ArrowRight' ? 1 : -1);
        let start = controlled.start;
        let end = controlled.end;
        let edge: 'start' | 'end' = 'end';
        if (handleEdge === 'start' || (!handleEdge && key === 'ArrowLeft')) {
          edge = 'start';
          const nextStart = addSchedulerDays(start, direction);
          if (nextStart >= end) return;
          start = nextStart;
        } else {
          const nextEnd = addSchedulerDays(end, direction);
          if (nextEnd <= start) return;
          end = nextEnd;
        }
        event.preventDefault();
        this.emitChangePreview(
          {
            kind: 'resize',
            source: 'keyboard',
            event: controlled,
            edge,
            day: start,
            laneIndex,
            startMinutes: 0,
            endMinutes: 0,
            proposal: { start, end, allDay: true, resourceId: controlled.resourceId },
          },
          item,
        );
        return;
      }
      let edge: 'start' | 'end';
      let deltaMinutes: number;
      if (handleEdge) {
        edge = handleEdge;
        const earlier = key === 'ArrowUp' || key === 'ArrowLeft';
        deltaMinutes = (earlier ? -1 : 1) * snap;
      } else if (key === 'ArrowUp' || key === 'ArrowLeft') {
        edge = 'start';
        deltaMinutes = -snap;
      } else {
        edge = 'end';
        deltaMinutes = snap;
      }
      const preview = this.createKeyboardResizePreview(controlled, edge, deltaMinutes, {
        day,
        laneIndex,
      });
      event.preventDefault();
      if (preview) this.emitChangePreview(preview, item);
      return;
    }
    if (controlled.allDay) {
      if (key !== 'ArrowLeft' && key !== 'ArrowRight') return;
      const direction = horizontal || (key === 'ArrowRight' ? 1 : -1);
      const start = addSchedulerDays(controlled.start, direction);
      const end = addSchedulerDays(controlled.end, direction);
      event.preventDefault();
      this.emitChangePreview(
        {
          kind: 'move',
          source: 'keyboard',
          event: controlled,
          day: start,
          laneIndex,
          startMinutes: 0,
          endMinutes: 0,
          proposal: { start, end, allDay: true, resourceId: controlled.resourceId },
        },
        item,
      );
      return;
    }
    if (key === 'ArrowUp' || key === 'ArrowDown') {
      const delta = (key === 'ArrowDown' ? 1 : -1) * snap;
      const preview = this.createKeyboardMovePreview(controlled, delta, {
        day,
        laneIndex,
      });
      event.preventDefault();
      if (preview) this.emitChangePreview(preview, item);
      return;
    }
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const dayColumn = item.closest('.day-column');
      const lanes = dayColumn
        ? [...dayColumn.querySelectorAll<HTMLElement>('.day-body[data-lane-index]')]
        : [];
      if (lanes.length > 1) {
        const uniqueLanes = [
          ...new Map(lanes.map((lane) => [lane.dataset.laneIndex, lane])).values(),
        ];
        const currentIndex = uniqueLanes.findIndex(
          (lane) => Number(lane.dataset.laneIndex) === laneIndex,
        );
        const targetLane = uniqueLanes[currentIndex + horizontal];
        if (!targetLane) {
          event.preventDefault();
          return;
        }
        const targetLaneIndex = Number(targetLane.dataset.laneIndex ?? laneIndex);
        const targetResourceId = targetLane.dataset.resourceId || undefined;
        const preview = this.createKeyboardMovePreview(controlled, 0, {
          day,
          laneIndex: targetLaneIndex,
          resourceId: targetResourceId,
          changeResource: true,
        });
        event.preventDefault();
        if (preview) this.emitChangePreview(preview, item);
        return;
      }
      const preview = this.createKeyboardMovePreview(controlled, 0, {
        day,
        laneIndex,
        deltaDays: horizontal,
      });
      event.preventDefault();
      if (preview) this.emitChangePreview(preview, item);
    }
  }

  private renderHeader() {
    const views = this.enabledViews;
    const activeView = this.resolvedView;
    return html`
      <div part="header" class="header">
        <div
          part="navigation"
          class="navigation"
          role="group"
          aria-label=${msg('Calendar navigation', { id: 'scheduler.navigation' })}
        >
          <button
            part="previous"
            class="nav-button"
            type="button"
            aria-label=${msg('Previous', { id: 'scheduler.previous' })}
            @click=${() => this.previous()}
          >
            <span class="chevron previous" aria-hidden="true"></span>
          </button>
          <button part="today" class="today-button" type="button" @click=${() => this.today()}>
            ${msg('Today', { id: 'scheduler.today' })}
          </button>
          <button
            part="next"
            class="nav-button"
            type="button"
            aria-label=${msg('Next', { id: 'scheduler.next' })}
            @click=${() => this.next()}
          >
            <span class="chevron next" aria-hidden="true"></span>
          </button>
        </div>

        <div part="title" class="title">
          <slot name="header">${this.rangeTitle}</slot>
        </div>

        <div
          part="view-switcher"
          class="view-switcher"
          role="group"
          aria-label=${msg('View', { id: 'scheduler.view' })}
          @keydown=${this.handleViewKeyDown}
        >
          ${views.map((view) => {
            const active = view === activeView;
            return html`
              <button
                part="view-button"
                class="view-button"
                type="button"
                data-scheduler-view=${view}
                aria-pressed=${active ? 'true' : 'false'}
                tabindex=${active ? '0' : '-1'}
                @click=${() => this.handleViewSelect(view)}
              >
                ${this.viewLabel(view)}
              </button>
            `;
          })}
        </div>

        <div part="toolbar" class="toolbar">
          <slot name="toolbar"></slot>
        </div>
      </div>
    `;
  }

  private renderNowMarker(): unknown {
    const minutes = instantToZonedMinutes(this.now, this.resolvedTimeZone);
    if (minutes === null || minutes < 0 || minutes >= 1440) return nothing;
    const top = (minutes / 1440) * 100;
    return html`<div
      part="now"
      class="now"
      aria-hidden="true"
      style=${`inset-block-start: ${top}%`}
    ></div>`;
  }

  private renderEventPiece(
    event: SchedulerEvent,
    options: {
      day: string;
      className: string;
      style?: string;
      laneIndex?: number;
      timed?: boolean;
      startMinutes?: number;
      continuesBefore?: boolean;
      continuesAfter?: boolean;
    },
  ) {
    const tone = this.eventTone(event);
    const status = this.eventStatus(event);
    const selected = this.isEventSelected(event);
    const previewing = this.preview?.event?.id === event.id;
    const laneIndex = options.laneIndex ?? 0;
    const focusKey = this.eventFocusKey(event, options.day, laneIndex);
    const timed = Boolean(options.timed);
    return html`
      <lm-scheduler-event
        part="event"
        class=${`${options.className} tone-${tone}`}
        role="listitem"
        data-event-id=${event.id}
        data-date=${options.day}
        data-lane-index=${laneIndex}
        data-timed=${timed ? 'true' : 'false'}
        data-start-minute=${Math.round(options.startMinutes ?? 0)}
        data-focus-key=${focusKey}
        data-focus-kind="event"
        data-tone=${tone}
        data-status=${status}
        data-selected=${selected ? 'true' : 'false'}
        ?data-previewing=${previewing}
        tabindex=${this.interactive && this.focusKey === focusKey ? '0' : '-1'}
        aria-label=${this.eventLabel(event, options.day)}
        ?continues-before=${Boolean(options.continuesBefore)}
        ?continues-after=${Boolean(options.continuesAfter)}
        ?cues=${this.cues}
        ?selected=${selected}
        ?interactive=${this.interactive && timed}
        .event=${event}
        .locale=${this.resolvedLocale}
        .timeZone=${this.resolvedTimeZone}
        style=${options.style ?? ''}
      ></lm-scheduler-event>
    `;
  }

  private renderSlotPiece(
    slot: SchedulerSlot,
    day: string,
    style: string,
    laneIndex = 0,
    startMinutes = 0,
  ) {
    const status = schedulerSlotStatus(slot);
    const tone = schedulerSlotTone(slot);
    const selected = this.isSlotSelected(slot);
    const focusKey = this.slotFocusKey(slot, day, laneIndex);
    return html`
      <lm-scheduler-slot
        part="slot"
        class="slot-block"
        role="listitem"
        data-slot-id=${slot.id}
        data-date=${day}
        data-lane-index=${laneIndex}
        data-start-minute=${Math.round(startMinutes)}
        data-focus-key=${focusKey}
        data-focus-kind="slot"
        data-tone=${tone}
        data-status=${status}
        data-selected=${selected ? 'true' : 'false'}
        tabindex=${this.interactive && this.focusKey === focusKey ? '0' : '-1'}
        aria-label=${this.slotLabel(slot, day)}
        ?cues=${this.cues}
        ?selected=${selected}
        .slot=${slot}
        .locale=${this.resolvedLocale}
        .timeZone=${this.resolvedTimeZone}
        style=${style}
      ></lm-scheduler-slot>
    `;
  }

  private renderTimedEvent(box: SchedulerOverlapBox<LayoutEvent>, date: string, laneIndex = 0) {
    const event = box.item.event;
    const top = (box.startMinutes / 1440) * 100;
    const height = Math.max(0, ((box.endMinutes - box.startMinutes) / 1440) * 100);
    const start = box.offset * 100;
    const width = box.width * 100;
    const stackOffset =
      box.stackIndex > 0
        ? `${box.stackIndex} * var(--lm-scheduler-event-stack-offset, 0.5rem)`
        : '0px';
    return this.renderEventPiece(event, {
      day: date,
      className: 'event event-block',
      laneIndex,
      timed: true,
      startMinutes: box.startMinutes,
      continuesBefore: box.item.continuesBefore,
      continuesAfter: box.item.continuesAfter,
      style: `inset-block-start: ${top}%; block-size: ${height}%; inset-inline-start: calc(${start}% + ${stackOffset}); inline-size: calc(${width}% - ${stackOffset}); z-index: ${1 + box.stackIndex}`,
    });
  }

  private renderAxisSlot(slot: SchedulerTimeSlot, slotMinutes: number) {
    const showLabel = slotMinutes >= 60 || slot.startMinutes % 60 === 0;
    return html`
      <div class="axis-slot" data-minute=${slot.startMinutes}>
        ${showLabel ? this.formatWallClock(slot.startMinutes) : ''}
      </div>
    `;
  }

  private renderTimeView() {
    const range = this.visibleRange;
    const days = enumerateSchedulerDates(range);
    const locale = this.resolvedLocale;
    const timeZone = this.resolvedTimeZone;
    const today = todayInTimeZone(timeZone);
    const slotMinutes = this.resolvedSlotMinutes;
    const slots = generateSchedulerTimeSlots({ slotMinutes });

    const allDayEntries: AllDayEventEntry[] = [];
    const timedEntries: TimedEventEntry[] = [];
    const slotEntries: SlotEntry[] = [];

    for (const event of this.eventList) {
      const segments = eventDaySegments(event, { timeZone, range });
      if (segments.length === 0) continue;
      if (event.allDay) {
        const allDaySegments = segments.filter((segment) => segment.allDay);
        if (allDaySegments.length === 0) continue;
        const first = allDaySegments[0];
        const last = allDaySegments[allDaySegments.length - 1];
        if (!first || !last) continue;
        allDayEntries.push({
          event,
          segments: allDaySegments,
          range: { start: first.date, end: last.date },
          resourceId: event.resourceId,
        });
      } else {
        for (const segment of segments) {
          if (segment.allDay) continue;
          timedEntries.push({ event, segment, resourceId: event.resourceId });
        }
      }
    }
    for (const slot of this.slotList) {
      if (!slot) continue;
      const segments = slotDaySegments(slot, { timeZone, range });
      for (const segment of segments) {
        slotEntries.push({ slot, segment, resourceId: slot.resourceId });
      }
    }

    const laneItems = [...allDayEntries, ...timedEntries, ...slotEntries];
    const grouped = assignSchedulerLanes(laneItems, this.resourceList);
    const lanes = grouped.map((group) => group.lane);
    for (const group of grouped) {
      for (const item of group.items) item.laneIndex = group.lane.index;
    }
    const hasResourceLanes = lanes.some((lane) => lane.resourceId !== null || lane.unassigned);
    const laneCount = Math.max(1, lanes.length);

    const allDayBoxes = layoutSchedulerAllDayRows(
      allDayEntries.map((entry) => ({ item: entry, range: entry.range })),
    );
    let allDayRowCount = 0;
    const allDayByDate = new Map<
      string,
      Array<{ entry: AllDayEventEntry; segment: SchedulerDaySegment; row: number }>
    >();
    for (const box of allDayBoxes) {
      allDayRowCount = Math.max(allDayRowCount, box.row + 1);
      for (const segment of box.item.segments) {
        const list = allDayByDate.get(segment.date) ?? [];
        list.push({ entry: box.item, segment, row: box.row });
        allDayByDate.set(segment.date, list);
      }
    }

    const timedByDayLane = new Map<string, TimedEventEntry[]>();
    for (const entry of timedEntries) {
      const key = `${entry.segment.date}|${entry.laneIndex ?? 0}`;
      const list = timedByDayLane.get(key) ?? [];
      list.push(entry);
      timedByDayLane.set(key, list);
    }
    const slotByDayLane = new Map<string, SlotEntry[]>();
    for (const entry of slotEntries) {
      const key = `${entry.segment.date}|${entry.laneIndex ?? 0}`;
      const list = slotByDayLane.get(key) ?? [];
      list.push(entry);
      slotByDayLane.set(key, list);
    }
    const layoutBoxesByDayLane = new Map<string, SchedulerOverlapBox<LayoutEvent>[]>();
    for (const [key, entries] of timedByDayLane) {
      const items: LayoutEvent[] = entries.map(({ event, segment }) => ({
        id: event.id,
        startMinutes: segment.startMinutes,
        endMinutes: segment.endMinutes,
        event,
        continuesBefore: segment.continuesBefore,
        continuesAfter: segment.continuesAfter,
      }));
      layoutBoxesByDayLane.set(
        key,
        layoutSchedulerOverlaps(items, { strategy: this.resolvedOverlapStrategy }),
      );
    }

    const unassignedResource: SchedulerResource = {
      id: '__unassigned__',
      title: msg('Unassigned', { id: 'scheduler.unassigned' }),
      tone: 'neutral',
    };
    const renderLaneBody = (
      day: string,
      laneIndex: number,
      resource: SchedulerResource | null,
      isLane: boolean,
      resourceId?: string,
    ) => {
      const key = `${day}|${laneIndex}`;
      const boxes = layoutBoxesByDayLane.get(key) ?? [];
      const daySlots = slotByDayLane.get(key) ?? [];
      const dateLabel = formatCalendarDate(day, locale, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      const resourceTitle =
        resource?.title?.trim() || msg('Resource', { id: 'scheduler.resource' });
      const bodyLabel = isLane ? `${dateLabel} · ${resourceTitle}` : dateLabel;
      const bodyFocusKey = this.bodyFocusKey(day, laneIndex);
      const selectedOverlay =
        this.selectedRangeOverlay &&
        this.selectedRangeOverlay.day === day &&
        this.selectedRangeOverlay.laneIndex === laneIndex
          ? this.renderSelectionOverlay(this.selectedRangeOverlay, false)
          : nothing;
      const activeOverlay =
        this.preview &&
        this.preview.day === day &&
        this.preview.laneIndex === laneIndex &&
        this.preview.endMinutes > this.preview.startMinutes
          ? this.renderSelectionOverlay(this.preview, true)
          : nothing;
      return html`
        <div
          part=${isLane ? 'lane-body' : 'day-body'}
          class="day-body${isLane ? ' lane-body' : ''}"
          role="list"
          aria-label=${bodyLabel}
          data-date=${day}
          data-lane-index=${laneIndex}
          data-resource-id=${resourceId ?? ''}
          data-focus-key=${bodyFocusKey}
          data-focus-kind="body"
          tabindex=${this.interactive ? (this.focusKey === bodyFocusKey ? '0' : '-1') : nothing}
        >
          ${selectedOverlay} ${activeOverlay}
          ${daySlots.map(({ slot, segment }) => {
            const top = (segment.startMinutes / 1440) * 100;
            const height = Math.max(0, ((segment.endMinutes - segment.startMinutes) / 1440) * 100);
            return this.renderSlotPiece(
              slot,
              day,
              `inset-block-start: ${top}%; block-size: ${height}%; inset-inline: 0; z-index: 0`,
              laneIndex,
              segment.startMinutes,
            );
          })}
          ${boxes.map((box) => this.renderTimedEvent(box, day, laneIndex))}
          ${day === today && this.showCurrentTime && this.isConnected
            ? this.renderNowMarker()
            : nothing}
        </div>
      `;
    };

    const viewportStyle = hasResourceLanes
      ? `--lm-scheduler-day-min-width: ${8 + (laneCount - 1) * 4}rem;`
      : '';
    const allDayRows = Math.max(1, allDayRowCount);

    return html`
      <div part="viewport" class="viewport" style=${viewportStyle}>
        <div class="scroll" data-scroll>
          <div class="grid-row day-headers" style=${`--lm-scheduler-day-count: ${days.length}`}>
            <div class="axis-spacer" aria-hidden="true"></div>
            ${days.map((day) => {
              const fullLabel = formatCalendarDate(day, locale, {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              });
              const weekday = formatCalendarDate(day, locale, { weekday: 'short' });
              const dayNumber = formatCalendarDate(day, locale, { day: 'numeric' });
              const month = formatCalendarDate(day, locale, { month: 'short' });
              return html`
                <div
                  part="day-header"
                  class="day-header"
                  role="group"
                  data-date=${day}
                  aria-current=${day === today ? 'date' : nothing}
                  aria-label=${fullLabel}
                >
                  <span class="weekday" aria-hidden="true">${weekday}</span>
                  <span class="day-number" aria-hidden="true">${dayNumber} ${month}</span>
                </div>
              `;
            })}
          </div>

          <div
            part="all-day"
            class="grid-row all-day"
            style=${`--lm-scheduler-day-count: ${days.length}`}
          >
            <div class="all-day-label">${msg('All day', { id: 'scheduler.allDay' })}</div>
            ${days.map((day) => {
              const entries = allDayByDate.get(day) ?? [];
              return html`
                <div
                  class="all-day-cell"
                  role="list"
                  data-date=${day}
                  aria-label=${formatCalendarDate(day, locale, {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                >
                  <div class="all-day-rows" style=${`--lm-scheduler-all-day-rows: ${allDayRows}`}>
                    ${entries.map(({ entry, segment, row }) =>
                      this.renderEventPiece(entry.event, {
                        day,
                        className: 'event event-chip all-day-chip',
                        style: `grid-row: ${row + 1};`,
                        laneIndex: entry.laneIndex ?? 0,
                        continuesBefore: segment.continuesBefore,
                        continuesAfter: segment.continuesAfter,
                      }),
                    )}
                  </div>
                </div>
              `;
            })}
          </div>

          <div
            class="time-layout"
            style=${`--lm-scheduler-day-count: ${days.length}; --lm-scheduler-slot-count: ${slots.length};${hasResourceLanes ? ' --lm-scheduler-axis-header-offset: var(--lm-scheduler-lane-header-height, 2.25rem);' : ''}`}
          >
            <div part="time-axis" class="time-axis" aria-hidden="true">
              ${slots.map((slot) => this.renderAxisSlot(slot, slotMinutes))}
            </div>
            <div part="time-grid" class="time-grid">
              ${days.map((day) => {
                return html`
                  <div part="day" class="day-column" data-date=${day}>
                    ${
                      hasResourceLanes
                        ? html`
                            <div
                              class="day-lanes"
                              style=${`--lm-scheduler-lane-count: ${laneCount}`}
                            >
                              ${lanes.map((lane) => {
                                const resource = lane.unassigned
                                  ? unassignedResource
                                  : lane.resource;
                                return html`
                                  <lm-scheduler-resource
                                    part="resource"
                                    class="lane"
                                    data-resource-id=${lane.resourceId ?? ''}
                                    ?data-unassigned=${lane.unassigned}
                                    ?cues=${this.cues}
                                    .resource=${resource}
                                  >
                                    ${renderLaneBody(
                                      day,
                                      lane.index,
                                      resource,
                                      true,
                                      lane.unassigned ? undefined : (lane.resourceId ?? undefined),
                                    )}
                                  </lm-scheduler-resource>
                                `;
                              })}
                            </div>
                          `
                        : renderLaneBody(day, 0, null, false, undefined)
                    }
                  </div>
                `;
              })}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private renderMonthView() {
    const current = this.effectiveDate;
    const range = this.visibleRange;
    const locale = this.resolvedLocale;
    const timeZone = this.resolvedTimeZone;
    const today = todayInTimeZone(timeZone);
    const grid = schedulerMonthGrid(current, this.resolvedFirstDayOfWeek);
    const weekdays = grid
      .slice(0, 7)
      .map((day) => formatCalendarDate(day, locale, { weekday: 'short' }));
    const timedByDate = new Map<
      string,
      Array<{ event: SchedulerEvent; segment: SchedulerDaySegment }>
    >();
    const allDayEntries: AllDayEventEntry[] = [];
    for (const event of this.eventList) {
      const segments = eventDaySegments(event, { timeZone, range });
      if (segments.length === 0) continue;
      if (event.allDay) {
        const allDaySegments = segments.filter((segment) => segment.allDay);
        if (allDaySegments.length === 0) continue;
        const first = allDaySegments[0];
        const last = allDaySegments[allDaySegments.length - 1];
        if (!first || !last) continue;
        allDayEntries.push({
          event,
          segments: allDaySegments,
          range: { start: first.date, end: last.date },
          resourceId: event.resourceId,
        });
        continue;
      }
      for (const segment of segments) {
        if (segment.allDay) continue;
        const list = timedByDate.get(segment.date) ?? [];
        list.push({ event, segment });
        timedByDate.set(segment.date, list);
      }
    }

    const allDayWeekInfo = new Map<
      number,
      {
        rowCount: number;
        byDate: Map<
          string,
          Array<{ entry: AllDayEventEntry; segment: SchedulerDaySegment; row: number }>
        >;
      }
    >();
    for (let week = 0; week * 7 < grid.length; week += 1) {
      const weekDays = grid.slice(week * 7, week * 7 + 7);
      if (weekDays.length === 0) continue;
      const weekStart = weekDays[0];
      const weekEnd = weekDays[weekDays.length - 1];
      if (!weekStart || !weekEnd) continue;
      const weekItems: Array<{ entry: AllDayEventEntry; range: SchedulerDateRange }> = [];
      for (const entry of allDayEntries) {
        const start = entry.range.start;
        const end = entry.range.end;
        const clipStart = start > weekStart ? start : weekStart;
        const clipEnd = end < weekEnd ? end : weekEnd;
        if (clipStart <= clipEnd) {
          weekItems.push({ entry, range: { start: clipStart, end: clipEnd } });
        }
      }
      if (weekItems.length === 0) continue;
      const boxes = layoutSchedulerAllDayRows(
        weekItems.map((item) => ({ item, range: item.range })),
      );
      let rowCount = 0;
      const byDate = new Map<
        string,
        Array<{ entry: AllDayEventEntry; segment: SchedulerDaySegment; row: number }>
      >();
      for (const box of boxes) {
        rowCount = Math.max(rowCount, box.row + 1);
        for (const segment of box.item.entry.segments) {
          if (segment.date < box.range.start || segment.date > box.range.end) continue;
          const list = byDate.get(segment.date) ?? [];
          list.push({ entry: box.item.entry, segment, row: box.row });
          byDate.set(segment.date, list);
        }
      }
      allDayWeekInfo.set(week, { rowCount, byDate });
    }

    const currentMonth = current.slice(0, 7);

    return html`
      <div part="viewport" class="viewport">
        <div class="month-wrap">
          <div class="month-weekdays" aria-hidden="true">
            ${weekdays.map((label) => html`<span class="month-weekday">${label}</span>`)}
          </div>
          <div part="month" class="month" role="list" aria-label=${this.rangeTitle}>
            ${grid.map((day, index) => {
              const week = Math.floor(index / 7);
              const outside =
                day < range.start || day > range.end || day.slice(0, 7) !== currentMonth;
              const dayNumber = formatCalendarDate(day, locale, { day: 'numeric' });
              const label = formatCalendarDate(day, locale, {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              });
              const weekInfo = allDayWeekInfo.get(week);
              const allDayRows = weekInfo?.byDate.get(day) ?? [];
              const timedEvents = timedByDate.get(day) ?? [];
              return html`
                <div
                  part="month-day"
                  class="month-day ${outside ? 'outside' : ''}"
                  role="listitem"
                  data-date=${day}
                  aria-label=${label}
                  aria-current=${day === today ? 'date' : nothing}
                >
                  <div class="month-day-number" aria-hidden="true">${dayNumber}</div>
                  ${
                    weekInfo
                      ? html`
                          <div
                            part="month-all-day-rows"
                            class="month-all-day-rows"
                            role="list"
                            style=${`--lm-scheduler-all-day-rows: ${weekInfo.rowCount}`}
                          >
                            ${allDayRows.map(({ entry, segment, row }) =>
                              this.renderEventPiece(entry.event, {
                                day,
                                className: 'event event-chip month-chip all-day-chip',
                                style: `grid-row: ${row + 1};`,
                                continuesBefore: segment.continuesBefore,
                                continuesAfter: segment.continuesAfter,
                              }),
                            )}
                          </div>
                        `
                      : nothing
                  }
                  <div class="month-events" role="list">
                    ${timedEvents.map(({ event, segment }) =>
                      this.renderEventPiece(event, {
                        day,
                        className: 'event event-chip month-chip',
                        startMinutes: segment.startMinutes,
                      }),
                    )}
                  </div>
                </div>
              `;
            })}
          </div>
        </div>
      </div>
    `;
  }

  private agendaEntries(): AgendaEntry[] {
    const range = this.visibleRange;
    const timeZone = this.resolvedTimeZone;
    const entries: AgendaEntry[] = [];
    for (const event of this.eventList) {
      const segments = eventDaySegments(event, { timeZone, range });
      const first = segments[0];
      if (!first) continue;
      const sortKey = dateSortKey(first.date) + first.startMinutes * 60_000;
      entries.push({
        event,
        date: first.date,
        timeLabel: this.eventTimeLabel(event),
        sortKey,
        allDay: Boolean(event.allDay),
      });
    }
    entries.sort(
      (a, b) =>
        a.sortKey - b.sortKey ||
        Number(b.allDay) - Number(a.allDay) ||
        a.event.id.localeCompare(b.event.id),
    );
    return entries;
  }

  private renderAgendaView() {
    const entries = this.agendaEntries();
    if (entries.length === 0) {
      return html`
        <div part="viewport" class="viewport agenda-viewport">
          <div part="agenda-empty" class="agenda-empty">
            <slot name="empty">${msg('No events', { id: 'scheduler.empty' })}</slot>
          </div>
        </div>
      `;
    }
    const locale = this.resolvedLocale;
    return html`
      <div part="viewport" class="viewport agenda-viewport">
        <div class="agenda-wrap">
          <table part="agenda" class="agenda">
            <caption class="sr-only">
              ${this.rangeTitle}
            </caption>
            <thead>
              <tr>
                <th scope="col">${msg('Date', { id: 'scheduler.date' })}</th>
                <th scope="col">${msg('Time', { id: 'scheduler.time' })}</th>
                <th scope="col">${msg('Event', { id: 'scheduler.event' })}</th>
                <th scope="col">${msg('Resource', { id: 'scheduler.resource' })}</th>
                <th scope="col">${msg('Status', { id: 'scheduler.status' })}</th>
              </tr>
            </thead>
            <tbody>
              ${entries.map((entry) => {
                const dateLabel = formatCalendarDate(entry.date, locale, {
                  weekday: 'short',
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                });
                const focusKey = this.rowFocusKey(entry.event);
                const selected = this.isEventSelected(entry.event);
                return html`
                  <tr
                    part="agenda-row"
                    class="agenda-row"
                    data-event-id=${entry.event.id}
                    data-date=${entry.date}
                    data-focus-key=${focusKey}
                    data-focus-kind="row"
                    data-selected=${selected ? 'true' : 'false'}
                    tabindex=${this.interactive && this.focusKey === focusKey ? '0' : '-1'}
                  >
                    <td>${dateLabel}</td>
                    <td>${entry.timeLabel}</td>
                    <th scope="row">${entry.event.title}</th>
                    <td>${this.resourceLabel(entry.event.resourceId)}</td>
                    <td>${this.statusLabel(entry.event.status)}</td>
                  </tr>
                `;
              })}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  protected render() {
    const view = this.resolvedView;
    const label = this.label || msg('Scheduler', { id: 'scheduler.label' });
    return html`
      <div part="base" class="base" role="region" aria-label=${label}>
        ${this.renderHeader()}
        ${
          view === 'agenda'
            ? this.renderAgendaView()
            : view === 'month'
              ? this.renderMonthView()
              : this.renderTimeView()
        }
        <div
          part="status"
          class="sr-only"
          id=${this.statusId}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          ${this.announcement}
        </div>
      </div>
    `;
  }
}

const normalizeRange = (range: SchedulerDateRange): SchedulerDateRange | null =>
  normalizeSchedulerDateRange(range);

defineElement('lm-scheduler', LmScheduler);

declare global {
  interface HTMLElementTagNameMap {
    'lm-scheduler': LmScheduler;
  }
}
