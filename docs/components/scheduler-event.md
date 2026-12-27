# Scheduler event

Status: **experimental**.

> **Implementation status:** this phase publishes the
> `<lm-scheduler-event>` element and its
> `@lumbre-ui/components/scheduler-event` entry. The scheduler composes it for
> timed, all-day and month events; the element is also available for custom
> compositions.

`<lm-scheduler-event>` is the presentational event piece of the
[`lm-scheduler`](./scheduler.md) family. It renders one controlled
`SchedulerEvent` with its title, localized time summary, status cue and
tone/color treatment. `lm-scheduler` composes it for timed and all-day events;
use it directly in custom compositions when the same visual and accessible
contract is needed.

## Installation

```ts
import '@lumbre-ui/components/scheduler-event';
import type { SchedulerEvent } from '@lumbre-ui/components/scheduler';
```

Importing the element entry registers `<lm-scheduler-event>`; importing
`@lumbre-ui/components/scheduler` also registers it together with the scheduler
and the other pieces.

## Examples

```html
<lm-scheduler-event id="consultation"></lm-scheduler-event>

<script>
  const consultation = document.querySelector('#consultation');
  consultation.event = {
    id: 'consultation-1',
    title: 'Consultation',
    start: '2026-12-20T09:00:00Z',
    end: '2026-12-20T09:45:00Z',
    resourceId: 'room-a',
    status: 'confirmed',
    tone: 'primary',
    metadata: { customerId: 'c-42' },
  };
</script>
```

Custom event content:

```html
<lm-scheduler-event id="conference">
  <strong>Annual conference</strong>
  <span>All day · Room B</span>
</lm-scheduler-event>
```

## API

### Attributes and properties

| Property          | Attribute          | Type                     | Default | Description                                             |
| ----------------- | ------------------ | ------------------------ | ------- | ------------------------------------------------------- |
| `event`           | —                  | `SchedulerEvent \| null` | `null`  | Controlled event object to render                       |
| `selected`        | `selected`         | `boolean`                | `false` | Reflects selection styling and `aria-current` state     |
| `interactive`     | `interactive`      | `boolean`                | `false` | Renders optional start/end resize handles               |
| `locale`          | `locale`           | `string`                 | active  | BCP 47 locale override for the time and status summary  |
| `timeZone`        | `time-zone`        | `string`                 | system  | IANA display time zone for the time summary             |
| `cues`            | `cues`             | `boolean`                | `false` | Adds a non-color pattern cue paired with the event tone |
| `continuesBefore` | `continues-before` | `boolean`                | `false` | Marks a segment continued from an earlier day           |
| `continuesAfter`  | `continues-after`  | `boolean`                | `false` | Marks a segment that continues into a later day         |

`event` is a JavaScript property, not a reflected attribute, because it is a
structured `SchedulerEvent` object. The object is read-only to the element. The
fields are documented in the [scheduler model contract](./scheduler.md#model-contract).
The time summary uses `locale`/`timeZone` when provided and falls back to the
active locale and system zone. An all-day event summarizes as the localized
`All day` label. Status is always carried by a visible glyph, localized status
text and the accessible name; `cues` adds an opt-in non-color tone pattern.
Continuation flags mark segments of multi-day/all-day spans.

### Slots

| Slot    | Description                                                    |
| ------- | -------------------------------------------------------------- |
| default | Custom event content; wins over `event.title` for visible copy |

### Parts

`base`, `title`, `time`, `status`, `meta`, `handle-start`, `handle-end`.

The `handle-start` and `handle-end` parts are decorative (`aria-hidden="true"`)
resize affordances rendered only when `interactive` is set. They carry
`data-scheduler-handle="start|end"` for pointer targeting; `lm-scheduler` owns
the drag gesture, snapping, preview and cancelable proposal. Keyboard users
resize a focused event from `lm-scheduler` without focusing the handles.

### CSS custom properties

| Property                            | Description                                 |
| ----------------------------------- | ------------------------------------------- |
| `--lm-scheduler-event-bg`           | Event background                            |
| `--lm-scheduler-event-fg`           | Event text color                            |
| `--lm-scheduler-event-border`       | Event border color                          |
| `--lm-scheduler-event-radius`       | Event corner radius                         |
| `--lm-scheduler-event-stack-offset` | Offset used by the `stack` overlap strategy |

### Events

None. `lm-scheduler` handles selection, move, resize, resource change and open
requests and emits their cancelable details. `selected` and `data-selected`
reflect selection state supplied by the scheduler or a custom host; the event
piece itself never mutates its controlled `event` object.

## Accessibility

- The accessible name combines the event title, localized time/date range,
  status, all-day marker and resource when available.
- `status` and the built-in status cue convey state without relying on color;
  `tone`/`color` are supplemental. Selected state is exposed programmatically
  (`selected`, `data-selected` and `aria-current="true"`), and all-day events
  remain identifiable in the semantic agenda alternative.
- Interactive resize handles stay out of the accessibility tree; the equivalent
  keyboard actions live on `lm-scheduler`.
- Event content must stay readable at 200% zoom and in narrow containers;
  titles wrap or truncate with an accessible full name, not by clipping meaning.
- Logical properties mirror in RTL, `prefers-reduced-motion` removes
  non-essential motion, and `forced-colors` maps the event surface, borders and
  selected state to system colors with visible focus.

## Related

- [Scheduler](./scheduler.md)
- [Scheduler resource](./scheduler-resource.md)
- [Scheduler slot](./scheduler-slot.md)
- [Scheduler editor recipe](../recipes/scheduler-editor.md)
- [Accessibility](../accessibility.md)
