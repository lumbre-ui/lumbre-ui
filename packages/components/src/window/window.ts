import { html, nothing, type PropertyValues } from 'lit';
import { defineElement, LumbreElement, ViewportController } from '@lumbre-ui/core';
import { enableLocaleUpdates, msg } from '@lumbre-ui/core/i18n';
import '../scrollbar/scrollbar.js';
import { windowStyles } from './window.styles.js';

export type WindowResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
export type WindowCloseReason = 'close' | 'api';

interface WindowDragState {
  mode: 'move' | WindowResizeDirection;
  startX: number;
  startY: number;
  windowX: number;
  windowY: number;
  width: number;
  height: number;
}

const MINIMIZED_WIDTH = 240;
const STACK_GAP = 8;
const STACK_MARGIN = 8;
const FALLBACK_MINIMIZED_HEIGHT = 40;

const stackMembers = new Set<LmWindow>();
let stackScheduled = false;

function deepActiveElement(): Element | null {
  let active = typeof document === 'undefined' ? null : document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

function composedContains(root: Node, target: Node | null): boolean {
  let node: Node | null = target;
  while (node) {
    if (node === root) return true;
    const slot = (node as Element).assignedSlot;
    if (slot) {
      node = slot;
      continue;
    }
    node = node.parentNode ?? (node instanceof ShadowRoot ? node.host : null);
  }
  return false;
}

function scheduleWindowStack(): void {
  if (typeof window === 'undefined' || stackScheduled) return;
  stackScheduled = true;
  window.requestAnimationFrame(() => {
    stackScheduled = false;
    layoutWindowStack();
  });
}

function layoutWindowStack(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const members = [...stackMembers]
    .filter((element) => element.open && element.minimized && element.isConnected)
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  if (members.length === 0) return;

  const viewport = {
    width: document.documentElement.clientWidth || window.innerWidth,
    height: document.documentElement.clientHeight || window.innerHeight,
  };
  const available = Math.max(160, viewport.width - STACK_MARGIN * 2);
  const width = Math.min(MINIMIZED_WIDTH, available);
  const perRow = Math.max(
    1,
    Math.floor((viewport.width - STACK_MARGIN * 2 + STACK_GAP) / (width + STACK_GAP)),
  );

  const rows: LmWindow[][] = [];
  for (let index = 0; index < members.length; index += 1) {
    const row = Math.floor(index / perRow);
    (rows[row] ??= []).push(members[index]!);
  }

  let bottom = viewport.height - STACK_MARGIN;
  for (const row of rows) {
    let height = FALLBACK_MINIMIZED_HEIGHT;
    for (const element of row) height = Math.max(height, element.minimizedHeight());
    const top = bottom - height;
    row.forEach((element, column) => {
      element.applyStackLayout(STACK_MARGIN + column * (width + STACK_GAP), top, width);
    });
    bottom = top - STACK_GAP;
  }
}

if (typeof window !== 'undefined') window.addEventListener('resize', scheduleWindowStack);

/**
 * A non-modal floating window with an optional header, close action, drag and
 * eight-direction resize.
 *
 * The window is positioned in the layout viewport and clamped inside it. Use
 * `no-header` for headerless windows; they keep a thin drag region at the top.
 *
 * @summary Floating, draggable and resizable window.
 *
 * @customElement lm-window
 *
 * @slot - Window body.
 * @slot header - Replaces the default title in the header.
 * @slot actions - Extra header actions before the close button.
 *
 * @part window - The window surface.
 * @part header - The draggable header.
 * @part title - The default title.
 * @part actions - Header actions wrapper.
 * @part close - The close button.
 * @part body - The themed scroll container for body content.
 * @part drag-region - The top drag region used without a header.
 * @part control - Header window controls.
 * @part minimize - Minimize control.
 * @part maximize - Maximize control.
 * @part restore - Restore control.
 * @part resize-n - North resize handle (and other directions).
 *
 * @cssprop --lm-window-bg - Surface background.
 * @cssprop --lm-window-fg - Text color.
 * @cssprop --lm-window-border - Border color.
 * @cssprop --lm-window-radius - Corner radius.
 * @cssprop --lm-window-shadow - Shadow.
 * @cssprop --lm-window-header-height - Header height.
 * @cssprop --lm-window-header-bg - Header background.
 * @cssprop --lm-window-z - Stacking order.
 * @cssprop --lm-window-min-inline - CSS minimum width.
 * @cssprop --lm-window-min-block - CSS minimum height.
 *
 * @fires lm-before-close - Cancelable before closing. `detail.reason` is `close` (button) or `api` (`close()`).
 * @fires lm-close - Emitted when the window closes after `lm-before-close` is not canceled.
 * @fires lm-drag - Emitted while dragging a window. `detail` has `x`, `y`, `clientX` and `clientY`.
 * @fires lm-move - Emitted after dragging. `detail` has `x` and `y`.
 * @fires lm-resize - Emitted after resizing. `detail` has `x`, `y`, `width` and `height`.
 * @fires lm-maximize - Emitted when the window is maximized.
 * @fires lm-minimize - Emitted when the window is minimized.
 * @fires lm-restore - Emitted when a maximized or minimized window is restored.
 */
export class LmWindow extends LumbreElement {
  static styles = windowStyles;

  static properties = {
    open: { type: Boolean, reflect: true },
    heading: { type: String },
    label: { attribute: 'aria-label', type: String },
    closable: { type: Boolean },
    noHeader: { attribute: 'no-header', type: Boolean, reflect: true },
    movable: { type: Boolean },
    resizable: { type: Boolean },
    maximized: { type: Boolean, reflect: true },
    minimized: { type: Boolean, reflect: true },
    maximizable: { type: Boolean },
    minimizable: { type: Boolean },
    x: { type: Number },
    y: { type: Number },
    width: { type: Number },
    height: { type: Number },
    minWidth: { attribute: 'min-width', type: Number },
    minHeight: { attribute: 'min-height', type: Number },
  };

  /** Whether the window is visible. */
  declare open: boolean;
  /** Header title. */
  declare heading: string;
  /** Accessible name when the title is not enough. */
  declare label: string;
  /** Shows the close button. */
  declare closable: boolean;
  /** Hides the header and leaves a thin drag region. */
  declare noHeader: boolean;
  /** Enables pointer and Alt+Arrow movement. */
  declare movable: boolean;
  /** Enables the resize handles. */
  declare resizable: boolean;
  /** Whether the window is maximized. On mobile it is effectively always maximized. */
  declare maximized: boolean;
  /** Whether the window is collapsed to its header. */
  declare minimized: boolean;
  /** Shows the maximize/restore control. */
  declare maximizable: boolean;
  /** Shows the minimize control. */
  declare minimizable: boolean;
  /** Horizontal position in pixels. Unset centers the window. */
  declare x: number;
  /** Vertical position in pixels. Unset centers the window. */
  declare y: number;
  /** Width in pixels. */
  declare width: number;
  /** Height in pixels. */
  declare height: number;
  /** Minimum width in pixels. */
  declare minWidth: number;
  /** Minimum height in pixels. */
  declare minHeight: number;

  private readonly viewport = new ViewportController(this);
  private drag: WindowDragState | null = null;
  private lastInteraction: 'move' | 'resize' | null = null;
  private stackInline = Number.NaN;
  private stackBlock = Number.NaN;
  private stackWidth = 0;
  /** @internal Element that opened the window and receives focus after closing. */
  private trigger: HTMLElement | null = null;

  constructor() {
    super();
    this.open = false;
    this.heading = '';
    this.label = '';
    this.closable = true;
    this.noHeader = false;
    this.movable = true;
    this.resizable = true;
    this.maximized = false;
    this.minimized = false;
    this.maximizable = true;
    this.minimizable = true;
    this.x = Number.NaN;
    this.y = Number.NaN;
    this.width = 30 * 16;
    this.height = 20 * 16;
    this.minWidth = 240;
    this.minHeight = 160;
    enableLocaleUpdates(this);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    stackMembers.add(this);
    scheduleWindowStack();
  }

  override disconnectedCallback(): void {
    stackMembers.delete(this);
    this.trigger = null;
    scheduleWindowStack();
    super.disconnectedCallback();
  }

  protected override firstUpdated(changed: PropertyValues<this>): void {
    super.firstUpdated(changed);
    if (!Number.isFinite(this.x) || !Number.isFinite(this.y)) {
      this.center();
    }
  }

  /** Centers the window in the layout viewport. */
  center(): void {
    const viewport = this.viewportSize();
    this.x = Math.max(8, Math.round((viewport.width - this.width) / 2));
    this.y = Math.max(8, Math.round((viewport.height - this.height) / 2));
  }

  /** Requests closing the window and emits `lm-before-close` before closing. */
  close(): void {
    this.requestClose('api');
  }

  /** Whether the effective layout is maximized (explicit or mobile). */
  get maximizedEffective(): boolean {
    return !this.minimized && (this.maximized || this.viewport.current === 'mobile');
  }

  /** Maximizes the window and emits `lm-maximize`. */
  maximize(): void {
    this.minimized = false;
    this.maximized = true;
    this.emit('lm-maximize');
  }

  /** Collapses the window to its header and emits `lm-minimize`. */
  minimize(): void {
    if (this.minimized) return;
    this.minimized = true;
    this.emit('lm-minimize');
  }

  /** Restores a minimized or maximized window and emits `lm-restore`. */
  restore(): void {
    if (!this.minimized && !this.maximized) return;
    this.minimized = false;
    this.maximized = false;
    this.emit('lm-restore');
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    if (changed.has('open')) {
      this.trigger = null;
      if (this.open && typeof document !== 'undefined' && typeof HTMLElement !== 'undefined') {
        const active = deepActiveElement();
        if (
          active instanceof HTMLElement &&
          active !== document.body &&
          active !== document.documentElement &&
          !composedContains(this, active)
        ) {
          this.trigger = active;
        }
      }
    }
    this.toggleAttribute('data-maximized', this.maximizedEffective);
    this.toggleAttribute('data-minimized', this.minimized);
    if (this.minimized || changed.has('minimized')) scheduleWindowStack();
  }

  /** @internal Height of the collapsed surface, used by the minimized stack. */
  minimizedHeight(): number {
    const surface = this.shadowRoot?.querySelector<HTMLElement>('.window');
    return surface?.getBoundingClientRect().height || FALLBACK_MINIMIZED_HEIGHT;
  }

  /** @internal Applies the computed position from the minimized window stack. */
  applyStackLayout(inline: number, block: number, width: number): void {
    if (this.stackInline === inline && this.stackBlock === block && this.stackWidth === width) {
      return;
    }
    this.stackInline = inline;
    this.stackBlock = block;
    this.stackWidth = width;
    this.requestUpdate();
  }

  private viewportSize(): { width: number; height: number } {
    if (typeof window === 'undefined') return { width: 0, height: 0 };
    return {
      width: document.documentElement.clientWidth || window.innerWidth,
      height: document.documentElement.clientHeight || window.innerHeight,
    };
  }

  private clampPosition(): void {
    const viewport = this.viewportSize();
    const margin = 8;
    const maxX = Math.max(margin, viewport.width - this.width - margin);
    const maxY = Math.max(margin, viewport.height - this.height - margin);
    this.x = Math.min(Math.max(margin, this.x), maxX);
    this.y = Math.min(Math.max(margin, this.y), maxY);
  }

  private beginInteraction(event: PointerEvent, mode: 'move' | WindowResizeDirection): void {
    if (event.button !== 0) return;
    event.preventDefault();
    this.drag = {
      mode,
      startX: event.clientX,
      startY: event.clientY,
      windowX: Number.isFinite(this.x) ? this.x : 0,
      windowY: Number.isFinite(this.y) ? this.y : 0,
      width: this.width,
      height: this.height,
    };
    this.lastInteraction = mode === 'move' ? 'move' : 'resize';
    this.setAttribute('data-dragging', '');
    document.addEventListener('pointermove', this.handlePointerMove);
    document.addEventListener('pointerup', this.handlePointerUp);
    document.addEventListener('pointercancel', this.handlePointerUp);
  }

  private readonly handlePointerMove = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag) return;

    const viewport = this.viewportSize();
    const margin = 8;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const moving = drag.mode === 'move';
    const east = !moving && drag.mode.includes('e');
    const west = !moving && drag.mode.includes('w');
    const south = !moving && drag.mode.includes('s');
    const north = !moving && drag.mode.includes('n');

    let width = drag.width;
    let height = drag.height;
    if (east || west) {
      width = Math.max(this.minWidth, drag.width + (east ? dx : -dx));
      width = Math.min(width, viewport.width - margin * 2);
    }
    if (south || north) {
      height = Math.max(this.minHeight, drag.height + (south ? dy : -dy));
      height = Math.min(height, viewport.height - margin * 2);
    }

    let x = drag.windowX;
    let y = drag.windowY;
    if (drag.mode === 'move') {
      x = drag.windowX + dx;
      y = drag.windowY + dy;
    } else {
      if (west) x = drag.windowX + (drag.width - width);
      if (north) y = drag.windowY + (drag.height - height);
      x = Math.max(margin, x);
      y = Math.max(margin, y);
    }

    this.width = width;
    this.height = height;
    this.x = x;
    this.y = y;
    this.clampPosition();
    if (drag.mode === 'move') {
      this.emit('lm-drag', {
        x: this.x,
        y: this.y,
        clientX: event.clientX,
        clientY: event.clientY,
      });
    }
  };

  private readonly handlePointerUp = (): void => {
    if (!this.drag) return;
    const interaction = this.lastInteraction;
    this.drag = null;
    this.lastInteraction = null;
    this.removeAttribute('data-dragging');
    document.removeEventListener('pointermove', this.handlePointerMove);
    document.removeEventListener('pointerup', this.handlePointerUp);
    document.removeEventListener('pointercancel', this.handlePointerUp);

    if (interaction === 'move') this.emit('lm-move', { x: this.x, y: this.y });
    else if (interaction === 'resize') {
      this.emit('lm-resize', {
        x: this.x,
        y: this.y,
        width: this.width,
        height: this.height,
      });
    }
  };

  private readonly handleHeaderPointerDown = (event: PointerEvent): void => {
    if (!this.movable || this.maximizedEffective || this.minimized) return;
    const target = event.target as Element | null;
    if (target?.closest('button, a, input, select, textarea, [data-window-no-drag]')) return;
    this.beginInteraction(event, 'move');
  };

  private readonly handleHeaderKeydown = (event: KeyboardEvent): void => {
    if (!this.movable || this.maximizedEffective || this.minimized || !event.altKey) return;
    const step = event.shiftKey ? 32 : 8;
    if (event.key === 'ArrowLeft') this.x -= step;
    else if (event.key === 'ArrowRight') this.x += step;
    else if (event.key === 'ArrowUp') this.y -= step;
    else if (event.key === 'ArrowDown') this.y += step;
    else return;
    event.preventDefault();
    this.clampPosition();
  };

  private readonly handleResizePointerDown = (
    event: PointerEvent,
    direction: WindowResizeDirection,
  ): void => {
    if (!this.resizable || this.maximizedEffective || this.minimized) return;
    this.beginInteraction(event, direction);
  };

  private requestClose(reason: WindowCloseReason): void {
    if (!this.open) return;
    const allowed = this.emit('lm-before-close', { reason }, { cancelable: true });
    if (allowed.defaultPrevented) return;
    const trigger = this.trigger;
    this.trigger = null;
    this.open = false;
    this.emit('lm-close');
    if (trigger?.isConnected) trigger.focus();
  }

  private readonly handleClose = (): void => {
    this.requestClose('close');
  };

  private surfaceStyle(): string {
    if (this.maximizedEffective) {
      return 'inset: 0; inline-size: auto; block-size: auto';
    }

    if (this.minimized) {
      const viewport = this.viewportSize();
      const inline = Number.isFinite(this.stackInline) ? this.stackInline : STACK_MARGIN;
      const block = Number.isFinite(this.stackBlock)
        ? this.stackBlock
        : Math.max(STACK_MARGIN, viewport.height - STACK_MARGIN - FALLBACK_MINIMIZED_HEIGHT);
      const width =
        this.stackWidth ||
        Math.max(160, Math.min(MINIMIZED_WIDTH, viewport.width - STACK_MARGIN * 2));
      return `inset-inline-start: ${inline}px; inset-block-start: ${block}px; inline-size: ${width}px; block-size: var(--lm-window-header-height)`;
    }

    const x = Number.isFinite(this.x) ? this.x : 0;
    const y = Number.isFinite(this.y) ? this.y : 0;
    return `inset-inline-start: ${x}px; inset-block-start: ${y}px; inline-size: ${this.width}px; block-size: ${this.height}px`;
  }

  private renderControls() {
    const controls = [];
    if (this.minimizable && !this.minimized) {
      controls.push(
        html`<button
          part="control minimize"
          class="control"
          type="button"
          aria-label=${msg('Minimize', { id: 'window.minimize' })}
          @click=${() => this.minimize()}
        >
          −
        </button>`,
      );
    }

    if (this.minimized || (this.maximizable && this.viewport.current !== 'mobile')) {
      const restoring = this.minimized || this.maximized;
      controls.push(
        html`<button
          part="control ${restoring ? 'restore' : 'maximize'}"
          class="control"
          type="button"
          aria-label=${
            restoring
              ? msg('Restore', { id: 'window.restore' })
              : msg('Maximize', { id: 'window.maximize' })
          }
          @click=${() => (restoring ? this.restore() : this.maximize())}
        >
          ${restoring ? '❐' : '□'}
        </button>`,
      );
    }

    return controls;
  }

  protected override render() {
    if (!this.open || (this.minimized && this.noHeader)) return nothing;

    const name = this.label || this.heading || msg('Window', { id: 'window.label' });

    return html`
      <div
        part="window"
        class="window"
        role="dialog"
        aria-modal="false"
        aria-label=${name}
        style=${this.surfaceStyle()}
      >
        ${
          this.noHeader
            ? this.movable
              ? html`<div
                  part="drag-region"
                  class="drag-region"
                  @pointerdown=${this.handleHeaderPointerDown}
                ></div>`
              : nothing
            : html`<header
                part="header"
                class="header"
                tabindex="0"
                @pointerdown=${this.handleHeaderPointerDown}
                @keydown=${this.handleHeaderKeydown}
              >
                <slot name="header"><span part="title" class="title">${this.heading}</span></slot>
                <span part="actions" class="actions"><slot name="actions"></slot></span>
                ${this.renderControls()}
                ${
                  this.closable
                    ? html`<button
                        part="close"
                        class="close"
                        type="button"
                        aria-label=${msg('Close', { id: 'window.close' })}
                        @click=${this.handleClose}
                      >
                        ×
                      </button>`
                    : nothing
                }
              </header>`
        }
        <lm-scrollbar part="body" class="body" .focusable=${false}><slot></slot></lm-scrollbar>
        ${this.resizable ? this.renderResizeHandles() : nothing}
      </div>
    `;
  }

  private renderResizeHandles() {
    const directions: WindowResizeDirection[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
    return directions.map(
      (direction) =>
        html`<div
          part="resize-${direction}"
          class="resize resize-${direction}"
          aria-hidden="true"
          @pointerdown=${(event: PointerEvent) => this.handleResizePointerDown(event, direction)}
        ></div>`,
    );
  }
}

defineElement('lm-window', LmWindow);

declare global {
  interface HTMLElementTagNameMap {
    'lm-window': LmWindow;
  }
}
