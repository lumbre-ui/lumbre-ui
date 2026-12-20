# Scheduler

Status: **experimental — type contract only**.

The scheduler contract is planned in [ADR 0015](../adr/0015-scheduler.md) and
its TypeScript model types are available now. The runtime components are not
implemented at this head: `@lumbre-ui/components/scheduler` exports only type
declarations, defines no custom elements and has no
`@lumbre-ui/components/scheduler/model` entry point. The API described below is
the planned contract for `lm-scheduler`.

The planned `<lm-scheduler>` is a presentational agenda and booking surface with
a host-controlled model. It will render day, week, month and agenda views with
resource lanes, timed and all-day events, overlapping events, bookable
availability slots, navigation, a current-time marker and an accessible agenda
list. The host owns `events`, `resources` and `slots`, validates business rules,
expands recurring rules and opens the event editor; the component never persists
state.

The planned family is composed of `<lm-scheduler>`, `<lm-scheduler-resource>`,
`<lm-scheduler-event>` and `<lm-scheduler-slot>`. It is separate from the Gantt
contract ([issue #350](https://github.com/lumbre-ui/lumbre-ui/issues/350)),
which plans tasks, dependencies and progress at day/week scale.

## Current type exports

At this head, the `@lumbre-ui/components/scheduler` entry point exports only the
model and event detail types:

```ts
import type {
  SchedulerDateRange,
  SchedulerEvent,
  SchedulerEventDraft,
  SchedulerRangeChangeDetail,
  SchedulerResource,
  SchedulerScheduleChangeDetail,
  SchedulerSelectionDetail,
  SchedulerSlot,
} from '@lumbre-ui/components/scheduler';
```

The runtime elements and the pure date, geometry, overlap and snapping helpers
(`@lumbre-ui/components/scheduler/model`) are planned, not yet exported. When
they ship, importing `@lumbre-ui/components/scheduler` will register
`lm-scheduler`, `lm-scheduler-resource`, `lm-scheduler-event` and
`lm-scheduler-slot`, and the pure helpers will be exported from
`@lumbre-ui/components/scheduler/model` without importing Lit or registering
elements.

## Planned examples

The examples below describe the planned runtime contract and will work once the
elements ship.

Week agenda with resource lanes and overlapping events:

```html
<lm-scheduler
  label="Team schedule"
  view="week"
  date="2026-12-14"
  time-zone="Europe/Madrid"
  hour-start="8"
  hour-end="20"
  initial-scroll-hour="9"
></lm-scheduler>
```

```ts
const scheduler = document.querySelector('lm-scheduler');

scheduler.resources = [
  { id: 'ana', label: 'Ana Ruiz', description: 'Physiotherapy' },
  { id: 'room-1', label: 'Room 1' },
];

scheduler.events = [
  {
    id: 'appointment-1',
    title: 'Assessment',
    start: '2026-12-14T09:00:00+01:00',
    end: '2026-12-14T09:45:00+01:00',
    resourceId: 'ana',
  },
  {
    id: 'appointment-2',
    title: 'Follow-up',
    start: '2026-12-14T09:15:00+01:00',
    end: '2026-12-14T10:00:00+01:00',
    resourceId: 'ana',
    status: 'tentative',
    tone: 'warning',
  },
  {
    id: 'holiday',
    title: 'Clinic closed',
    start: '2026-12-19',
    end: '2026-12-21',
    allDay: true,
    tone: 'neutral',
  },
];
```

Bookable availability slots with host validation:

```ts
scheduler.slots = [
  {
    id: 'morning-ana',
    start: '2026-12-14T08:00:00+01:00',
    end: '2026-12-14T12:00:00+01:00',
    resourceId: 'ana',
    status: 'available',
    label: 'Morning',
  },
  {
    id: 'blocked-room-1',
    start: '2026-12-15T14:00:00+01:00',
    end: '2026-12-15T16:00:00+01:00',
    resourceId: 'room-1',
    status: 'unavailable',
    label: 'Maintenance',
  },
];
```

Selecting a slot opens the host editor. Direct moves, resizes, resource
changes and deletions are guardable before the host updates its model:

```ts
scheduler.addEventListener('lm-change', (event) => {
  const { view, date, range } = event.detail;
  rememberView({ view, date, range });
});

scheduler.addEventListener('lm-schedule-select', (event) => {
  const selection = event.detail;
  if (selection.target === 'slot') {
    openEventEditor({ start: selection.start, end: selection.end });
  } else {
    openEventEditor(scheduler.events.find((item) => item.id === selection.eventId));
  }
});

scheduler.addEventListener('lm-before-schedule-change', (event) => {
  const change = event.detail;
  if (hasConflict(change.eventId, change.after)) event.preventDefault();
});

scheduler.addEventListener('lm-schedule-change', (event) => {
  const change = event.detail;
  scheduler.events = applyChange(scheduler.events, change);
  persist(scheduler.events);
});
```

Availability limits and overlaps are host rules. Mark a rejected or conflicting
event with `conflict: true` (or a `status`) so the scheduler shows and announces
the state without changing the geometry:

```ts
scheduler.events = scheduler.events.map((event) =>
  event.id === 'appointment-2' ? { ...event, conflict: true } : event,
);
```

Agenda view, also the compact presentation on `mobile`:

```html
<lm-scheduler label="Bookings" view="agenda" date="2026-12-14"></lm-scheduler>
```

Changing the display zone with the existing picker:

```html
<lm-timezone-picker label="Display time zone" value="Europe/Madrid"></lm-timezone-picker>
```

```ts
const picker = document.querySelector('lm-timezone-picker');
picker.addEventListener('lm-change', () => {
  scheduler.timeZone = picker.value;
});
```

Host feedback for a list row can compose `lm-badge`, `lm-menu` and
`lm-button`; `lm-scheduler` emits the same operations from its keyboard and
menu actions.

## Planned API

### `lm-scheduler`

Model properties are complex values and therefore properties, not attributes:

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `resources` | `readonly SchedulerResource[]` | `[]` | Resource lanes in render order |
| `events` | `readonly SchedulerEvent[]` | `[]` | Concrete event instances |
| `slots` | `readonly SchedulerSlot[]` | `[]` | Availability and bookable blocks |

Attributes and properties:

| Attribute | Property | Type | Default | Description |
| --- | --- | --- | --- | --- |
| `view` | `view` | `'day' \| 'week' \| 'month' \| 'agenda'` | `'week'` | Active view |
| `date` | `date` | `string` | today | Anchor date (`YYYY-MM-DD`) used to derive the visible range |
| `time-zone` | `timeZone` | `string` | resolved | IANA display time zone; host-owned |
| `locale` | `locale` | `string` | active locale | BCP 47 locale override |
| `first-day-of-week` | `firstDayOfWeek` | `number` | locale | `0` Sunday … `6` Saturday |
| `hour-start` | `hourStart` | `number` | `0` | First hour of the timed grid (`0`–`23`) |
| `hour-end` | `hourEnd` | `number` | `24` | Exclusive end hour of the timed grid (`1`–`24`) |
| `initial-scroll-hour` | `initialScrollHour` | `number` | `8` | Hour the grid scrolls to on first layout |
| `slot-duration` | `slotDuration` | `number` | `30` | Generated slot length in minutes |
| `snap-minutes` | `snapMinutes` | `number` | `15` | Snap step for create, move and resize in minutes |
| `overlap-mode` | `overlapMode` | `'columns' \| 'stack'` | `'columns'` | Layout of overlapping timed events |
| `editable` | `editable` | `boolean` | `true` | Enables direct creation, move, resize, resource change and delete |
| `size` | `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | Density of controls and rows |
| `label` | `label` | `string` | `''` | Accessible region name |

Read-only getters:

| Getter | Description |
| --- | --- |
| `resolvedLocale` | Active locale used for labels and formats |
| `resolvedTimeZone` | Effective IANA display zone |
| `rangeStart` | Inclusive `YYYY-MM-DD` start of the visible range |
| `rangeEnd` | Inclusive `YYYY-MM-DD` end of the visible range |

Methods:

| Method | Description |
| --- | --- |
| `focus(options?)` | Focuses the active grid cell or agenda row |
| `focusEvent(id, options?)` | Focuses an event by id; returns `false` when unavailable |
| `navigate(step)` | Applies `previous`, `next` or `today` as the header controls do |
| `scrollToHour(hour?)` | Scrolls a timed grid to an hour; no-op in agenda/mobile presentation |

View, date and navigation methods update the live presentation state and emit
`lm-change`, like the header controls. Programmatic property assignments never
emit user events; the host may overwrite `view` or `date` at any time.

Events (all bubble and are composed):

| Event | Cancelable | Detail | Description |
| --- | --- | --- | --- |
| `lm-change` | No | `SchedulerRangeChangeDetail` | User changed view, date or visible range |
| `lm-schedule-select` | No | `SchedulerSelectionDetail` | User selected an empty slot range or activated an event |
| `lm-before-schedule-change` | Yes | `SchedulerScheduleChangeDetail` | Before a direct move, resize, resource change or delete; cancel discards the preview |
| `lm-schedule-change` | No | `SchedulerScheduleChangeDetail` | After an accepted direct change; the host applies it to `events` |

`lm-schedule-select` on an empty range starts creation in the host editor; the
scheduler never inserts events itself. `lm-before-schedule-change` cancellation
restores the previous preview, keeps focus and emits no `lm-schedule-change`.

Slots:

| Slot | Description |
| --- | --- |
| `toolbar` | Extra controls placed in the header before navigation |
| `toolbar-end` | Extra controls placed at the end of the header, for example a timezone picker |
| `empty` | Empty-state content when there are no events in the visible range |

The scheduler does not read its model from slotted children.

Parts:

| Part | Description |
| --- | --- |
| `base` | Outer wrapper |
| `header` | Title, navigation, view selector and toolbar row |
| `title` | Visible period title |
| `nav` | Previous, today and next controls |
| `previous` | Previous-period button |
| `today` | Today button |
| `next` | Next-period button |
| `view-selector` | View switcher |
| `toolbar` | Toolbar slot wrapper |
| `toolbar-end` | End toolbar slot wrapper |
| `grid` | Timed/day/week grid surface |
| `time-axis` | Time labels column |
| `day-header` | Day/date column headings |
| `resource-header` | Resource lane headings |
| `resource-lane` | Resource lane body |
| `event` | Rendered event block |
| `slot` | Rendered availability block |
| `current-time` | Current-time marker |
| `agenda` | Semantic agenda list/table |
| `agenda-item` | Agenda event row |
| `status` | Polite live region |
| `empty` | Empty-state wrapper |

CSS custom properties (each falls back to semantic tokens):

| Property | Description |
| --- | --- |
| `--lm-scheduler-hour-height` | Height of one hour row in the timed grid |
| `--lm-scheduler-slot-height` | Minimum height of a slot block |
| `--lm-scheduler-resource-width` | Width of the resource header column |
| `--lm-scheduler-day-min-width` | Minimum width of a day column |
| `--lm-scheduler-gap` | Gap between lanes and columns |
| `--lm-scheduler-bg` | Scheduler background |
| `--lm-scheduler-fg` | Primary text color |
| `--lm-scheduler-muted` | Secondary text and axis labels |
| `--lm-scheduler-border` | Grid and lane borders |
| `--lm-scheduler-today-bg` | Today column highlight |
| `--lm-scheduler-current-time` | Current-time marker color |
| `--lm-scheduler-event-bg` | Default event background |
| `--lm-scheduler-event-fg` | Default event text |
| `--lm-scheduler-event-border` | Event border |
| `--lm-scheduler-slot-bg` | Available slot background |
| `--lm-scheduler-slot-hover-bg` | Hovered/selectable slot background |
| `--lm-scheduler-slot-unavailable-bg` | Unavailable slot background |
| `--lm-scheduler-conflict` | Conflict indicator color |

### `lm-scheduler-resource`

Presentational resource lane. The scheduler composes it from `resources`; it
can also be used standalone.

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `resource` | `SchedulerResource \| null` | `null` | Resource heading and lane metadata |
| `context` | `SchedulerContext \| null` | `null` | Shared view/date/zone layout context |

Slots: default slot for manually composed `lm-scheduler-event` or
`lm-scheduler-slot` children. Parts: `base`, `header`, `title`, `description`,
`lane`. The lane does not emit interaction events; compose it inside
`lm-scheduler` for editing behavior.

### `lm-scheduler-event`

Presentational event block.

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `event` | `SchedulerEvent \| null` | `null` | Event instance to render |
| `context` | `SchedulerContext \| null` | `null` | Shared view/date/zone layout context |
| `selected` | `boolean` | `false` | Visual selected state |

Parts: `base`, `time`, `title`, `description`, `status`, `conflict`,
`recurrence`, `resize-start`, `resize-end`. The block exposes the model status,
locked, conflict and recurrence state through accessible text/icons and
custom states, not color alone.

### `lm-scheduler-slot`

Presentational availability block.

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `slot` | `SchedulerSlot \| null` | `null` | Availability block to render |
| `context` | `SchedulerContext \| null` | `null` | Shared view/date/zone layout context |
| `selected` | `boolean` | `false` | Visual selected state |

Parts: `base`, `label`, `status`.

### Model types

`SchedulerEvent` fields:

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `id` | `string` | required | Stable unique identifier |
| `title` | `string` | required | Primary label |
| `description` | `string` | — | Optional secondary line |
| `start` | `string` | required | ISO instant with offset, or inclusive `YYYY-MM-DD` when all-day |
| `end` | `string` | required | Exclusive ISO instant, or exclusive `YYYY-MM-DD` when all-day |
| `allDay` | `boolean` | `false` | Renders in the all-day band/date cells |
| `resourceId` | `string` | — | Resource lane id; missing/unknown uses the unassigned lane |
| `status` | `'default' \| 'tentative' \| 'confirmed' \| 'cancelled'` | `'default'` | Lifecycle state |
| `tone` | `'neutral' \| 'primary' \| 'success' \| 'warning' \| 'danger'` | `'primary'` | Semantic tone |
| `color` | `string` | — | Optional CSS color override from host data |
| `conflict` | `boolean` | `false` | Host validation flag |
| `locked` | `boolean` | `false` | Blocks direct move, resize, resource change and delete |
| `recurrence` | `SchedulerRecurrence` | — | Host-provided recurrence summary |
| `metadata` | `Readonly<Record<string, unknown>>` | — | Opaque host payload |

`SchedulerResource`: `id` and `label` are required; `description`, `tone`,
`color`, `disabled` and `metadata` are optional. A disabled lane stays visible
but blocks slot selection and event drops.

`SchedulerSlot`: `id`, `start` and `end` are required; `allDay`, `resourceId`,
`status` (`available` or `unavailable`), `label`, `tone`, `color`, `selectable`
and `metadata` are optional. `selectable` defaults to `true` only for available
slots.

`SchedulerRecurrence`: `seriesId` is required; `rule` (RFC 5545 or equivalent)
and `label` are optional metadata. The scheduler never parses or expands rules.

`SchedulerContext`: `view`, `date`, `timeZone`, `hourStart`, `hourEnd`,
`slotDuration`, `snapMinutes`, `editable` and `locale`, used by standalone
presentational children.

Event detail fields are exported as `SchedulerDateRange`,
`SchedulerRangeChangeDetail`, `SchedulerSelectionDetail`,
`SchedulerScheduleChangeDetail`, `SchedulerEventDraft` and
`SchedulerChangeAction`.

## Time zones and DST

- Timed events store absolute instants (`Z` or explicit offset); all-day events
  store floating dates. `timeZone` only changes how the same model is displayed
  and never rewrites event strings.
- Each local day axis follows the real timeline: 23 hours on spring-forward
  days and 25 hours on fall-back days. The skipped hour is absent and the
  repeated hour appears twice.
- Non-existent local times normalize forward to the first valid instant;
  ambiguous repeated times resolve to the first occurrence when creating or
  snapping.
- An empty or invalid `timeZone` falls back to the environment zone and `UTC`
  when unavailable (for example SSR). Set `time-zone` explicitly for
  deterministic SSR output.
- V1 has one display zone. Multiple simultaneous zones are outside the
  contract.

## Recurrence boundary

The host expands recurrence into concrete `events` instances. Each instance may
carry `recurrence: { seriesId, rule?, label? }` as a display summary. The
scheduler renders the indicator and does not expand rules, compute exceptions or
edit an entire series; the host editor owns recurrence controls and
confirmation.

## Validation and conflicts

The scheduler computes only layout overlap geometry (`columns` or `stack`). The
host validates business conflicts, availability limits and permissions before
updating `events`, cancels `lm-before-schedule-change` when needed, and marks
persisted states with `conflict`, `status`, `locked` or `slots[].status`. A
conflict is announced and marked with text/icon, not color alone.

## Composition recipe

Use existing primitives for the event editor instead of a scheduler-owned form:

```html
<lm-drawer label="Edit event">
  <lm-field label="Title" name="title"><lm-input name="title"></lm-input></lm-field>
  <lm-field label="Date" name="date"><lm-date-picker name="date"></lm-date-picker></lm-field>
  <lm-field label="Start" name="start"><lm-time-picker name="start"></lm-time-picker></lm-field>
  <lm-field label="End" name="end"><lm-time-picker name="end"></lm-time-picker></lm-field>
  <lm-field label="Resource" name="resource"><lm-select name="resource"></lm-select></lm-field>
  <lm-field label="All day" name="allDay"><lm-checkbox name="allDay"></lm-checkbox></lm-field>
</lm-drawer>
```

- Open `lm-popover` on desktop or `lm-drawer`/`lm-dialog` on mobile from
  `lm-schedule-select`. Pickers already follow the shared confirmation policy
  (Cancel/Done in sheets, immediate commit in popovers).
- Listen to `lm-before-schedule-change` to veto conflicts or limits and
  `lm-schedule-change` to update and persist `events`; use `conflict`/`status`
  for server or validation feedback.
- Ask for confirmation before discarding dirty editor changes (for example with
  `lm-dialog`).
- Restore focus to the originating slot or event when the editor closes; the
  scheduler exposes `focusEvent(id)` and preserves focus across model refreshes.

## Keyboard and accessibility

- `agenda` is a semantic list/table source of truth with the same events,
  dates, resources, states and actions as the grid. `role="grid"` is used only
  with complete roving focus, row/column headers and keyboard navigation.
- Arrow keys move between slots, days and resource lanes; `Home`/`End` move
  within the current axis; `Enter`/`Space` select an empty range or activate an
  event; `Alt+Arrow` moves the focused event; `Alt+Shift+Arrow` resizes it;
  `Delete`/`Backspace` requests deletion; `Escape` cancels the active gesture or
  selection. RTL mirrors horizontal arrows.
- Every direct operation is available by keyboard and menu, not only by
  pointer drag. Focus stays on the moved event; if it disappears on refresh,
  focus moves to the equivalent slot or agenda row.
- Range/view changes, accepted/rejected moves, resizes, resource changes,
  deletions and conflict states are announced through a polite live region
  with localized messages.
- Status, conflict, recurrence and disabled/locked states include accessible
  text/icons and custom states. `forced-colors` maps them to system colors;
  `prefers-reduced-motion` removes transitions and drag preview easing.
- The agenda/list reflow keeps all actions available in `mobile`. The layout
  uses logical properties for RTL, container queries and `data-viewport`; it
  never forces inaccessible two-dimensional scrolling on touch.
- Copy goes through `msg()` with stable ids and Spanish translations in the
  XLIFF catalog; dates, times, weekdays, offsets and numbers use locale-aware
  `Intl`-based formatting.

## Size and dependencies (planned)

No calendar library will be added to the component aggregate. Once the runtime
ships, pure helpers will live in `@lumbre-ui/components/scheduler/model` and the
public elements in `@lumbre-ui/components/scheduler`, each with a size budget.
Virtualization is not part of v1.

## Related

- [ADR 0015](../adr/0015-scheduler.md)
- [Calendar](./calendar.md)
- [Date picker](./date-picker.md)
- [Date range picker](./date-range-picker.md)
- [Time picker](./time-picker.md)
- [Time zone picker](./timezone-picker.md)
- [Popover](./popover.md)
- [Dialog](./dialog.md)
- [Drawer](./drawer.md)
- [API guidelines](../api-guidelines.md)
- [Accessibility](../accessibility.md)
- [Responsive modes](../responsive.md)
