import { html, nothing, type PropertyValues } from 'lit';
import { createId, defineElement, LumbreElement, ViewportController } from '@lumbre-ui/core';
import { enableLocaleUpdates, getLocale, msg } from '@lumbre-ui/core/i18n';
import {
  addSchedulerDays,
  enumerateSchedulerDates,
  instantToZonedMinutes,
  isSchedulerDate,
  normalizeSchedulerDateRange,
  parseSchedulerDate,
  resolveSchedulerTimeZone,
  schedulerDateRangeDayCount,
  schedulerMonthGrid,
  schedulerViewRange,
  shiftSchedulerDateRange,
  stepSchedulerDate,
  todayInTimeZone,
} from './scheduler-date.js';
import {
  assignSchedulerLanes,
  eventDaySegments,
  formatSchedulerClock,
  generateSchedulerTimeSlots,
  layoutSchedulerAllDayRows,
  layoutSchedulerOverlaps,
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
  SchedulerDateChangeDetail,
  SchedulerDateRange,
  SchedulerEvent,
  SchedulerOverlapStrategy,
  SchedulerResource,
  SchedulerSlot,
  SchedulerSlotStatus,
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

interface WeekInfo {
  firstDay?: number;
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
  /** Enables optional interaction gestures in later phases. */
  declare interactive: boolean;
  /** Accessible name for the scheduler region. */
  declare label: string;
  declare private announcement: string;

  private readonly statusId = createId('lm-scheduler-status');
  private now = new Date();
  private timer: number | undefined;
  private scrollFrame: number | undefined;
  private lastScrollKey = '';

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
      if (node.tabIndex < 0) node.tabIndex = -1;
      node.focus({ preventScroll: true });
      node.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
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
  }

  override disconnectedCallback(): void {
    this.stopTimer();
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
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    if (changed.has('showCurrentTime')) {
      if (this.showCurrentTime) this.startTimer();
      else this.stopTimer();
    }
    this.applyInitialScroll();
  }

  private startTimer(): void {
    if (typeof window === 'undefined' || this.timer !== undefined) return;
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
      continuesBefore?: boolean;
      continuesAfter?: boolean;
    },
  ) {
    const tone = this.eventTone(event);
    const status = this.eventStatus(event);
    return html`
      <lm-scheduler-event
        part="event"
        class=${`${options.className} tone-${tone}`}
        role="listitem"
        data-event-id=${event.id}
        data-tone=${tone}
        data-status=${status}
        tabindex="-1"
        aria-label=${this.eventLabel(event, options.day)}
        ?continues-before=${Boolean(options.continuesBefore)}
        ?continues-after=${Boolean(options.continuesAfter)}
        ?cues=${this.cues}
        .event=${event}
        .locale=${this.resolvedLocale}
        .timeZone=${this.resolvedTimeZone}
        style=${options.style ?? ''}
      ></lm-scheduler-event>
    `;
  }

  private renderSlotPiece(slot: SchedulerSlot, day: string, style: string) {
    const status = schedulerSlotStatus(slot);
    const tone = schedulerSlotTone(slot);
    return html`
      <lm-scheduler-slot
        part="slot"
        class="slot-block"
        role="listitem"
        data-slot-id=${slot.id}
        data-tone=${tone}
        data-status=${status}
        tabindex="-1"
        aria-label=${this.slotLabel(slot, day)}
        ?cues=${this.cues}
        .slot=${slot}
        .locale=${this.resolvedLocale}
        .timeZone=${this.resolvedTimeZone}
        style=${style}
      ></lm-scheduler-slot>
    `;
  }

  private renderTimedEvent(box: SchedulerOverlapBox<LayoutEvent>, date: string) {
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
      return html`
        <div
          part=${isLane ? 'lane-body' : 'day-body'}
          class="day-body${isLane ? ' lane-body' : ''}"
          role="list"
          aria-label=${bodyLabel}
        >
          ${daySlots.map(({ slot, segment }) => {
            const top = (segment.startMinutes / 1440) * 100;
            const height = Math.max(0, ((segment.endMinutes - segment.startMinutes) / 1440) * 100);
            return this.renderSlotPiece(
              slot,
              day,
              `inset-block-start: ${top}%; block-size: ${height}%; inset-inline: 0; z-index: 0`,
            );
          })}
          ${boxes.map((box) => this.renderTimedEvent(box, day))}
          ${day === today && this.showCurrentTime ? this.renderNowMarker() : nothing}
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
                                    ${renderLaneBody(day, lane.index, resource, true)}
                                  </lm-scheduler-resource>
                                `;
                              })}
                            </div>
                          `
                        : renderLaneBody(day, 0, null, false)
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
                    ${timedEvents.map(({ event }) =>
                      this.renderEventPiece(event, {
                        day,
                        className: 'event event-chip month-chip',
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
                return html`
                  <tr
                    part="agenda-row"
                    class="agenda-row"
                    data-event-id=${entry.event.id}
                    tabindex="-1"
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
        <div part="status" class="sr-only" id=${this.statusId} role="status" aria-live="polite">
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
