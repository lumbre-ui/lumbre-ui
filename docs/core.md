# Core

Status: **normative** for components and apps.

`@lumbre-ui/core` contains the base element, controllers and shared utilities. It has no visual components.

## Object naming

The suffix tells which lifecycle contract an object follows:

| Suffix        | Contract                                   | Lifecycle                                                                                                                       |
| ------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `*Controller` | Implements Lit's `ReactiveController`      | Registers with `host.addController(this)`, receives host hooks and may call `host.requestUpdate()`                              |
| `*State`      | Pure state machine                         | No DOM, listeners or timers; transitions through explicit methods; implements `State<T>`                                        |
| `*Gesture`    | Transient user interaction                 | Implements `Gesture` with `active` and `destroy()`; adds document listeners on start and removes them on end, cancel or destroy |
| `*Watcher`    | Passive subscription to an external source | Implements `Watcher` with `destroy()` and optional `refresh()`; no start/end lifecycle                                          |

Stateless calculations keep their domain noun without a suffix (`Snapping`, `resolveSnap`).

`DropzoneWatcher` follows the same contract even though it normalizes and
validates the external drag and paste payloads it observes.

## Base element

```lit
import { LumbreElement } from '@lumbre-ui/core';

export class LmExample extends LumbreElement {
  protected render() {
    return html`<slot></slot>`;
  }
}
```

## Registration

```ts
import { defineElement } from '@lumbre-ui/core';

defineElement('lm-example', LmExample);
```

`defineElement()` is idempotent and SSR-safe.

## Events

```ts
import { emit } from '@lumbre-ui/core';

emit(this, 'lm-open', { presentation: 'sheet' });
```

Events bubble, are composed and carry a typed `detail`. `LumbreElement` exposes the same helper as `this.emit(...)`.

## ViewportController

Reads the closest `data-viewport` and observes changes. If no attribute exists, it resolves from the window width.

```ts
private viewport = new ViewportController(this, { reflect: true });
```

- `current`: `desktop | tablet | mobile`.
- `mode`: `auto | desktop | tablet | mobile`.
- `subscribe(listener)`: called when the mode changes.
- `reflect`: writes `data-viewport` to the host for shadow CSS.

See [Responsive](./responsive.md).

## PresentationController

Chooses between an anchored popover and a modal sheet.

```ts
private viewport = new ViewportController(this);
private presentation = new PresentationController(this, {
  viewport: this.viewport,
});
```

Resolution:

1. explicit `presentation` (`popover` or `sheet`);
2. mobile mode → `sheet`;
3. otherwise → `popover`.

Set `sheetMinWidth` to opt into a local container breakpoint: below that width the
presentation becomes a sheet even outside mobile mode. The effective value is
reflected as `data-presentation` on the host. `setPresentation()` changes the
explicit request.

## FormControlController

See [Form controls](./form-controls.md).

## FormFieldController

Owns the label, help, error, ids and ARIA wiring shared by form fields. It does
not render by itself.

```ts
import { FormFieldController, renderFormField } from '@lumbre-ui/core';

private field = new FormFieldController(this, {
  idPrefix: 'lm-rating',
  isInvalid: () => this.required && !this.value,
  validationMessage: () => this.validityMessage,
});
```

- `id`, `labelId`, `helpId`, `errorId`: generated, stable ids.
- `invalid`: `host.invalid` or `touched` plus the control-specific `isInvalid`.
- `errorText`: `error-message`, then the validation message, then a fallback.
- `helpVisible` and `describedBy`: help/error precedence for `aria-describedby`.
- `markTouched()` and `reset()`: validation lifecycle.
- `handleHelpSlot`: tracks slotted help content.

`renderFormField({ field, control, inline, disabled })` renders the standard field
structure: label, control, help/error and a visually hidden `role="status"`.
Use `inline` when the label sits beside the control (checkbox, switch). Use
`disabled` to add the disabled class to the inline control wrapper; the default
`LumbreFormControl` render passes it automatically.

