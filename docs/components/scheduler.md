# Scheduler

Status: **experimental**.

> **Implementation status:** this phase publishes the controlled v1 contract,
> its TypeScript types, the framework-free scheduling utilities, the
> `<lm-scheduler>` container with day, week, month and agenda views, resource
> lanes, overlap columns/stacking, all-day row packing, availability/booking
> slots, the `<lm-scheduler-resource>`, `<lm-scheduler-event>` and
> `<lm-scheduler-slot>` pieces, and the optional cancelable pointer, touch and
> keyboard interaction layer with live announcements and focus restoration.

`<lm-scheduler>` is a presentational scheduling surface for appointments,
rooms, shifts and availability. It renders configurable **day**, **week**,
**month** and **agenda** views with resource lanes, bookable slots and
overlapped events. The host owns the event, resource and slot model and the
business rules; the scheduler owns geometry, navigation, localized labels,
focus and accessible alternatives.

The v1 contract is deliberately explicit about boundaries:

- Events, resources and slots are controlled properties; the component never
  mutates or persists them.
- Recurrence is expanded by the host. The scheduler renders concrete instances.
- Timed events are absolute instants. `time-zone` only controls the view
  projection, with a documented wall-clock DST policy.
- Interactions are opt-in and cancelable. The host validates overlaps, limits
  and permissions, then updates the model.
- The **agenda** view is the semantic source of truth for the same events shown
  by the visual grid.

The presentation pieces are `<lm-scheduler-resource>`,
`<lm-scheduler-event>` and `<lm-scheduler-slot>`. The scheduler composes them
internally and they are also available for custom compositions.

## Installation

The v1 contract types, pure scheduling utilities and geometry engine are
exported from the `scheduler` package entry:

```ts
import type {
  SchedulerChangeDetail,
  SchedulerDateChangeDetail,
  SchedulerEvent,
  SchedulerEventMap,
  SchedulerOpenDetail,
  SchedulerResource,
  SchedulerSelectDetail,
  SchedulerSelection,
  SchedulerSlot,
  SchedulerView,
} from '@lumbre-ui/components/scheduler';
import {
  generateSchedulerTimeSlots,
  layoutOverlapColumns,
  schedulerViewRange,
} from '@lumbre-ui/components/scheduler';
```

Importing `@lumbre-ui/components/scheduler` registers `<lm-scheduler>` together
with the `<lm-scheduler-resource>`, `<lm-scheduler-event>` and
`<lm-scheduler-slot>` pieces, and exports the types and pure utilities above.
Each piece also has its own entry (`@lumbre-ui/components/scheduler-resource`,
`@lumbre-ui/components/scheduler-event`,
`@lumbre-ui/components/scheduler-slot`) for custom compositions.

## Examples

The `<lm-scheduler>` view, navigation, resource lane, slot, overlap and piece
examples work with the published elements. The cancelable selection, open and
change proposal examples work with the optional `interactive` layer. The live
preview and playground on this page demonstrate week and agenda views with
resource lanes, overlapping events, booking slots, header navigation, view
switching, time-zone changes and a host-composed editor using `lm-dialog`,
`lm-date-picker`, `lm-time-picker` and `lm-timezone-picker`; double-click an
item or empty cell, or press `Enter` on a focused item, to open it.

Basic week view with controlled model properties:

```html
<lm-scheduler
  label="Team schedule"
  view="week"
  date="2026-12-20"
  time-zone="Europe/Madrid"
  locale="en-GB"
></lm-scheduler>
```

```ts
import type {
  SchedulerEvent,
  SchedulerResource,
  SchedulerSlot,
} from '@lumbre-ui/components/scheduler';

const scheduler = document.querySelector('lm-scheduler');

const resources: SchedulerResource[] = [
  { id: 'room-a', title: 'Room A', subtitle: 'Second floor' },
  { id: 'room-b', title: 'Room B' },
];

const events: SchedulerEvent[] = [
  {
    id: 'consultation-1',
    title: 'Consultation',
    start: '2026-12-20T09:00:00Z',
    end: '2026-12-20T09:45:00Z',
    resourceId: 'room-a',
    status: 'confirmed',
    metadata: { customerId: 'c-42' },
  },
  {
    id: 'deep-work',
    title: 'Deep work',
    start: '2026-12-20T09:30:00Z',
    end: '2026-12-20T11:00:00Z',
    resourceId: 'room-b',
    tone: 'success',
  },
];

const slots: SchedulerSlot[] = [
  {
    id: 'booking-1',
    start: '2026-12-20T10:00:00Z',
    end: '2026-12-20T10:30:00Z',
    resourceId: 'room-a',
    status: 'available',
  },
];

scheduler.resources = resources;
scheduler.events = events;
scheduler.slots = slots;
```

