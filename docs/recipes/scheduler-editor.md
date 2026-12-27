# Scheduler editor recipe

Status: **guide**.

> **Implementation status:** the `<lm-scheduler>` container, resource lanes,
> event/slot pieces, contract types and optional cancelable interaction events
> (`lm-schedule-select`, `lm-schedule-open` and `lm-schedule-change`) are
> published (see [Scheduler](../components/scheduler.md)). The editor flow below
> is the supported host-side composition for popover, drawer and dialog
> overlays; `lm-scheduler` never owns or persists the editor or model itself.

[`lm-scheduler`](../components/scheduler.md) renders the controlled schedule and
emits cancelable interaction requests. It does not own an editor, a form model
or persistence. This recipe composes the scheduler with `lm-popover`,
`lm-drawer` or `lm-dialog`, the date/time/time zone pickers and native
validation in the host.

## 1. When to use the recipe

Use this recipe when a person creates an event from a range or slot, opens an
existing event, or moves/resizes an event and the host must validate overlaps,
working hours, availability or business limits before saving.

- Use **`lm-popover`** for quick edits of a single field or a compact desktop
  form anchored to the scheduler; its `presentation="auto"` becomes a sheet on
  mobile.
- Use **`lm-drawer`** (`placement="end"` or a bottom sheet with
  `placement="bottom"`) for a side/bottom form with more fields and room for
  context.
- Use **`lm-dialog layout="task"`** for a complete create/edit form: it is a
  large surface on desktop and fullscreen on mobile, with a focus trap and
  Escape handling.
- Use **`lm-dialog layout="dialog"`** only for the discard-changes decision, not
  for the editing form itself.

All three overlays receive the same host draft, validation and focus rules; the
scheduler contract is unchanged.

## 2. One source of truth

Keep the model and the draft in the host. The scheduler never mutates arrays or
objects passed as `events`, `resources` or `slots`.

```ts
import {
  addSchedulerDays,
  localDateTimeToInstant,
  type SchedulerChangeDetail,
  type SchedulerEvent,
} from '@lumbre-ui/components/scheduler';

type EventDraft = {
  id?: string;
  title: string;
  startDate: string; // YYYY-MM-DD in the editor time zone
  startTime: string; // HH:mm
  endDate: string;
  endTime: string;
  allDay: boolean;
  resourceId: string;
  timeZone: string; // IANA zone used to interpret date + time
  status: SchedulerEvent['status'];
  tone: SchedulerEvent['tone'];
};

let events: SchedulerEvent[] = [];
let resources = [
  { id: 'room-a', title: 'Room A' },
  { id: 'room-b', title: 'Room B' },
];
let draft: EventDraft | null = null;
let dirty = false;
```

Convert the draft to absolute ISO instants when saving. The scheduler receives
the same instant model regardless of the active view time zone:

```ts
type DraftConversion = { event: SchedulerEvent } | { error: string };

function draftToEvent(value: EventDraft): DraftConversion {
  const allDay = value.allDay;
  const base = {
    title: value.title.trim(),
    allDay,
    resourceId: value.resourceId || undefined,
    status: value.status ?? 'confirmed',
    tone: value.tone ?? 'primary',
  };

  if (allDay) {
    return {
      event: {
        ...base,
        id: value.id ?? crypto.randomUUID(),
        start: value.startDate,
        end: addSchedulerDays(value.endDate || value.startDate, 1), // store exclusive end
      },
    };
  }

  const start = localDateTimeToInstant(value.startDate, value.startTime, value.timeZone);
  const end = localDateTimeToInstant(value.endDate, value.endTime, value.timeZone);
  if (!start || !end) {
    return { error: 'That local time is skipped by a daylight-saving change.' };
  }

  return {
    event: {
      ...base,
      id: value.id ?? crypto.randomUUID(),
      start,
      end,
    },
  };
}
```

`localDateTimeToInstant` resolves the wall-clock date/time in the selected IANA
zone with `Intl` and returns an absolute ISO instant or `null` when the local
time is skipped by a spring-forward transition; repeated fall-back times use the
earlier occurrence. `draftToEvent` turns a `null` result into a validation error
instead of saving an invalid event. For all-day events `end` is exclusive, so a
one-day event ending on the same date is stored as the next calendar date.

Recurrence is also host-owned. If the editor exposes a repeat rule, store the
rule or series id in `metadata`, expand instances in the host, and apply the
saved change according to the host's scope (this occurrence, this and future,
or the whole series). `lm-scheduler` never parses or expands `RRULE`.

## 3. Form markup with the pickers

Compose `lm-input`, `lm-date-picker`, `lm-time-picker`,
`lm-timezone-picker`, `lm-select`, `lm-checkbox` and `lm-field` inside the
chosen overlay:

```html
<lm-dialog id="event-editor" layout="task" label="Edit event">
  <form id="event-form">
    <lm-input label="Title" name="title" required></lm-input>

    <lm-checkbox id="all-day" label="All day"></lm-checkbox>

    <lm-date-picker label="Start date" name="start-date" required></lm-date-picker>
    <lm-time-picker label="Start time" name="start-time" value="09:00" step="15"></lm-time-picker>

    <lm-date-picker label="End date" name="end-date" required></lm-date-picker>
    <lm-time-picker label="End time" name="end-time" value="10:00" step="15"></lm-time-picker>

    <lm-timezone-picker
      label="Event time zone"
      name="time-zone"
      value="Europe/Madrid"
    ></lm-timezone-picker>

    <lm-select label="Resource" name="resource">
      <lm-option value="room-a">Room A</lm-option>
      <lm-option value="room-b">Room B</lm-option>
    </lm-select>

    <lm-select label="Status" name="status" value="confirmed">
      <lm-option value="confirmed">Confirmed</lm-option>
      <lm-option value="tentative">Tentative</lm-option>
      <lm-option value="cancelled">Cancelled</lm-option>
    </lm-select>

    <lm-select label="Tone" name="tone" value="primary">
      <lm-option value="neutral">Neutral</lm-option>
      <lm-option value="primary">Primary</lm-option>
      <lm-option value="success">Success</lm-option>
      <lm-option value="warning">Warning</lm-option>
      <lm-option value="danger">Danger</lm-option>
    </lm-select>

    <lm-alert id="form-error" tone="danger" hidden></lm-alert>
  </form>

  <lm-button slot="footer" variant="ghost" data-action="cancel">Cancel</lm-button>
  <lm-button slot="footer" data-action="save">Save</lm-button>
</lm-dialog>
```

The editor time zone is explicit: a user can enter `09:00` in the event's
zone while the scheduler displays the week in another `time-zone`. Both views
then show the same instant. For all-day events, disable or hide the time
pickers and submit date-only `YYYY-MM-DD` values with an exclusive end date.

## 4. Opening the editor

Listen to the cancelable scheduler events on an `interactive` scheduler.
`lm-schedule-select` handles clicks, taps, empty-grid point selection and
`Space`; `lm-schedule-open` handles `Enter`, double-click or an explicit open
action; pointer/touch drags for move, resize, resource change and drag-create
and the `Alt+Arrow` / `Alt+Shift+Arrow` keyboard equivalents emit
`lm-schedule-change`. All three events carry `source` (`pointer`, `touch`,
`keyboard` or `api`) and are cancelable; `Escape` or `pointercancel` cancels an
active preview without emitting a change.

```ts
const scheduler = document.querySelector('lm-scheduler');
const editor = document.querySelector('#event-editor');

scheduler.addEventListener('lm-schedule-select', (event) => {
  const detail = event.detail;
  if (detail.target === 'event') {
    openEditor(eventToDraft(detail.event));
  } else if (detail.target === 'slot') {
    openEditor(slotToDraft(detail.slot));
  } else {
    openEditor(rangeToDraft(detail.range, detail.resourceId));
  }
});

scheduler.addEventListener('lm-schedule-open', (event) => {
  const detail = event.detail;
  if (detail.target === 'event') openEditor(eventToDraft(detail.event));
  else if (detail.target === 'slot') openEditor(slotToDraft(detail.slot));
  else openEditor(rangeToDraft(detail.range, detail.resourceId));
});

scheduler.addEventListener('lm-schedule-change', (event) => {
  const detail: SchedulerChangeDetail = event.detail;
  const error = validateProposal(events, detail);
  if (error) {
    event.preventDefault();
    announceError(error);
    return;
  }
  events = applyProposal(events, detail);
  scheduler.events = events;
});
```

The host owns the editor presentation and the validation result. Calling
`event.preventDefault()` on `lm-schedule-change` tells the scheduler to revert
its drag/resize preview; the scheduler announces the rejection through its live
region. Show the human-readable reason in the editor/form or with `lm-toast`.

## 5. Host validation

Validation runs synchronously before the model changes. Keep domain rules in
the host and reuse them for pointer, touch and keyboard proposals:

```ts
function validateProposal(current: SchedulerEvent[], detail: SchedulerChangeDetail): string | null {
  const next = detail.next;
  if (Date.parse(next.end) <= Date.parse(next.start)) {
    return 'The end must be after the start.';
  }
  if (detail.event && next.allDay !== Boolean(detail.event.allDay)) {
    return 'All-day state cannot be changed by dragging.';
  }

  const overlaps = current.some(
    (item) =>
      item.id !== detail.event?.id &&
      item.resourceId === next.resourceId &&
      item.allDay === next.allDay &&
      Date.parse(item.start) < Date.parse(next.end) &&
      Date.parse(next.start) < Date.parse(item.end),
  );
  if (overlaps) return 'That time overlaps another event in this resource.';
  if (!isWithinWorkingHours(next)) return 'Choose a time inside working hours.';
  return null;
}
```