```lit
protected render() {
  return renderFormField({
    field: this.field,
    control: html`<input
      id=${this.field.id}
      aria-invalid=${this.field.invalid ? 'true' : nothing}
      aria-describedby=${this.field.describedBy || nothing}
      ?required=${this.field.required}
    />`,
  });
}
```

The control is responsible for `aria-invalid`, `aria-describedby` and the
programmatic `required` state; the asterisk is only the visual cue.

`formFieldStyles` provides the shared `.field`, `.label`, `.required`, `.help`
and visually hidden `.live` styles. Add it to the component styles:

```ts
static styles = [formFieldStyles, myControlStyles];
```

Custom controls that need a different structure can use the controller getters
directly and skip `renderFormField`.

## LumbreFormControl

`LumbreFormControl` is the optional base class for custom form controls. It
composes `FormControlController` and `FormFieldController`, implements the form
callbacks and renders the standard field chrome.

```lit
import { html, nothing } from 'lit';
import { LumbreFormControl } from '@lumbre-ui/core';

class LmRating extends LumbreFormControl {
  constructor() {
    super();
    this.label = 'Rating';
  }

  protected renderControl() {
    return html`<input
      id=${this.field.id}
      type="number"
      min="1"
      max="5"
      .value=${this.value}
      ?required=${this.required}
      ?disabled=${this.isDisabled}
      aria-invalid=${this.field.invalid ? 'true' : nothing}
      aria-describedby=${this.field.describedBy || nothing}
      @input=${this.handleInput}
      @blur=${this.markTouched}
    />`;
  }

  private handleInput(event: InputEvent) {
    this.value = (event.target as HTMLInputElement).value;
    this.syncFormValue();
    this.validate();
  }
}
```

The base provides:

- `name`, `value`, `disabled`, `required`, `label`, `help-text`, `error-message` and `invalid`.
- `formResetCallback`, `formStateRestoreCallback` and `formDisabledCallback`.
- `checkValidity()`, `reportValidity()` and `setCustomValidity()`.
- `markTouched()`, `syncFormValue()` and `validate()`.
- `isDisabled`: effective disabled state, including a disabled fieldset/form.
- `isFieldInvalid` and `inlineLabel` hooks for control-specific behavior.

The base includes `formFieldStyles` through `static styles`. If you override
styles, compose them with `LumbreFormControl.styles`:

```ts
static styles = [LumbreFormControl.styles, myStyles];
```

Custom validity set with `setCustomValidity()` is reapplied by the base
`validate()`; subclasses that override `validate()` should call
`super.validate()` or reapply their own validity.

## LumbreItemElement

Base class for rich option-like elements. It provides the shared `value`,
`label`, `disabled` contract, a normalized `text` getter and the content slots:

```lit
import { html } from 'lit';
import { LumbreItemElement } from '@lumbre-ui/core';

class MyItem extends LumbreItemElement {
  protected render() {
    return html`<slot></slot>`;
  }
}
```

The parent component owns the ARIA role and selection state. `lm-option` is the
first public item built on this base; menus will reuse it.

## ItemCollectionController

Discovers and normalizes direct item children for listbox, menu and combobox
components. It is semantic-neutral: consumers apply roles and selection.

```ts
private items = new ItemCollectionController(this);
```

- `items`: normalized `{ element, value, label, disabled, selected }`.
- `enabledItems`, `findByValue`, `indexOf`.
- `firstEnabled`, `lastEnabled`, `nextEnabled(value, direction)`.
- `version`: increments on light DOM mutations so consumers can invalidate caches.
- Observes child and attribute changes and requests an update.

## LazyContentController

Materializes light DOM content from a `<template>` the first time a host is
active. It is layout-agnostic, so tabs, accordions and any other deferred
region share the same behavior.

```ts
private readonly lazyContent = new LazyContentController(this, {
  active: () => this.lazy && this.open,
});
```