Resource lanes with the semantic agenda alternative:

```html
<lm-scheduler
  label="Consultations"
  view="agenda"
  date="2026-12-20"
  time-zone="Europe/Madrid"
  interactive
></lm-scheduler>
```

Overlap strategy and initial scroll position:

```html
<lm-scheduler
  view="week"
  date="2026-12-20"
  overlap-strategy="stack"
  slot-minutes="30"
  snap-minutes="15"
  scroll-hour="8"
></lm-scheduler>
```

Listen to cancelable change proposals and validate them in the host:

```ts
scheduler.addEventListener('lm-schedule-change', (event) => {
  const { kind, event: original, next } = event.detail;

  if (kind === 'move' && overlapsAnotherEvent(original?.id, next)) {
    event.preventDefault();
    return;
  }

  events = applyProposal(events, event.detail);
  scheduler.events = events;
});
```

`preventDefault()` rejects the interaction; the scheduler reverts its preview
and preserves focus. Without it, the host applies the proposal and assigns a new
`events` array.

Presentational pieces for custom compositions:

```html
<lm-scheduler-resource id="lane"></lm-scheduler-resource>
<lm-scheduler-event id="event-piece"></lm-scheduler-event>
<lm-scheduler-slot id="slot-piece"></lm-scheduler-slot>
<script>
  const lane = document.querySelector('#lane');
  const eventPiece = document.querySelector('#event-piece');
  const slotPiece = document.querySelector('#slot-piece');

  lane.resource = { id: 'room-a', title: 'Room A' };
  eventPiece.event = {
    id: 'consultation-1',
    title: 'Consultation',
    start: '2026-12-20T09:00:00Z',
    end: '2026-12-20T09:45:00Z',
    resourceId: 'room-a',
  };
  slotPiece.slot = {
    id: 'booking-1',
    start: '2026-12-20T10:00:00Z',
    end: '2026-12-20T10:30:00Z',
    resourceId: 'room-a',
    status: 'available',
  };
</script>
```

## API

### `lm-scheduler`

Attributes and properties:

| Attribute           | Property          | Type                           | Default       | Description                                                                  |
| ------------------- | ----------------- | ------------------------------ | ------------- | ---------------------------------------------------------------------------- |
| `view`              | `view`            | `SchedulerView`                | `week`        | Active view: `day`, `week`, `month` or `agenda`                              |
| `date`              | `date`            | `string`                       | today         | Active anchor date (`YYYY-MM-DD`) in `timeZone`                              |
| `—`                 | `range`           | `SchedulerDateRange \| null`   | `null`        | Explicit inclusive visible dates; derived from `date` and `view` when null   |
| `—`                 | `views`           | `readonly SchedulerView[]`     | all four      | Views offered by the view switcher, in order                                 |
| `time-zone`         | `timeZone`        | `string`                       | system / UTC  | IANA display time zone; invalid values fall back                             |
| `locale`            | `locale`          | `string`                       | active locale | BCP 47 locale override for labels and date formatting                        |
| `first-day-of-week` | `firstDayOfWeek`  | `number`                       | locale        | First weekday: `0` Sunday … `6` Saturday                                     |
| `—`                 | `resources`       | `readonly SchedulerResource[]` | `[]`          | Controlled resource lanes                                                    |
| `—`                 | `events`          | `readonly SchedulerEvent[]`    | `[]`          | Controlled timed and all-day events                                          |
| `—`                 | `slots`           | `readonly SchedulerSlot[]`     | `[]`          | Controlled availability or booking slots                                     |
| `overlap-strategy`  | `overlapStrategy` | `columns \| stack`             | `columns`     | Overlap layout for timed events within a lane                                |
| `slot-minutes`      | `slotMinutes`     | `number`                       | `30`          | Time-grid row increment in minutes                                           |
| `snap-minutes`      | `snapMinutes`     | `number`                       | `15`          | Interaction snapping increment in minutes                                    |
| `scroll-hour`       | `scrollHour`      | `number`                       | `8`           | Initial scroll hour (`0`–`23`) for day and week grids                        |
| `show-current-time` | `showCurrentTime` | `boolean`                      | `true`        | Renders the current-time marker when today is visible                        |
| `cues`              | `cues`            | `boolean`                      | `false`       | Adds non-color pattern cues paired with event, resource and slot tones       |
| `interactive`       | `interactive`     | `boolean`                      | `false`       | Enables pointer, touch and keyboard selection, creation and editing gestures |
| `label`             | `label`           | `string`                       | `Scheduler`   | Accessible name for the scheduler region                                     |

Read-only state:

| Member             | Type                 | Description                                                  |
| ------------------ | -------------------- | ------------------------------------------------------------ |
| `visibleRange`     | `SchedulerDateRange` | Effective inclusive visible calendar-day range in `timeZone` |
| `resolvedTimeZone` | `string`             | Effective IANA time zone used for projection                 |
| `resolvedLocale`   | `string`             | Effective BCP 47 locale used for labels and formatting       |
| `resolvedView`     | `SchedulerView`      | Normalized active view after checking `views`                |

Methods:

| Method           | Description                                                                          |
| ---------------- | ------------------------------------------------------------------------------------ |
| `previous()`     | Moves the active date or range back one view span and emits the navigation events    |
| `next()`         | Moves the active date or range forward one view span and emits the navigation events |
| `today()`        | Moves to today in `resolvedTimeZone` and emits the navigation events                 |
| `goToDate(date)` | Sets an ISO anchor date (`YYYY-MM-DD`) and emits the navigation events               |
| `setView(view)`  | Switches to one of `views`; returns `false` when the view is not enabled             |
| `focusEvent(id)` | Focuses and reveals an event by id; returns `false` when unavailable                 |
| `focusSlot(id)`  | Focuses and reveals a slot by id; returns `false` when unavailable                   |

Events:

| Event                      | Cancelable | Detail                      | When                                                                       |
| -------------------------- | ---------- | --------------------------- | -------------------------------------------------------------------------- |
| `lm-scheduler-view-change` | No         | `SchedulerViewChangeDetail` | Internal view selector or `setView()` changes the active view              |
| `lm-scheduler-date-change` | No         | `SchedulerDateChangeDetail` | Previous, next, today, view change or `goToDate()` changes the range       |
| `lm-schedule-select`       | Yes        | `SchedulerSelectDetail`     | Interactive user selects an event, slot or empty time range                |
| `lm-schedule-open`         | Yes        | `SchedulerOpenDetail`       | Interactive user double-clicks or presses Enter on an event, slot or range |
| `lm-schedule-change`       | Yes        | `SchedulerChangeDetail`     | Interactive move, resize, resource change or drag-create proposal          |

Each cancelable event bubbles and is composed. Calling `preventDefault()` blocks
the selection, open request or proposal and leaves the controlled model
unchanged. The host performs validation synchronously in the listener; the
scheduler does not expose a `valid` flag and does not set form validity.

Slots:

| Slot      | Description                                                      |
| --------- | ---------------------------------------------------------------- |
| `header`  | Replaces the visible range title in the header                   |
| `toolbar` | Host actions appended to the scheduler header                    |
| `empty`   | Content shown in the agenda view when the visible range is empty |

Parts: `base`, `header`, `toolbar`, `navigation`, `previous`, `today`, `next`,
`title`, `view-switcher`, `view-button`, `viewport`, `day-header`, `all-day`,
`time-axis`, `time-grid`, `day`, `day-body`, `resource`, `lane-body`, `event`,
`slot`, `selection`, `now`, `month`, `month-day`, `month-all-day-rows`,
`agenda`, `agenda-row`, `agenda-empty`, `status`.

### `lm-scheduler-resource`

Presentational lane element. It renders the resource heading and wraps lane
content through the default slot. `lm-scheduler` composes it for each declared
resource and an unassigned lane when needed.

| Property   | Attribute | Type                        | Default | Description                                                |
| ---------- | --------- | --------------------------- | ------- | ---------------------------------------------------------- |
| `resource` | —         | `SchedulerResource \| null` | `null`  | Controlled resource object to render                       |
| `cues`     | `cues`    | `boolean`                   | `false` | Adds a non-color pattern cue paired with the resource tone |

Slots: default (lane body), `header` (wins over the resource heading).

Parts: `base`, `header`, `title`, `subtitle`, `body`.

Events: none.

### `lm-scheduler-event`

Presentational event element. It renders the title, localized time summary,
status cue and tone/color treatment for one controlled event.

| Property          | Attribute          | Type                     | Default | Description                                             |
| ----------------- | ------------------ | ------------------------ | ------- | ------------------------------------------------------- |
| `event`           | —                  | `SchedulerEvent \| null` | `null`  | Controlled event object to render                       |
| `selected`        | `selected`         | `boolean`                | `false` | Reflects selection styling/ARIA state                   |
| `interactive`     | `interactive`      | `boolean`                | `false` | Renders optional start/end resize handles               |
| `locale`          | `locale`           | `string`                 | active  | BCP 47 locale override for the time and status summary  |
| `timeZone`        | `time-zone`        | `string`                 | system  | IANA display time zone for the time summary             |
| `cues`            | `cues`             | `boolean`                | `false` | Adds a non-color pattern cue paired with the event tone |
| `continuesBefore` | `continues-before` | `boolean`                | `false` | Marks a segment continued from an earlier day           |
| `continuesAfter`  | `continues-after`  | `boolean`                | `false` | Marks a segment that continues into a later day         |

