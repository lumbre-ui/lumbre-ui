# Scheduler resource

Status: **experimental**.

> **Implementation status:** this phase publishes the
> `<lm-scheduler-resource>` element and its
> `@lumbre-ui/components/scheduler-resource` entry. The scheduler composes it
> for each declared resource lane and for an unassigned lane when needed; the
> element is also available for custom compositions.

`<lm-scheduler-resource>` is the presentational lane piece of the
[`lm-scheduler`](./scheduler.md) family. It renders one controlled
`SchedulerResource` heading and exposes the lane body through the default slot.
`lm-scheduler` composes it for each resource in `resources`; use it directly
when building a custom scheduler surface with the same contract.

## Installation

```ts
import '@lumbre-ui/components/scheduler-resource';
import type { SchedulerResource } from '@lumbre-ui/components/scheduler';
```

Importing the element entry registers `<lm-scheduler-resource>`; importing
`@lumbre-ui/components/scheduler` also registers it together with the scheduler
and the other pieces.

## Examples

```html
<lm-scheduler-resource id="room">
  <p>Lane content supplied by a custom scheduler.</p>
</lm-scheduler-resource>

<script>
  const room = document.querySelector('#room');
  room.resource = {
    id: 'room-a',
    title: 'Room A',
    subtitle: 'Second floor',
    tone: 'neutral',
    metadata: { capacity: 4 },
  };
</script>
```

Custom heading content:

```html
<lm-scheduler-resource id="team">
  <h3 slot="header">Support team</h3>
  <p>Lane content</p>
</lm-scheduler-resource>
```

## API

### Attributes and properties

| Property   | Attribute | Type                        | Default | Description                                                |
| ---------- | --------- | --------------------------- | ------- | ---------------------------------------------------------- |
| `resource` | —         | `SchedulerResource \| null` | `null`  | Controlled resource object to render                       |
| `cues`     | `cues`    | `boolean`                   | `false` | Adds a non-color pattern cue paired with the resource tone |

`resource` is a JavaScript property, not a reflected attribute, because it is a
structured `SchedulerResource` object. The object is read-only to the element.
The fields are documented in the [scheduler model contract](./scheduler.md#model-contract).
When `resource` is `null`, the heading falls back to a localized `Resource`
label and the tone falls back to `neutral`. `tone` and `color` are supplemental:
`cues` adds a non-color pattern, and the heading and status text remain
readable without color.

### Slots

| Slot     | Description                                                   |
| -------- | ------------------------------------------------------------- |
| default  | Lane body content                                             |
| `header` | Lane heading content; wins over `resource.title` and subtitle |

### Parts

`base`, `header`, `title`, `subtitle`, `body`.

### CSS custom properties

| Property                            | Description                                      |
| ----------------------------------- | ------------------------------------------------ |
| `--lm-scheduler-bg`                 | Lane background                                  |
| `--lm-scheduler-fg`                 | Primary text color                               |
| `--lm-scheduler-muted`              | Subtitle and secondary text                      |
| `--lm-scheduler-border`             | Lane border color                                |
| `--lm-scheduler-resource-width`     | Minimum lane width in horizontal scheduler views |
| `--lm-scheduler-lane-header-height` | Minimum heading row height inside `lm-scheduler` |

### Events

None. Selection, editing and validation are coordinated by
[`lm-scheduler`](./scheduler.md).

## Accessibility

- The lane is exposed as a labeled group/region whose name comes from the
  resource title or the `header` slot (falling back to a localized label).
- Headings use the level appropriate to the surrounding document; custom
  `header` content should keep the page heading hierarchy intact.
- The subtitle is supplementary text, not the accessible name.
- `tone` and `color` are never the only signal: the title and status cues remain
  readable without color, and `forced-colors` keeps lane boundaries visible.
- Logical properties mirror start/end lanes in RTL and lane width degrades in
  narrow containers without forcing page overflow.

## Related

- [Scheduler](./scheduler.md)
- [Scheduler event](./scheduler-event.md)
- [Scheduler slot](./scheduler-slot.md)
- [Scheduler editor recipe](../recipes/scheduler-editor.md)
- [Accessibility](../accessibility.md)