- Before hydration the template content is inert: custom elements are not
  upgraded and no layout, paint or side effects happen.
- On activation, the first direct `<template>` is cloned, the original template
  is removed and the fragment is appended to the host (or a custom container).
- Content stays mounted when the host becomes inactive again; it is cloned once.
- `hydrated` reports whether the template was materialized.
- `hydrate()` can be called explicitly and is idempotent.
- `onHydrate(fragment)` runs after the fragment is appended.
- Server rendering does not hydrate; lazy regions are empty until the client
  activates them.

## FloatingController

Owns the state and behavior of a floating, anchored surface. It adds no ARIA
semantics: the consumer decides whether it is a listbox, menu, tooltip, dialog
or drawer.

```lit
import { FloatingController, floatingStyles, renderFloatingSurface } from '@lumbre-ui/core';

class LmTooltip extends LumbreElement {
  static styles = floatingStyles;
  private floating = new FloatingController(this, {
    presentation: 'popover',
    placement: 'top',
    restoreFocus: false,
    dismissOnOutsideClick: false,
  });

  protected render() {
    return renderFloatingSurface(this.floating, {
      content: html`<div role="tooltip"><slot></slot></div>`,
    });
  }
}
```

Options include `presentation` (`auto`/`popover`/`sheet`), `placement`, `offset`,
`margin`, `matchAnchorWidth`, `modal`, `dismissOnOutsideClick`,
`dismissOnEscape`, `lockScroll`, `restoreFocus`, `focusOnOpen` and `trapFocus`.

- `show(anchor?)`, `hide()`, `toggle(anchor?)`, `setAnchor()`, `setPresentation()`, `reposition()`.
- The anchor is an element or a `{ x, y }` point.
- Positions flip and clamp inside the layout viewport, excluding classic
  scrollbars; scroll, resize and surface size changes reposition automatically.
- `modal` defaults to `true` for `sheet` and controls backdrop, scroll lock and
  the default focus trap.
- `focus()` and the focus trap traverse slots and shadow roots, so slotted and
  shadow-DOM controls are reachable.
- Open controllers form a stack: only the topmost surface closes on Escape or
  an outside pointer down.
- The surface is located through `surface` or `[part~="surface"]` in the shadow root.

`floatingStyles` provides the neutral `backdrop` and `surface` parts.
`renderFloatingSurface(controller, { content, backdrop })` renders them without
adding roles or keyboard behavior.

`Data attributes`: `data-presentation` (`popover`/`sheet`) and `data-placement`
(effective placement; `sheet` for the sheet presentation). Position is exposed
through `--lm-floating-left` and `--lm-floating-top` on the host. The controller
sets `--lm-floating-margin` from the `margin` option so the clamp and the CSS
maximum size stay aligned.

## LumbreOverlayElement

Base class for components that render the neutral floating surface. It owns a
`FloatingController` and exposes the common reactive properties:

```lit
class LmTooltip extends LumbreOverlayElement {
  protected renderSurface() {
    return html`<div role="tooltip"><slot></slot></div>`;
  }
}
```

- `open`, `presentation`, `placement`, `modal`, `match-anchor-width` and `offset`.
- `anchor` (property) plus `show(anchor?)`, `hide()`, `toggle()`, `reposition()`.
- `resolvedPresentation` and `position`.
- Events: `lm-open` and `lm-close` with `detail.presentation`.
- Subclasses implement `renderSurface()`; the base sets no role or keyboard
  behavior.

The internal `lm-overlay-surface` element is a concrete subclass used by future
semantic components. It is not published as a package entry or documented as
public API.

## LumbreModalElement

Base class for native modal surfaces, imported from `@lumbre-ui/core/modal`:

```ts
import { LumbreModalElement, modalStyles } from '@lumbre-ui/core/modal';
```

