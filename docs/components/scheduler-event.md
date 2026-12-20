# Scheduler event

Status: **experimental**.

> **Implementation status:** the `<lm-scheduler-event>` element and its
> `@lumbre-ui/components/scheduler-event` entry are deferred to later phases.
> The shared contract types are available now from
> `@lumbre-ui/components/scheduler`; the markup and API below describe the
> target element.

`<lm-scheduler-event>` is the presentational event piece of the
[`lm-scheduler`](./scheduler.md) family. It renders one controlled
`SchedulerEvent` with its title, localized time summary, status cue and
tone/color treatment. `lm-scheduler` composes it for timed and all-day events;
use it directly in custom compositions when the same visual and accessible
contract is needed.

## Installation

```ts
import type { SchedulerEvent } from '@lumbre-ui/components/scheduler';
```

The individual `@lumbre-ui/components/scheduler-event` element entry is not
published yet and is deferred to later phases.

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

| Property   | Type                     | Default | Description                          |
| ---------- | ------------------------ | ------- | ------------------------------------ |
| `event`    | `SchedulerEvent \| null` | `null`  | Controlled event object to render    |
| `selected` | `boolean`                | `false` | Reflects selection styling and state |

`event` is a JavaScript property, not a reflected attribute, because it is a
structured `SchedulerEvent` object. The object is read-only to the element. The
fields are documented in the [scheduler model contract](./scheduler.md#model-contract).

### Slots

| Slot    | Description                                                    |
| ------- | -------------------------------------------------------------- |
| default | Custom event content; wins over `event.title` for visible copy |

### Parts

`base`, `title`, `time`, `status`, `meta`.

### CSS custom properties

| Property                            | Description                                 |
| ----------------------------------- | ------------------------------------------- |
| `--lm-scheduler-event-bg`           | Event background                            |
| `--lm-scheduler-event-fg`           | Event text color                            |
| `--lm-scheduler-event-border`       | Event border color                          |
| `--lm-scheduler-event-radius`       | Event corner radius                         |
| `--lm-scheduler-event-stack-offset` | Offset used by the `stack` overlap strategy |
| `--lm-scheduler-selection-bg`       | Selected event treatment fallback           |

### Events

None. `lm-scheduler` handles selection, move, resize, resource change and open
requests and emits their details.

## Accessibility

- The accessible name combines the event title, localized time/date range,
  status, all-day marker and resource when available.
- `status` and the built-in status cue convey state without relying on color;
  `tone`/`color` are supplemental. Selected state is exposed programmatically,
  and all-day events remain identifiable in the semantic agenda alternative.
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