Slots: default (wins over `event.title` for custom content).

Parts: `base`, `title`, `time`, `status`, `meta`, `handle-start`, `handle-end`.
The resize handles render only when `interactive` is set and are decorative
(`aria-hidden`); pointer and touch resize gestures are handled by
`lm-scheduler`.

Events: none. Interaction and validation belong to `lm-scheduler`.

### `lm-scheduler-slot`

Presentational availability element. It renders the slot label and availability
state for one controlled slot.

| Property   | Attribute   | Type                    | Default | Description                                            |
| ---------- | ----------- | ----------------------- | ------- | ------------------------------------------------------ |
| `slot`     | —           | `SchedulerSlot \| null` | `null`  | Controlled slot object to render                       |
| `selected` | `selected`  | `boolean`               | `false` | Reflects selection styling and `aria-current` state    |
| `locale`   | `locale`    | `string`                | active  | BCP 47 locale override for the time and status summary |
| `timeZone` | `time-zone` | `string`                | system  | IANA display time zone for the time summary            |
| `cues`     | `cues`      | `boolean`               | `false` | Adds a non-color pattern cue paired with the slot tone |

Slots: default (wins over `slot.title` for custom content).

Parts: `base`, `label`, `status`.

Events: none. Interaction and validation belong to `lm-scheduler`.

### Shared CSS custom properties

| Property                            | Description                                      |
| ----------------------------------- | ------------------------------------------------ |
| `--lm-scheduler-bg`                 | Scheduler background                             |
| `--lm-scheduler-fg`                 | Primary text color                               |
| `--lm-scheduler-muted`              | Axis, secondary and empty text                   |
| `--lm-scheduler-border`             | Grid and lane borders                            |
| `--lm-scheduler-slot-height`        | Pixel height of one `slotMinutes` row            |
| `--lm-scheduler-axis-width`         | Time-axis gutter width                           |
| `--lm-scheduler-resource-width`     | Resource lane width in horizontal layouts        |
| `--lm-scheduler-event-bg`           | Default event background                         |
| `--lm-scheduler-event-fg`           | Event text color                                 |
| `--lm-scheduler-event-border`       | Event border color                               |
| `--lm-scheduler-event-radius`       | Event corner radius                              |
| `--lm-scheduler-event-stack-offset` | Visual offset between stacked overlapping events |
| `--lm-scheduler-slot-bg`            | Slot background                                  |
| `--lm-scheduler-slot-available`     | Available slot accent                            |
| `--lm-scheduler-slot-unavailable`   | Unavailable slot accent                          |
| `--lm-scheduler-slot-pending`       | Pending slot accent                              |
| `--lm-scheduler-selection-bg`       | Range selection preview background               |
| `--lm-scheduler-now-color`          | Current-time marker color                        |
| `--lm-scheduler-lane-header-height` | Resource lane heading row height                 |
| `--lm-scheduler-all-day-row-height` | Height of one all-day packing row                |

## Pure utilities

The scheduler entry exports framework-free, SSR-safe functions with no DOM or
calendar dependency. They are usable independently, and `lm-scheduler` composes
them for rendering and interactions.

Date and range math:

- `parseSchedulerDate`, `isSchedulerDate`, `addSchedulerDays`,
  `addSchedulerMonths`, `compareSchedulerDates`, `schedulerDateWeekday`,
  `schedulerDaysInMonth`, `startOfSchedulerWeek`, `endOfSchedulerWeek`,
  `startOfSchedulerMonth`, `endOfSchedulerMonth`, `schedulerMonthGrid`
- `normalizeSchedulerDateRange`, `enumerateSchedulerDates`,
  `schedulerDateRangeDayCount`, `schedulerDateRangeContains`,
  `schedulerDateRangesOverlap`, `clampSchedulerDate`
- `schedulerViewRange` for day/week/month/agenda spans, `stepSchedulerDate`,
  `shiftSchedulerDateRange` and `schedulerEventDateSpan`

Time zone and DST conversions (using `Intl`, no Temporal polyfill):

- `isValidSchedulerTimeZone`, `resolveSchedulerTimeZone`,
  `parseSchedulerInstant`, `isSchedulerInstant`
- `instantToZonedParts`, `instantToZonedDate`, `instantToZonedMinutes`,
  `zonedOffsetMinutes`, `todayInTimeZone`