- Uses `<dialog>` with `showModal()`: top layer, inert background and focus trap.
- `open`, `label` and `dismissible`.
- `show()` and `hide(reason?)`; reasons: `api`, `escape`, `backdrop`, `close`.
- Events: `lm-open`, cancelable `lm-before-close` and `lm-close`.
- Reference-counted body scroll lock and focus restoration to the trigger.
- Subclasses provide the panel structure; `modalStyles` contains the shared
  header/body/footer defaults.

## SafeTriangleGesture

Keeps a multi-level submenu open while the pointer travels from its trigger to
the submenu area. It implements the geometric loop rule: the safe region is the
convex hull of the pointer's exit point and the four corners of the submenu.

```ts
const safe = new SafeTriangleGesture({
  submenu: () => this.submenuSurface,
  isActive: () => this.submenuElement?.open === true,
  onClose: () => this.closeSubmenu(),
  onEnter: () => this.markSubmenuActive(),
  delay: 50,
});

trigger.addEventListener('pointerleave', (event) =>
  safe.leave({ x: event.clientX, y: event.clientY }),
);
submenu.addEventListener('pointerenter', () => safe.enter());
trigger.addEventListener('pointerenter', () => safe.cancel());
```

- `submenu` must return an element with a layout box: use the visible surface, not a `display: contents` host.
- `isActive` keeps tracking while the submenu is open but its surface has not mounted yet.
- `leave(point)` starts the grace period (50 ms by default).
- If the pointer reaches the loop or the submenu, the submenu stays open.
- If the pointer leaves the loop without reaching the submenu, `onClose` runs.
- `contains(point)` tells sibling items whether a pointer is inside the submenu or the loop.
- `enter()` and `cancel()` stop tracking.
- `active` reports whether tracking is in progress; `destroy()` releases listeners.
- The consumer owns opening and closing the submenu; the gesture only decides
  whether the pointer is heading to it.

## Sticky points

`resolveStickyPoint()` snaps any numeric candidate to arbitrary, predefined
values. It is independent of sliders: the same units can be pixels, percentages
or normalized positions for panels and drag handles.

```ts
import { normalizeStickyPoints, resolveStickyPoint } from '@lumbre-ui/core';

const { value, point, snapped } = resolveStickyPoint(236, {
  points: [
    { value: 240, threshold: 8 },
    { value: 360, threshold: 12 },
  ],
  min: 0,
  max: 600,
});
```

- `points`: numbers or `{ value, threshold }`. Each threshold is independent
  and expressed in the same units as the value.
- `threshold`: default capture distance for points without their own.
- `min`/`max`: clamp the candidate and ignore points outside the range.
- `step`: quantizes the result when no sticky point captures.
- The closest capturing point wins; ties go to the lower value.
- `normalizeStickyPoints()` filters invalid values and normalizes thresholds.

## Snapping

`resolveSnap()` and `Snapping` extend sticky points to two
dimensions for panels, resize handles and drag surfaces. They support point
snapping, per-axis guides, or both.

```ts
import { Snapping } from '@lumbre-ui/core';

const snapping = new Snapping({
  points: [{ x: 240, y: 120, threshold: 8, id: 'top-left' }],
  x: [
    { value: 0, threshold: 4 },
    { value: 600, threshold: 4 },
  ],
  y: [
    { value: 0, threshold: 4 },
    { value: 400, threshold: 4 },
  ],
  threshold: 3,
});

const result = snapping.snap({ x: 236, y: 118 });
// { x: 240, y: 120, point: ..., xGuide: null, yGuide: null, snapped: true }
```

- `points`: two-dimensional targets with an optional capture radius and `id`.
- `x`/`y`: independent guides for each axis, using the same `StickyPoint` shape.
- `mode`: `points`, `axes` or `both` (default).
- A captured point wins over axis guides; otherwise axes snap independently.
- `snappedX`/`snappedY` describe which coordinates changed and the guides are
  returned for rendering feedback.
- `setOptions()` replaces the controller configuration; the consumer still owns
  pointer capture, constraints and visual guides.

