# Window

Status: **experimental**.

`<lm-window>` is a non-modal floating window with an optional header, close
action, drag, eight-direction resize, maximize and minimize. It is positioned in
the layout viewport and clamped inside it.

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/window';
```

## Examples

```html
<lm-window id="inspector" heading="Inspector" width="360" height="240">
  <lm-button slot="actions" size="sm" variant="ghost">Pin</lm-button>
  <p>Drag the header to move the window.</p>
  <p>Resize it from any edge or corner.</p>
</lm-window>
```

```ts
const inspector = document.querySelector('lm-window');
inspector.open = true;
inspector.maximize();
```

Custom header with an icon:

```html
<lm-window width="320" height="200">
  <span slot="header" class="window-heading">
    <lm-icon name="search"></lm-icon>
    Inspector
  </span>
  <p>Use the header slot to compose the title.</p>
</lm-window>
```

Headerless window:

```html
<lm-window no-header aria-label="Drawing tools" width="280" height="180">
  <p>Drag the thin top region to move the window.</p>
</lm-window>
```

Window with tabs:

```html
<lm-window heading="Editor" width="420" height="300" class="tabbed-window">
  <lm-panel-group relocatable>
    <lm-panel-zone name="window-tabs" label="Window tabs">
      <lm-panel name="overview" heading="Overview" closable>…</lm-panel>
      <lm-panel name="details" heading="Details" closable>…</lm-panel>
    </lm-panel-zone>
  </lm-panel-group>
</lm-window>
```

```css
.tabbed-window::part(body) {
  display: flex;
  padding: 0;
  overflow: hidden;
}

.tabbed-window lm-panel-group {
  flex: 1;
  min-block-size: 0;
}
```

`lm-window` accepts arbitrary content, so the tab strip can be composed from
`lm-panel-zone`. The surrounding `lm-panel-group` enables tab dragging and
reordering. Docking and detaching remain host-composed behaviors.

```html
<lm-window
  closable="false"
  resizable="false"
  maximizable="false"
  minimizable="false"
  heading="Fixed panel"
>
  <p>No window controls and no resize handles.</p>