Validation errors must be shown with text and programmatic state
(`lm-field` error or `lm-alert`), not color alone. Add a live announcement and
keep focus on the edited field or the original event after rejection.

## 6. Confirm, cancel and discard

The Save action validates the draft, converts it to the model shape, writes a
new `events` array and closes the overlay. Cancel closes without mutation when
the form is clean.

```ts
async function saveDraft() {
  const value = readDraft();
  const converted = draftToEvent(value);
  if ('error' in converted) {
    showFormError(converted.error); // marks fields invalid and sets error-message
    return;
  }
  const nextEvent = converted.event;
  const error = validateDraft(nextEvent, events, draft?.id);
  if (error) {
    showFormError(error); // marks fields invalid and sets error-message
    return;
  }

  events = draft?.id
    ? events.map((item) => (item.id === draft?.id ? nextEvent : item))
    : [...events, nextEvent];

  scheduler.events = events;
  closeEditor();
  scheduler.focusEvent(nextEvent.id);
}
```

When the form is dirty, close requests must be confirmed. `lm-dialog` and
`lm-drawer` emit a cancelable `lm-before-close` (reason `escape`, `backdrop`,
`close` or `api`). Prevent it and open a centered decision dialog:

```html
<lm-dialog id="discard-dialog" layout="dialog" label="Discard changes?">
  <p>Your changes to this event have not been saved.</p>
  <lm-button slot="footer" variant="ghost" data-action="keep">Keep editing</lm-button>
  <lm-button slot="footer" tone="danger" data-action="discard">Discard</lm-button>
</lm-dialog>
```

```ts
editor.addEventListener('lm-before-close', (event) => {
  if (!dirty || closingAfterConfirm) return;
  event.preventDefault();
  discardDialog.show();
});

discardDialog.addEventListener('lm-before-close', ...); // normal overlay semantics
```

Keep editing returns to the editor and restores its triggering field/button;
Discard closes the editor without mutating the model. After either path, call
`scheduler.focusEvent(eventId)` or `scheduler.focusSlot(slotId)` so focus returns
to the equivalent item after the scheduler re-renders. For quick edits in a
popover, use the popover's `lm-open`/`lm-close` events and the same focus
restoration rule.

## 7. Mobile, RTL and accessibility

- Use the overlay's own adaptive presentation (`lm-popover` `auto` → sheet on
  mobile, `lm-dialog layout="task"` → fullscreen) instead of a `mobile` prop.
- Keep all actions available by keyboard: selection uses `Space`, opening uses
  `Enter`, move uses `Alt+ArrowUp/Down` on a focused timed event (with
  `Alt+ArrowLeft/Right` changing resource lane when multiple lanes exist or the
  day otherwise), and resize uses `Alt+Shift+ArrowUp/Left` for the start edge
  and `Alt+Shift+ArrowDown/Right` for the end edge. All-day events move or
  resize by date. Dragging is never the only path to move, resize or change
  resource; the scheduler announces accepted/rejected proposals and restores
  focus by event or slot id.
- Every picker keeps its own accessible name, keyboard model and
  `lm-change`/`lm-open`/`lm-close` events; wire their values into the host draft
  rather than reading shadow DOM internals.
- Overlays trap focus while modal, close with `Escape`, restore focus to their
  opener and label themselves with a visible heading or `label`.
- Keep layout in logical properties so toolbar, lanes and forms mirror in RTL;
  verify `forced-colors`, `prefers-reduced-motion` and text zoom.
- The scheduler's agenda view remains the semantic alternative to the grid, so
  the same events, selection and edit actions can be verified without pointer
  interaction. Interactive grid items use one roving tab stop, labeled day/lane
  lists, touch-friendly pointers and `Escape`/`pointercancel` cancellation.
- Verify `forced-colors`, `prefers-reduced-motion` and RTL with the same
  keyboard-only flow: horizontal `Alt+Arrow` movement mirrors in RTL and
  selection previews remain visible through system highlight colors.

## Related

- [Scheduler](../components/scheduler.md)
- [Scheduler resource](../components/scheduler-resource.md)
- [Scheduler event](../components/scheduler-event.md)
- [Scheduler slot](../components/scheduler-slot.md)
- [Date picker](../components/date-picker.md)
- [Time picker](../components/time-picker.md)
- [Time zone picker](../components/timezone-picker.md)
- [Popover](../components/popover.md)
- [Drawer](../components/drawer.md)
- [Dialog](../components/dialog.md)
- [Form controls](../form-controls.md)
- [Accessibility](../accessibility.md)