## ReorderGesture

`ReorderGesture` provides pointer reordering, optional drag handles,
companion moves and FLIP animation for a flat list of elements. Tabs use it for
`reorderable`; future lists and panels can reuse it.

```ts
import { ReorderGesture } from '@lumbre-ui/core';

const reorder = new ReorderGesture(list, {
  items: () => [...list.querySelectorAll('[data-item]')],
  handle: (item) => item.querySelector('[data-drag-handle]'),
  companions: (item) => [item.querySelector('[data-panel]')!],
  onReorder: ({ item, from, to }) => console.log(item, from, to),
});
```

- `items()` returns the current DOM order. Drags only start from `handle()` when
  it is provided; return `null` to disable dragging for an item.
- `active` reports whether a drag session exists; `dragging` reports whether it
  has passed the movement threshold.
- `destroy()` removes the host listener and stops the active drag.
- `canDrag()` excludes disabled items; `enabled()` suspends the controller.
- `axis` is `'x'` for tabs and horizontal lists, `'y'` for vertical lists.
- `companions()` moves related elements with the item, such as a tab panel.
- Pointer moves past `threshold` start the drag; the host gets
  `data-reordering`, and `onDragStart`/`onDragEnd` wrap the gesture.
- `targetAtPoint` and `rectOf` can use stable layout rectangles while items are
  animating; the exported `layoutRect()` helper strips FLIP transforms.
  `animateDragged` defaults to `false` so the dragged item tracks the pointer
  while the rest of the list animates.
- `scrollContainer` enables edge auto-scrolling, defaulting to the nearest
  scrollable ancestor; `scrollEdge` and `scrollSpeed` tune the trigger distance
  and maximum speed. Active drags also listen to manual scrolling and resolve
  the drop target again under the pointer without ending the gesture.
- Items animate with FLIP, respecting `prefers-reduced-motion`. When a new move
  interrupts an in-flight FLIP, the previous visual position is kept as the
  start of the retargeted animation so scrolling or fast pointer changes do not
  visibly cancel the gesture.
- `move(item, target, after)` is public for keyboard reordering.
- `onBeforeMove(detail)` runs before a pointer or `move()` reorder; return
  `false` to cancel the DOM move for business-rule constraints.
  `onAfterMove(detail)` runs after an applied move, and `onReorder(detail)`
  still fires once when a pointer drag ends with a different order.
- Horizontal pointer reordering accounts for RTL direction.
- `destroy()` removes the pointer listener. Item selection and keyboard policy
  stay in the consumer.

## DropzoneWatcher

`DropzoneWatcher` is a UI-agnostic drag-and-drop watcher for files, links,
text, HTML and custom MIME payloads. It sets `data-drop-active` on the host and
dispatches `lm-drag-enter`, `lm-drag-leave` and `lm-drop`.

```ts
import { DropzoneWatcher } from '@lumbre-ui/core';

const dropzone = new DropzoneWatcher(element, {
  accept: 'image/*,.pdf',
  multiple: true,
  maxFiles: 10,
  maxSize: 5 * 1024 * 1024,
  paste: true,
  directories: true,
  maxDepth: 3,
  onDrop: ({ accepted, files, rejected, payload }) => {
    console.log({ accepted, files, rejected, links: payload.links, data: payload.data });
  },
});
```

- `extractDropPayload(transfer)` collects files, links (`text/uri-list`), text,
  HTML and every readable custom MIME payload without losing data.
- `accept` uses the native filter syntax or a predicate; `multiple`, `maxFiles`,
  `minSize` and `maxSize` validate files with reasons.
- `acceptDrop(payload)` can accept or reject the whole generic payload.
- `paste` accepts clipboard files; `directories` traverses dropped folders up to
  `maxDepth` with `webkitGetAsEntry()`.
- The watcher never renders UI. `lm-dropzone` is the visual wrapper.
- It implements `Watcher`; `destroy()` removes all listeners.
- `dragging` exposes whether a valid drag is over the host.