- `resolveZonedLocalDateTime`, `localDateTimeToInstant`,
  `localDateMinutesToInstant`. Repeated fall-back wall times return both
  instants earliest first; skipped spring-forward wall times return none.

Geometry, snapping and layout:

- `SCHEDULER_DAY_MINUTES`, `generateSchedulerTimeSlots`,
  `findSchedulerTimeSlot`, `minutesToPixels`, `pixelsToMinutes`,
  `pixelsPerMinuteForHeight`, `clampSchedulerMinutes`, `clipSchedulerMinuteRange`,
  `positionSchedulerMinuteRange`
- `snapSchedulerMinutes`, `snapSchedulerWallMinutes`, `snapSchedulerTimeRange`,
  `moveSchedulerTimeRange`, `resizeSchedulerTimeRange`
- `layoutSchedulerOverlaps`, `layoutOverlapColumns`, `layoutOverlapStack` and
  `layoutSchedulerAllDayRows`
- `eventDaySegments` for timed multi-day clipping, local-midnight boundaries,
  DST wall-clock projection and all-day spanning
- `buildSchedulerLanes`, `resourceLaneFor`, `assignSchedulerLanes` for declared
  and unassigned resource lanes

Clocks, availability and working hours:

- `parseSchedulerClock`, `formatSchedulerClock`,
  `mergeSchedulerMinuteRanges`, `intersectSchedulerMinuteRanges`,
  `schedulerMinuteRangesOverlap`, `isSchedulerRangeWithinWindows`
- `workingHourWindows` for weekday/local wall-clock rules,
  `availableSlotWindows` for available controlled slots,
  `schedulerAvailabilityBounds` for their intersection

```ts
const range = schedulerViewRange('week', '2026-12-20', { firstDayOfWeek: 1 });
const slots = generateSchedulerTimeSlots({ slotMinutes: 30 });
const boxes = layoutOverlapColumns([
  { id: 'a', startMinutes: 540, endMinutes: 660 },
  { id: 'b', startMinutes: 570, endMinutes: 630 },
]);
// boxes[0] and boxes[1] each get width 0.5; boxes[1] gets offset 0.5.
```

## Model contract

### `SchedulerEvent`

| Field        | Type                                         | Required | Notes                                                                |
| ------------ | -------------------------------------------- | -------- | -------------------------------------------------------------------- |
| `id`         | `string`                                     | yes      | Stable id returned in selection, open and change details             |
| `title`      | `string`                                     | yes      | Visible title and accessible name fallback                           |
| `start`      | `string`                                     | yes      | Timed instant with offset/`Z`, or `YYYY-MM-DD` when `allDay` is true |
| `end`        | `string`                                     | yes      | Exclusive end instant or date; must be after `start`                 |
| `allDay`     | `boolean`                                    | no       | Renders in the all-day band; defaults to `false`                     |
| `resourceId` | `string`                                     | no       | Lane id; missing or unknown ids render in the unassigned lane        |
| `status`     | `confirmed\|tentative\|cancelled`            | no       | Lifecycle state; defaults to `confirmed`                             |
| `tone`       | `neutral\|primary\|success\|warning\|danger` | no       | Semantic tone; defaults to `primary`                                 |
| `color`      | `string`                                     | no       | CSS color or `var(--token)` overriding `tone`                        |
| `metadata`   | `Readonly<Record<string, unknown>>`          | no       | Opaque host payload, for example `{ seriesId, rrule }`               |

Timed intervals are half-open `[start, end)`. All-day dates are end-exclusive:
a single all-day event on 20 December uses `start: "2026-12-20"` and
`end: "2026-12-21"`.

### `SchedulerResource`

| Field      | Type                | Required | Notes                                |
| ---------- | ------------------- | -------- | ------------------------------------ |
| `id`       | `string`            | yes      | Lane id matched by `resourceId`      |
| `title`    | `string`            | yes      | Visible lane heading                 |
| `subtitle` | `string`            | no       | Secondary label                      |
| `tone`     | `SchedulerTone`     | no       | Semantic tone; defaults to `neutral` |
| `color`    | `string`            | no       | CSS color overriding `tone`          |
| `metadata` | `SchedulerMetadata` | no       | Opaque host payload                  |

### `SchedulerSlot`

| Field        | Type                              | Required | Notes                                       |
| ------------ | --------------------------------- | -------- | ------------------------------------------- |
| `id`         | `string`                          | yes      | Stable id returned in interaction details   |
| `start`      | `string`                          | yes      | Timed instant with offset/`Z`               |
| `end`        | `string`                          | yes      | Exclusive end instant after `start`         |
| `resourceId` | `string`                          | no       | Resource lane id                            |
| `status`     | `available\|unavailable\|pending` | no       | Availability state; defaults to `available` |
| `title`      | `string`                          | no       | Optional visible label                      |
| `tone`       | `SchedulerTone`                   | no       | Overrides the tone derived from `status`    |
| `color`      | `string`                          | no       | CSS color overriding `tone`                 |
| `metadata`   | `SchedulerMetadata`               | no       | Opaque host payload                         |

