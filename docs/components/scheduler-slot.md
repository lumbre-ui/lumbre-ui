# Scheduler slot

Status: **experimental**.

> **Implementation status:** this phase publishes the
> `<lm-scheduler-slot>` element and its
> `@lumbre-ui/components/scheduler-slot` entry. The scheduler composes it for
> controlled availability and booking slots; the element is also available for
> custom compositions.

`<lm-scheduler-slot>` is the presentational availability or booking piece of
the [`lm-scheduler`](./scheduler.md) family. It renders one controlled
`SchedulerSlot` range with its availability state. `lm-scheduler` composes it
for bookable slots; use it directly in custom compositions when the same visual
and accessible contract is needed.

## Installation

```ts
import '@lumbre-ui/components/scheduler-slot';
import type { SchedulerSlot } from '@lumbre-ui/components/scheduler';
```

Importing the element entry registers `<lm-scheduler-slot>`; importing
`@lumbre-ui/components/scheduler` also registers it together with the scheduler
and the other pieces.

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
  <span>Maintenance window</span>
</lm-scheduler-slot>
```

## API

### Attributes and properties

| Property   | Attribute   | Type                    | Default | Description                                            |
| ---------- | ----------- | ----------------------- | ------- | ------------------------------------------------------ |
| `slot`     | —           | `SchedulerSlot \| null` | `null`  | Controlled slot object to render                       |
| `selected` | `selected`  | `boolean`               | `false` | Reflects selection styling and `aria-current` state    |
| `locale`   | `locale`    | `string`                | active  | BCP 47 locale override for the time and status summary |
| `timeZone` | `time-zone` | `string`                | system  | IANA display time zone for the time summary            |
| `cues`     | `cues`      | `boolean`               | `false` | Adds a non-color pattern cue paired with the slot tone |

`slot` is a JavaScript property, not a reflected attribute, because it is a
structured `SchedulerSlot` object. The object is read-only to the element. The
fields are documented in the [scheduler model contract](./scheduler.md#model-contract).
Availability defaults to `available`; `unavailable` and `pending` get distinct
border styles, glyphs and localized status text so state never relies on color
alone. `tone` defaults to a tone derived from the availability state and `color`
overrides the accent. The time summary uses `locale`/`timeZone` when provided
and falls back to the active locale and system zone.

### Slots

| Slot    | Description                                                |
| ------- | ---------------------------------------------------------- |
| default | Slot label content; wins over `slot.title` for custom text |

### Parts

`base`, `label`, `status`.

### CSS custom properties

| Property                          | Description             |
| --------------------------------- | ----------------------- |
| `--lm-scheduler-fg`               | Slot text color         |
| `--lm-scheduler-slot-bg`          | Slot surface background |
| `--lm-scheduler-slot-available`   | Available accent        |
| `--lm-scheduler-slot-unavailable` | Unavailable accent      |
| `--lm-scheduler-slot-pending`     | Pending accent          |

### Events

None. Selection and booking are requested through
[`lm-scheduler`](./scheduler.md) (`lm-schedule-select` / `lm-schedule-open`).

## Accessibility

- The slot exposes a localized accessible name composed from its title or
  status plus its start/end time and resource, formatted in the active locale
  and view time zone.
- Availability status is conveyed by text and an accessible state, not by color
  alone. `tone`/`color` are visual sorting hints only.
- In interactive schedulers, slots participate in the roving keyboard model:
  `Space` selects, `Enter` requests the editor and pointer/touch click or tap
  selects. The slot host reflects selection through `selected`,
  `data-selected="true"` and `aria-current="true"` inside the piece; selection
  is local state and never changes the controlled slot object.
- Interactive scheduler grid and slot regions use `touch-action: none` so touch
  taps and drags remain controllable; taps still select slots.
- Slots use logical properties, wrap within narrow containers, respect
  `prefers-reduced-motion` (no required animation) and remain distinguishable
  under `forced-colors` through borders and labels.

## Related

- [Scheduler](./scheduler.md)
- [Scheduler resource](./scheduler-resource.md)
- [Scheduler event](./scheduler-event.md)
- [Scheduler editor recipe](../recipes/scheduler-editor.md)
- [Accessibility](../accessibility.md)