## ConfirmationState

`ConfirmationState<T>` keeps an uncommitted draft while a picker overlay is
open. It resolves `auto | always | never` against the effective presentation and
exposes `value` for rendering. `update()` writes through immediately when no
confirmation is required; otherwise `confirm()` commits and `cancel()` restores
the snapshot without emitting `lm-change`.

```ts
const draft = new ConfirmationState<string>({
  mode: () => this.confirmation,
  presentation: () => this.resolvedPresentation,
  read: () => this.value,
  write: (value, emitChange) => {
    const changed = value !== this.value;
    this.value = value;
    this.syncFormValue();
    this.validate();
    if (emitChange && changed) this.emit('lm-change', { value });
  },
});
```

Call `draft.open()` when the overlay opens and `draft.cancel()` when it closes.
Use `renderPickerFooter(onCancel, onConfirm)` and `pickerFooterStyles` for the
localized Cancel/Done row. All five pickers share this contract, documented in
[Form controls](./form-controls.md#picker-confirmation).

## VirtualWindowWatcher

`VirtualWindowWatcher` windows fixed-height lists. It owns the rendered range,
the scroll listener and `scrollToIndex()`; the host renders only `startIndex` to
`endIndex` and sizes its track with `trackSize`.

```ts
const window = new VirtualWindowWatcher({
  count: () => items.length,
  rowHeight: () => 38,
  windowSize: () => visibleRows() + overscan() * 2,
  overscan: () => overscan(),
  scrollElement: () => viewport,
  onChange: () => this.requestUpdate(),
});

window.alignTo(selectedIndex);
window.scrollToIndex(selectedIndex);
```

- `windowSize` and `overscan` accept numbers or getters, so hosts can resize the
  window as the viewport or row height changes.
- `overscanRows` reports the configured scroll overscan after clamping.
- `alignTo(index)` positions the window without notifying.
- `scrollToIndex(index)` centers the index in the viewport.
- `refresh()` re-reads the scroll element, which may live in another shadow root.
- `destroy()` detaches the scroll listener.
- Time list, timezone list, phone input and the opt-in virtualization modes of
  `lm-list` and `lm-tree` reuse it.

## ResizeGesture

`ResizeGesture` tracks a pointer resize between two adjacent children. It
owns the pointer lifecycle and percentage math; the host decides which children
are adjacent, how sizes are clamped and how they are stored.

```ts
import { ResizeGesture } from '@lumbre-ui/core';

const resizable = new ResizeGesture(group, {
  orientation: () => group.orientation,
  origin: () => group,
  onResize: (index, delta) => resizePair(index, delta),
});
```

- `start(index, event)` begins a primary-pointer resize for the divider after
  `index`.
- `orientation` returns `horizontal` or `vertical`; deltas are percentages of
  the measured container.
- RTL is handled for horizontal deltas using the origin's computed direction.
- `onStart`, `onResize` and `onEnd` receive the child index and pointer event.
- `active` reports whether a resize is in progress.
- `destroy()` removes document listeners; the host must call it on disconnect.
- Keyboard resizing, minimum sizes and layout policy stay in the consumer.
- `lm-panel-group` uses it for its dividers.

## RelocationGesture

`RelocationGesture` tracks a drag-to-relocate gesture and resolves the drop
target at viewport coordinates. The host decides what is moving, which zones are
valid and how the DOM changes.

```ts
import { RelocationGesture } from '@lumbre-ui/core';

const relocation = new RelocationGesture({
  targetAtPoint: (x, y) => zoneAtPoint(x, y),
  threshold: 4,
  onStart: () => beginGhost(),
  onTargetChange: (target, previous) => highlight(target, previous),
  onDrop: (target) => movePanel(target),
});
```

- `start(event)` begins a primary-pointer gesture and prevents the default drag.
- `threshold` is the distance in pixels before the gesture starts. Defaults to `4`; shorter movements keep the original click.
- `onStart` runs once when the pointer passes the threshold, not on `pointerdown`.
- `onStart`, `onTargetChange`, `onMove`, `onDrop` and `onCancel` carry the gesture state.
- `onMove` runs on every pointer move, so hosts can update edge-preview effects even when the target zone does not change.
- Escape and `pointercancel` cancel and clear the current target.
- `active` reports whether a gesture is in progress.
- `destroy()` removes document listeners; the host must call it on disconnect.
- Target discovery, visual feedback, keyboard moves and state live in the host.
- `lm-panel-group` uses it for panel relocation between zones.

## DndController

`@lumbre-ui/core/dnd` is an opt-in entry point for generic pointer
drag-and-drop of items grouped in containers. It is not part of the aggregate
export, so it never ships unless imported. `lm-kanban` uses it with
`lm-column` containers and `lm-card` items; custom boards and flat sortable
lists can reuse the same controller.

```ts
import { DndController } from '@lumbre-ui/core/dnd';

const dnd = new DndController({
  root: board,
  containers: () => [...board.querySelectorAll('[data-container]')],
  items: (container) => [...container.querySelectorAll('[data-item]')],
  containerValue: (container) => container.dataset.container ?? '',
  itemValue: (item) => item.dataset.item ?? '',
  orientation: 'vertical',
  onTargetChange: (target) => showDropIndicator(target),
  onDrop: (target) => moveItem(target),
  onDragEnd: () => clearDragVisuals(),
});
```

It composes `RelocationGesture` with container/item geometry and auto-scroll.
Pointer drags start from a handle (`[part~="drag-handle"]` in the item shadow
root or `[data-drag-handle]` in its light DOM), use a 4 px threshold and cancel
with Escape or `pointercancel`. While a drag is active, scroll events and
auto-scroll call `onDragScroll` with the cumulative scroll offset and re-resolve
the drop target; horizontal insertion honors RTL direction.

| Member / callback              | Description                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------ |
| `containers`                   | Containers in DOM order                                                              |
| `items(container)`             | Items in DOM order for a container                                                   |
| `containerValue`/`itemValue`   | Stable identifiers for targets and events                                            |
| `handle(item)`                 | Drag handle; defaults to shadow part or `data-drag-handle`                           |
| `canDrag`/`canTargetContainer` | Restrict items or containers that can participate                                    |
| `orientation`                  | `vertical` (default), `horizontal` or a getter for the insertion axis                |
| `onDragStart/onDragMove`       | Start visual state and move the dragged preview                                      |
| `onDragScroll`                 | Cumulative scroll offset since drag start and scrolling event, for preview anchoring |
| `onTargetChange`               | Resolved `{ value, item, from, to, containerElement, before }` or `null`             |
| `onDrop`                       | Final target on pointerup, or `null` outside valid targets                           |
| `onCancel`                     | Escape or `pointercancel`; details include the reason and dragged item               |
| `onDragEnd`                    | Always runs after drop or cancel to clear visual state                               |
| `scrollContainer`              | Optional auto-scroll container; defaults to the nearest scrollable ancestor          |
| `active` / `item` / `target`   | Current pointer state                                                                |

The controller never mutates the DOM or enforces business limits; the consumer
owns moves, focus, keyboard support, announcements and data persistence.
`KanbanDndController` from `@lumbre-ui/core/kanban` remains as a deprecated
board/column/card compatibility wrapper.

## CommandHistory

`@lumbre-ui/core/history` is an opt-in entry point for reversible state. It is
not part of the aggregate export, so it never ships unless imported.

```ts
import { CommandHistory, type HistoryEntry } from '@lumbre-ui/core/history';

const history = new CommandHistory<{ value: string }>({ limit: 50 });
const insert: HistoryEntry<{ value: string }> = {
  label: 'insert a',
  apply: (state) => ({ value: state.value + 'a' }),
  revert: (state) => ({ value: state.value.slice(0, -1) }),
};

let state = { value: '' };
state = history.execute(insert, state);
state = history.undo(state);
state = history.redo(state);
```

Entries are pure: `apply()` returns the next state and `revert()` the previous
one. `CommandHistory` stores no state itself, touches no DOM API and runs no
timers, so the same core serves an editor, a router or any other command source.

| Member                  | Description                                                  |
| ----------------------- | ------------------------------------------------------------ |
| `execute(entry, s)`     | Applies one entry, records it and clears the redo stack      |
| `batch(entries, s)`     | Applies several entries as a single undo step                |
| `undo(s)` / `redo(s)`   | Reverts or reapplies the last step and returns the new state |
| `canUndo`/`canRedo`     | Whether a step is available in each direction                |
| `undoLabel`/`redoLabel` | Label of the next step, when the entry declares one          |
| `clear()`               | Forgets both stacks                                          |
| `discardFuture()`       | Drops the redo stack without touching undo                   |
| `amend(update)`         | Rewrites the last step in place, keeping both stack lengths  |
| `subscribe(listener)`   | Calls the listener after each change and returns unsubscribe |

`limit` defaults to `100` steps; zero, negative or non-finite values keep every
step. `coalesce(previous, next)` merges a burst of entries into the previous one
when it returns `true`.

### Prompt history

`@lumbre-ui/core/history` also exports the list contract used by `lm-prompt`:

```ts
import { LocalPromptHistory, type PromptHistory } from '@lumbre-ui/core/history';

const history = new LocalPromptHistory({ limit: 200 });
history.add('git status');
history.entries(); // ['git status']
```

`PromptHistory` is `entries()` (oldest first), `add()`, optional `clear()` and
optional `subscribe()`. It is a list rather than a reversible stack, so a PTY or
remote source can implement it asynchronously; `lm-prompt` falls back to
`LocalPromptHistory` when no source is passed.

### Repl core

`@lumbre-ui/core/repl` runs an injected evaluator without rendering:

```ts
import { runRepl } from '@lumbre-ui/core/repl';

const outcome = await runRepl({
  code: '1 + 1',
  timeout: 5000,
  evaluator: ({ signal }) => evaluate(code, { signal }),
});
```

`runRepl()` passes an `AbortSignal`, aborts on timeout or a parent signal, and
returns `{ ok, lines, value?, error?, timedOut }` with strings, `{ text, level }`
lines and arrays normalized. It is not a sandbox and keeps no history.

## Utilities

| Utility                         | Description                            |
| ------------------------------- | -------------------------------------- |
| `createId(prefix?)`             | Unique id for ARIA relationships       |
| `resetIdCounter(value?)`        | Resets ids for SSR and hydration       |
| `animateFlip(elements, mutate)` | FLIP reorder animation helper          |
| `prefersReducedMotion()`        | Reads `prefers-reduced-motion: reduce` |
| `prefersContrast()`             | Reads `prefers-contrast: more`         |
| `visuallyHiddenStyles`          | CSSResult for visually hidden content  |
| `formFieldStyles`               | CSSResult for the shared field chrome  |
| `rectOf(element)`               | Viewport rectangle of an element       |
| `isPointInRect(rect, p)`        | Point-in-rectangle test                |
| `isPointInSafeLoop(...)`        | Safe-loop test for multi-level menus   |

```ts
static styles = [baseStyles, visuallyHiddenStyles];
```

`animateFlip(elements, mutate, options)` measures the elements, runs `mutate()`
synchronously and animates each element from its previous rectangle to the new
one. It is the shared reorder animation behind `ReorderGesture` and the tab
strip in `lm-panel-zone`. `prefers-reduced-motion` skips the transforms.

## SSR

- No `window` or `document` access in constructors.
- Controllers guard browser APIs.
- `createId()` uses a module counter. Call `resetIdCounter()` before a server
  render and again before client hydration so both sides generate the same ids
  in the same order.
