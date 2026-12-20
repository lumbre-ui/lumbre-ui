# Scheduler slot

Status: **experimental**.

> **Implementation status:** the `<lm-scheduler-slot>` element and its
> `@lumbre-ui/components/scheduler-slot` entry are deferred to later phases.
> The shared contract types are available now from
> `@lumbre-ui/components/scheduler`; the markup and API below describe the
> target element.

`<lm-scheduler-slot>` is the presentational availability or booking piece of
the [`lm-scheduler`](./scheduler.md) family. It renders one controlled
`SchedulerSlot` range with its availability state. `lm-scheduler` composes it
for bookable slots; use it directly in custom compositions when the same visual
and accessible contract is needed.

## Installation

```ts
import type { SchedulerSlot } from '@lumbre-ui/components/scheduler';
```

The individual `@lumbre-ui/components/scheduler-slot` element entry is not
published yet and is deferred to later phases.

## Examples

```html
<lm-scheduler-slot id="booking"></lm-scheduler-slot>

<script>
  const booking = document.querySelector('#booking');
  booking.slot = {
    id: 'booking-1',
    start: '2026-12-20T10:00:00Z',
    end: '2026-12-20T10:30:00Z',
    resourceId: 'room-a',
    status: 'available',
    title: 'Open booking',
  };
</script>
```

Custom label content:

```html
<lm-scheduler-slot id="blocked">
  <span slot="default">Maintenance window</span>
</lm-scheduler-slot>
```

## API

### Attributes and properties

| Property | Type                    | Default | Description                      |
| -------- | ----------------------- | ------- | -------------------------------- |
| `slot`   | `SchedulerSlot \| null` | `null`  | Controlled slot object to render |

`slot` is a JavaScript property, not a reflected attribute, because it is a
structured `SchedulerSlot` object. The object is read-only to the element. The
fields are documented in the [scheduler model contract](./scheduler.md#model-contract).

### Slots

| Slot    | Description                                                |
| ------- | ---------------------------------------------------------- |
| default | Slot label content; wins over `slot.title` for custom text |

### Parts

`base`, `label`, `status`.

### CSS custom properties

| Property                          | Description             |
| --------------------------------- | ----------------------- |
| `--lm-scheduler-bg`               | Slot background         |
| `--lm-scheduler-fg`               | Slot text color         |
| `--lm-scheduler-slot-bg`          | Slot surface background |
| `--lm-scheduler-slot-available`   | Available accent        |
| `--lm-scheduler-slot-unavailable` | Unavailable accent      |
| `--lm-scheduler-slot-pending`     | Pending accent          |
| `--lm-scheduler-border`           | Slot border color       |

### Events

None. Selection and booking are requested through
[`lm-scheduler`](./scheduler.md) (`lm-schedule-select` / `lm-schedule-open`).

## Accessibility

- The slot exposes a localized accessible name composed from its title or
  status plus its start/end time and resource, formatted in the active locale
  and view time zone.
- Availability status is conveyed by text and an accessible state, not by color
  alone. `tone`/`color` are visual sorting hints only.
- In interactive schedulers, slots participate in the roving keyboard model and
  emit the same cancelable details as pointer/touch interaction.
- Slots use logical properties, wrap within narrow containers, respect
  `prefers-reduced-motion` (no required animation) and remain distinguishable
  under `forced-colors` through borders and labels.

## Related

- [Scheduler](./scheduler.md)
- [Scheduler resource](./scheduler-resource.md)
- [Scheduler event](./scheduler-event.md)
- [Scheduler editor recipe](../recipes/scheduler-editor.md)
- [Accessibility](../accessibility.md)