</lm-window>
```

## API

### Attributes and properties

| Attribute     | Property      | Type      | Default  | Description                                   |
| ------------- | ------------- | --------- | -------- | --------------------------------------------- |
| `open`        | `open`        | `boolean` | `false`  | Shows the window                              |
| `heading`     | `heading`     | `string`  | `""`     | Default header title                          |
| `aria-label`  | `label`       | `string`  | `""`     | Accessible name when there is no heading      |
| `closable`    | `closable`    | `boolean` | `true`   | Shows the close button                        |
| `no-header`   | `noHeader`    | `boolean` | `false`  | Hides the header and keeps a thin drag region |
| `movable`     | `movable`     | `boolean` | `true`   | Enables drag and Alt+Arrow movement           |
| `resizable`   | `resizable`   | `boolean` | `true`   | Enables edge and corner resizing              |
| `maximized`   | `maximized`   | `boolean` | `false`  | Expands the window to the layout viewport     |
| `minimized`   | `minimized`   | `boolean` | `false`  | Collapses the window to its header            |
| `maximizable` | `maximizable` | `boolean` | `true`   | Shows the maximize/restore control            |
| `minimizable` | `minimizable` | `boolean` | `true`   | Shows the minimize control                    |
| `x`           | `x`           | `number`  | centered | Horizontal position in pixels                 |
| `y`           | `y`           | `number`  | centered | Vertical position in pixels                   |
| `width`       | `width`       | `number`  | `480`    | Width in pixels                               |
| `height`      | `height`      | `number`  | `320`    | Height in pixels                              |
| `min-width`   | `minWidth`    | `number`  | `240`    | Minimum width in pixels                       |
| `min-height`  | `minHeight`   | `number`  | `160`    | Minimum height in pixels                      |

### Methods

| Method       | Description                                              |
| ------------ | -------------------------------------------------------- |
| `center()`   | Centers the window in the current viewport               |
| `close()`    | Requests closing; emits `lm-before-close` and `lm-close` |
| `maximize()` | Maximizes the window and emits `lm-maximize`             |
| `minimize()` | Collapses the window to its header                       |
| `restore()`  | Restores a maximized or minimized window                 |

### Slots

| Slot      | Description                              |
| --------- | ---------------------------------------- |
| default   | Window body                              |
| `header`  | Replaces the default title in the header |
| `actions` | Extra actions before the window controls |

### Parts

| Part          | Description                                                |
| ------------- | ---------------------------------------------------------- |
| `window`      | The window surface                                         |
| `header`      | The draggable header                                       |
| `title`       | The default title                                          |
| `actions`     | Header actions wrapper                                     |
| `control`     | Header window controls                                     |
| `minimize`    | Minimize control                                           |
| `maximize`    | Maximize control                                           |
| `restore`     | Restore control                                            |
| `close`       | Close button                                               |
| `body`        | Themed scroll container for body content                   |
| `drag-region` | Top drag region used without header                        |
| `resize-n`    | Resize handles: `n`, `s`, `e`, `w`, `ne`, `nw`, `se`, `sw` |

### Events

| Event             | Detail                       | Description                                          |
| ----------------- | ---------------------------- | ---------------------------------------------------- |
| `lm-before-close` | `{ reason }`; cancelable     | Before the button (`close`) or API (`api`) closes it |
| `lm-close`        | —                            | Emitted after a non-canceled close                   |
| `lm-drag`         | `{ x, y, clientX, clientY }` | Continuous while dragging                            |
| `lm-move`         | `{ x, y }`                   | Emitted after dragging                               |
| `lm-resize`       | `{ x, y, width, height }`    | Emitted after resizing                               |
| `lm-maximize`     | —                            | Window maximized                                     |
| `lm-minimize`     | —                            | Window minimized                                     |
| `lm-restore`      | —                            | Window restored from max/min                         |

### CSS custom properties

| Property                    | Description        |
| --------------------------- | ------------------ |
| `--lm-window-bg`            | Surface background |
| `--lm-window-fg`            | Text color         |
| `--lm-window-border`        | Border color       |
| `--lm-window-radius`        | Corner radius      |
| `--lm-window-shadow`        | Shadow             |
| `--lm-window-header-height` | Header height      |
| `--lm-window-header-bg`     | Header background  |
| `--lm-window-z`             | Stacking order     |
| `--lm-window-min-inline`    | CSS minimum width  |
| `--lm-window-min-block`     | CSS minimum height |

## Behavior

- The window is `position: fixed` in the layout viewport; drag and resize clamp
  it to an 8 px margin.
- Position and size are controlled properties; `lm-move` and `lm-resize` report
  the committed values after pointerup.
- Maximizing fills the layout viewport, removes the radius and disables drag,
  move and resize until it is restored.
- Minimizing collapses the surface to its header. The previous maximized state
  is kept, so restoring a maximized window returns to the full viewport.
- Minimized windows dock at the bottom and stack horizontally, wrapping to a new
  row above when they no longer fit. Rows are ordered by document position.
- On mobile the window is effectively maximized even when `maximized` is not
  set. The maximize control is hidden, but minimizing and restoring still work.
- `maximized`, `minimized`, `maximizable` and `minimizable` are independent:
  programmatic state changes work even when the matching control is hidden.
- Header buttons and actions do not start a drag.
- The window does not dock itself. Hosts listen to the pure `lm-drag` event to
  preview a target and `lm-move` to commit. Docking waits until the window has
  stayed still for 50 ms, so a drag used only to reposition the window does not
  arm a drop. A floating window may contain a single panel, a panel zone or a
  panel group. The playground outlines the target zone, shows the split half
  when the pointer is near an edge, docks in the center and flattens groups into
  the target zone.
- Without a header, a thin `drag-region` at the top remains draggable.
- A minimized window without a header renders nothing; use the `minimized`
  property to restore it.
- The close button and `close()` emit a cancelable `lm-before-close` with
  `detail.reason` (`close` from the button, `api` from `close()`). Calling
  `preventDefault()` keeps `open` true and suppresses `lm-close`. Without a
  listener the close completes unchanged. Maximized and minimized windows close
  normally; `closable=false` only hides the built-in button and custom actions
  remain application-owned. Listen to `lm-close` to sync application state.

## Accessibility

- The surface uses `role="dialog"` with `aria-modal="false"`; it does not trap
  focus or add a backdrop.
- The header is focusable; Alt+Arrow moves the window by 8 px (Shift: 32 px)
  while it is neither maximized nor minimized.
- The window controls have accessible labels. The close button is a native button
  and activates with Enter or Space.
- Canceling `lm-before-close` keeps focus where it is inside the window, such as
  the close button or the active form control.
- When a close completes, focus returns to the element that opened the window if
  it is still connected. If that opener was removed, focus is not redirected.
- Provide `heading` or `aria-label` so the dialog has a name.
- Resize handles are pointer affordances with `aria-hidden`; keyboard users
  resize through the application or preset sizes.
- The fallback dialog name and minimize/maximize/restore/close labels are
  localized through `msg()` (`Ventana`, `Minimizar`, `Maximizar`, `Restaurar`,
  `Cerrar` in Spanish) and update with the locale; headings come from the
  application.
- Window positioning, header padding and resize-handle insets use logical
  properties, mirroring in RTL. On mobile the window maximizes to the viewport
  and disables drag/resize without overflow.
- Forced-colors mode maps borders, control colors and focus rings to
  `CanvasText`/`Highlight`. The window has no animations or transitions, so
  reduced motion needs no override; drag/resize state changes remain instant.

## Related

- [Dialog](./dialog.md)
- [Drawer](./drawer.md)
- [Accessibility](../accessibility.md)