### Controlled data and validation

- The component treats `events`, `resources`, `slots` and their nested objects
  as read-only. It never adds, removes or edits items; the host assigns a new
  array to update the view.
- The host validates overlaps, double-booking, working hours, availability,
  edit permissions and recurrence scope. The scheduler validates only the shape
  and ordering it needs to render (`start` before `end`, valid dates and zones)
  and skips malformed records instead of throwing.
- `lm-schedule-change` and `lm-schedule-select` are cancelable. `preventDefault()`
  signals that the host rejected the action; the component reverts its preview,
  keeps focus on the source and announces the rejection in its polite status
  region. Show the specific validation message through `lm-field`,
  `lm-alert`, `lm-toast` or the editor form.
- Events with missing or unmatched `resourceId` are never silently dropped:
  when resources are configured they render in an unassigned lane after the
  declared lanes. With no resources, all items share one unlabelled lane.

### `SchedulerSelection` and `SchedulerDateRange`

- `SchedulerSelection` is `{ start, end, allDay }`. Timed selections use
  absolute instants with `[start, end)`; all-day selections use end-exclusive
  `YYYY-MM-DD` dates.
- `SchedulerDateRange` is `{ start, end }` with inclusive `YYYY-MM-DD` dates in
  the active view time zone. It describes visible calendar days, not instants.

### View state and navigation

`view`, `date`, `range`, `timeZone`, `locale` and `firstDayOfWeek` are writable
properties. The host may set or replace them at any time; the component
normalizes invalid values and derives the effective range. The built-in
previous, today, next and view controls update those properties and emit
`lm-scheduler-date-change` / `lm-scheduler-view-change`, following the Lumbre
uncontrolled-state-with-events guideline: the consumer can overwrite any
property and programmatic assignments do not emit user events.

## Views

| View     | Visible span                                          | Content                                                               |
| -------- | ----------------------------------------------------- | --------------------------------------------------------------------- |
| `day`    | One local calendar day                                | Timed grid, all-day band, slots, events, current-time marker          |
| `week`   | Seven local days starting at `firstDayOfWeek`         | Timed grid per day and resource lane, all-day band, horizontal scroll |
| `month`  | Calendar month plus leading/trailing days             | Day cells with all-day/multi-day bars and summarized timed events     |
| `agenda` | Same visible range and model as the active date range | Semantic list/table sorted by start, grouped by local date            |

- `views` controls which views are offered and their order in the view
  switcher. `view` must be one of `views`; an unsupported value falls back to
  the first enabled view (or `week` when none is valid).
- `day` and `week` use the 24-hour wall-clock axis with `slotMinutes` rows and
  initial scroll at `scrollHour`.
- `month` places all-day and multi-day events in the all-day band/row packing
  and shows a compact summary of timed events per day.
- `agenda` is the accessible alternative and remains usable without the visual
  grid. It uses headings/list or table semantics, local-time labels in
  `timeZone` and the same event titles, statuses and resource names.
- On `data-viewport="mobile"` and narrow containers the toolbar wraps, resource
  lanes scroll horizontally with a reachable axis, and agenda/stacked
  presentation keeps actions available without a two-dimensional scroll trap.
  Layout uses container queries and the inherited viewport contract; there is
  no `mobile` prop.

## Resource lanes and overlap strategy

- `resources` declares the lane order. In `day` and `week`, lanes share the time
  axis and each lane lays out its own events and slots. In `month` and `agenda`,
  the resource title labels the item or grouping.
- `overlap-strategy="columns"` (default) assigns overlapped timed events to
  side-by-side columns using the interval graph of the lane/day: events that do
  not overlap can reuse width, while transitively overlapping clusters share
  the available width equally. Non-overlapping events keep full width.
- `overlap-strategy="stack"` lays events out over the same width in start order
  (then longer duration, then id) with a documented visual offset; later events
  paint above earlier ones. The stagger is a visual treatment, not hidden
  content: every event remains focusable and present in the agenda alternative.
- All-day and multi-day events use row packing in the all-day band and month
  week rows regardless of `overlapStrategy`; continuation segments keep
  `continuesBefore` / `continuesAfter` cues and accessible labels. Timed events
  clip to each local day; events spanning midnight continue in the next day.
- Status and tone never rely on color alone: status text/icon and accessible
  names always carry the meaning. Setting `cues` (on `lm-scheduler` or a piece)
  opts into distinct non-color patterns paired with each tone across events,
  resources and slots.

## Time zone and DST policy

- `start` and `end` of timed events and slots are absolute instants with an
  explicit offset or `Z`. They describe the same point in time regardless of
  `timeZone`; changing `time-zone` re-projects the existing model.
- `timeZone` is an IANA identifier validated through `Intl.DateTimeFormat`.
  Empty or invalid values fall back to the active system zone, then `UTC`;
  `resolvedTimeZone` exposes the effective zone. Date/time formatting uses
  `Intl` in `resolvedLocale`; no calendar library or Temporal polyfill is
  required.
- A view day is a local calendar date in `resolvedTimeZone`, from local
  midnight to the next local midnight. The timed grid renders a fixed
  wall-clock axis `00:00`–`24:00` with event geometry based on local wall-clock
  minutes.
- **Spring forward:** nonexistent local wall-clock times (the skipped hour)
  render no slots and cannot be selected. Events cannot have a nonexistent
  local start/end; host data is validated by projection, and invalid records
  are skipped.
- **Fall back:** the repeated local hour is shown once on the wall-clock axis
  and both occurrences share that position. Ambiguous local times created by
  selection resolve to the earlier occurrence. Offset disambiguation in the
  repeated hour is an explicit v1 limitation; use absolute instants in the host
  model when both occurrences must be distinguished.
- Events crossing a DST transition are clipped to the visible local day for
  layout and still keep their absolute instants in the emitted detail. The
  agenda view shows the resolved local time with the zone's offset.
- All-day events use date-only strings and are unaffected by time zone or DST.

## Recurrence boundary

Recurrence is a **host responsibility** in v1. The scheduler does not parse
`RRULE`, `RDATE`, `EXDATE`, `RECURRENCE-ID` or time-zone rule libraries and
does not generate recurring instances. The host expands a series into concrete
`SchedulerEvent` instances with stable ids and passes them in `events`. Keep
the series id, original rule or exception key in `metadata` so the host can
apply series-wide or single-instance edits and re-expand after a change.

A move or resize always proposes a change to one concrete event id. The host
decides whether that edits this occurrence, this and future occurrences or the
whole series; the scheduler only renders the resulting model.

## Interactions and validation

Interactions are disabled by default and all pointer, click, double-click and
keyboard gesture handlers return immediately unless `interactive` is set. With
`interactive`, the scheduler adds:

- **Select**: click or tap an event, slot or empty grid point (`lm-schedule-select`
  with `source: "pointer"` or `"touch"`), or press `Space` on a focused item
  (`source: "keyboard"`). Selecting an empty grid point proposes a range of
  `snapMinutes` (at least `slotMinutes`) from the clicked time.
- **Open**: double-click an event, slot or empty grid point, or press `Enter`
  on a focused item, to emit `lm-schedule-open` with the affected event, slot or
  range. Opening is a request only; the component never renders an editor.
- **Move**: drag a timed event within the grid (vertically by `snapMinutes`,
  horizontally to another day or resource lane) or use `Alt+Arrow` on a focused
  event. Moves preserve duration and emit `lm-schedule-change` with `kind: "move"`
  (or `kind: "resource"` for a lane-only change). Dragging works with mouse, pen
  and touch via pointer events.
- **Resize**: drag the decorative start/end handle rendered in the event piece
  (`part="handle-start"` / `part="handle-end"`) or use `Alt+Shift+Arrow` on a
  focused event. Resizes emit `lm-schedule-change` with `kind: "resize"` and
  `edge: "start" | "end"` and clamp to the day and minimum snap step.
- **Create**: press and drag on empty grid space (or touch-drag) to preview a
  range and emit `lm-schedule-change` with `kind: "create"` on release. Creating
  and moving use `pointer capture` when supported and `touch-action: none` on
  interactive grid/event/slot regions.
- **Cancel**: `Escape` during an active preview, or a browser `pointercancel` /
  lost pointer capture, clears the preview and restores focus without emitting
  `lm-schedule-change`.
- **Visual state**: the preview/selection overlay uses `part="selection"` with
  `data-preview="active"` while dragging and `data-preview="selected"` after a
  range is selected; the dragged event host gets `data-previewing`. Selected
  events and slots receive `selected` and `data-selected="true"` (and expose
  `aria-current="true"` inside the piece). Selection lives in local component
  state only and never mutates controlled arrays.
- **Live announcements**: the polite `part="status"` region announces
  selection, open requests, accepted or rejected proposals, cancellations and
  navigation through localized `msg()` strings with stable ids.
- **Focus restoration**: the focused source keeps focus; after the host assigns
  a new `events` or `slots` array, focus returns to the item keyed by event or
  slot id (or to the focused day body after create).

Interaction flow:

1. The scheduler computes a proposal in the view time zone and snaps it to
   `snapMinutes`. All-day date moves/resizes operate on end-exclusive calendar
   dates.
2. It emits the cancelable event with `source` (`pointer`, `touch`, `keyboard`
   or `api`) and the affected ids/model fields.
3. The host validates synchronously. Calling `preventDefault()` rejects it; the
   scheduler reverts the preview, keeps focus on the source and announces the
   rejection. The host shows its own validation message (`lm-field`,
   `lm-alert`, `lm-toast` or the editor form).
4. Otherwise the host applies the change to its own model and reassigns
   `events`/`slots`. The scheduler never persists state and clears its preview
   and selection overlay after the proposal.
5. `lm-schedule-open` is the request to open an editor, not the editor itself;
   see the [scheduler editor recipe](../recipes/scheduler-editor.md) for
   popover, drawer and dialog composition.

## Keyboard and accessibility

- The scheduler exposes a labeled region (`label` or localized fallback
  `Scheduler`) with a toolbar of real buttons for previous, today, next and the
  enabled views. The active view uses `aria-pressed` and roving focus.
- Timed day/week grid bodies are labeled `role="list"` regions containing
  `role="listitem"` event and slot pieces; the agenda view is a semantic table
  exposing the same events, times, resources and statuses without depending on
  the visual grid.
- Keyboard model (with `interactive`):
  - `Tab` / `Shift+Tab` move through the toolbar, grid items and agenda; there
    is no focus trap outside overlays. One item per interactive view is in the
    roving tab order (`tabindex="0"`), others are `-1`.
  - `ArrowUp` / `ArrowDown` / `ArrowLeft` / `ArrowRight` move focus between
    focusable content items and labelled day bodies; horizontal arrows mirror
    in RTL. `Home` / `End` move to the first/last content item.
  - `PageUp` / `PageDown` move one view span back/forward from a focused item.
  - `Space` selects the focused event, slot or day body (`lm-schedule-select`,
    `source: "keyboard"`). Selecting a focused body proposes the range at the
    visible scroll center using `snapMinutes`/`slotMinutes` duration.
  - `Enter` requests the editor for the focused event, slot or day-body range
    (`lm-schedule-open`, `source: "keyboard"`).
  - `Alt+ArrowUp` / `Alt+ArrowDown` move a focused timed event earlier/later by
    one `snapMinutes` step. `Alt+ArrowLeft` / `Alt+ArrowRight` move to the
    adjacent resource lane when multiple lanes are visible, otherwise to the
    adjacent day; RTL mirrors horizontal direction. All-day events move by
    date.
  - `Alt+Shift+ArrowUp` / `Alt+Shift+ArrowLeft` resize the start edge earlier;
    `Alt+Shift+ArrowDown` / `Alt+Shift+ArrowRight` resize the end edge later.
    All-day events resize dates by the horizontal direction. If the key event
    targets a resize handle, that handle's edge is resized. Every accepted or
    rejected proposal emits/announces through the same cancelable
    `lm-schedule-change` path as pointer gestures.
  - `Escape` cancels an active pointer preview; native `pointercancel` and lost
    pointer capture cancel too.
- Event, slot and range names are localized with date, time, duration, status
  and resource text. Status cues are not color-only.
- The polite `part="status"` region (`role="status"`, `aria-live="polite"`,
  `aria-atomic="true"`) announces view/date navigation, selection, open
  requests, accepted and rejected proposals, cancellations and empty agenda
  states through `msg()` strings with stable ids. Focus stays on the
  moved/selected item or returns to the control that opened an overlay.
- Styles use logical properties, tokens and container queries; they mirror in
  RTL, honor `prefers-reduced-motion` (no animation by default; transitions
  only under `no-preference`), and map states to system colors under
  `forced-colors` with visible borders and focus.

## Related

- [Scheduler resource](./scheduler-resource.md)
- [Scheduler event](./scheduler-event.md)
- [Scheduler slot](./scheduler-slot.md)
- [Scheduler editor recipe](../recipes/scheduler-editor.md)
- [Scheduler design decision](../adr/0015-scheduler.md)
- [Date picker](./date-picker.md)
- [Time picker](./time-picker.md)
- [Time zone picker](./timezone-picker.md)
- [Popover](./popover.md)
- [Drawer](./drawer.md)
- [Dialog](./dialog.md)
- [Calendar](./calendar.md)
- [Time list](./time-list.md)
- [API guidelines](../api-guidelines.md)
- [Accessibility](../accessibility.md)
