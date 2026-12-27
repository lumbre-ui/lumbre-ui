import { html, nothing } from 'lit';
import { defineElement, LumbreElement } from '@lumbre-ui/core';
import { enableLocaleUpdates, getLocale } from '@lumbre-ui/core/i18n';
import {
  safeSchedulerCssColor,
  schedulerEventStatus,
  schedulerEventStatusGlyph,
  schedulerEventStatusLabel,
  schedulerEventTimeLabel,
  schedulerEventTone,
} from '../scheduler/scheduler-format.js';
import type { SchedulerEvent } from '../scheduler/scheduler-types.js';
import { schedulerEventStyles } from './scheduler-event.styles.js';

/**
 * Presentational event piece of the scheduler family.
 *
 * It renders one controlled `SchedulerEvent` with its visible title, localized
 * time summary, non-color status cue and tone/color treatment. `lm-scheduler`
 * composes it for timed, all-day and month events; use it directly in custom
 * compositions with the same contract.
 *
 * @summary Presentational timed or all-day event with status and tone cues.
 *
 * @customElement lm-scheduler-event
 *
 * @slot - Custom event content; wins over `event.title` for visible copy.
 *
 * @part base - The event surface.
 * @part title - The visible event title.
 * @part time - The localized time or all-day summary.
 * @part status - The status cue and localized status text.
 * @part meta - The row containing time and status.
 * @part handle-start - Optional top resize handle when `interactive` is set.
 * @part handle-end - Optional bottom resize handle when `interactive` is set.
 *
 * @cssprop --lm-scheduler-event-bg - Event background.
 * @cssprop --lm-scheduler-event-fg - Event text color.
 * @cssprop --lm-scheduler-event-border - Event border color.
 * @cssprop --lm-scheduler-event-radius - Event corner radius.
 * @cssprop --lm-scheduler-event-stack-offset - Offset used by the stack overlap strategy.
 */
export class LmSchedulerEvent extends LumbreElement {
  static styles = schedulerEventStyles;

  static properties = {
    event: { attribute: false },
    selected: { type: Boolean, reflect: true },
    interactive: { type: Boolean, reflect: true },
    locale: { type: String },
    timeZone: { attribute: 'time-zone', type: String },
    cues: { type: Boolean, reflect: true },
    continuesBefore: { attribute: 'continues-before', type: Boolean, reflect: true },
    continuesAfter: { attribute: 'continues-after', type: Boolean, reflect: true },
  };

  /** Controlled event object to render; treated as read-only. */
  declare event: SchedulerEvent | null;
  /** Reflects selection styling and state. */
  declare selected: boolean;
  /** Shows optional resize handles used by interactive schedulers. */
  declare interactive: boolean;
  /** BCP 47 locale override for the time and status summary. */
  declare locale: string;
  /** IANA display time zone used for the time summary. */
  declare timeZone: string;
  /** Adds non-color pattern cues paired with the event tone. */
  declare cues: boolean;
  /** Indicates the event continues from an earlier day. */
  declare continuesBefore: boolean;
  /** Indicates the event continues into a later day. */
  declare continuesAfter: boolean;

  constructor() {
    super();
    this.event = null;
    this.selected = false;
    this.interactive = false;
    this.locale = '';
    this.timeZone = '';
    this.cues = false;
    this.continuesBefore = false;
    this.continuesAfter = false;
    enableLocaleUpdates(this);
  }

  private get resolvedLocale(): string {
    return this.locale || getLocale();
  }

  private accessibleLabel(): string {
    const event = this.event;
    if (!event) return '';
    const status = schedulerEventStatus(event);
    const parts = [
      event.title,
      schedulerEventTimeLabel(event, this.resolvedLocale, this.timeZone),
      schedulerEventStatusLabel(status),
      event.resourceId ?? '',
    ];
    return parts.filter(Boolean).join(' · ');
  }

  protected render() {
    const event = this.event;
    if (!event) {
      return html`<div part="base" class="base" data-empty></div>`;
    }
    const tone = schedulerEventTone(event);
    const status = schedulerEventStatus(event);
    const color = safeSchedulerCssColor(event.color);
    const statusLabel = schedulerEventStatusLabel(status);
    const timeLabel = schedulerEventTimeLabel(event, this.resolvedLocale, this.timeZone);
    const style = color
      ? `--lm-scheduler-event-custom: ${color}; --lm-scheduler-event-custom-bg: color-mix(in srgb, ${color} 16%, var(--lm-color-surface, #ffffff)); --lm-scheduler-event-custom-fg: color-mix(in srgb, ${color} 78%, var(--lm-color-text, #16181d));`
      : nothing;
    return html`
      <div
        part="base"
        class="base"
        role="group"
        aria-label=${this.accessibleLabel()}
        aria-current=${this.selected ? 'true' : nothing}
        data-tone=${tone}
        data-status=${status}
        ?data-cues=${this.cues}
        ?data-selected=${this.selected}
        style=${style}
      >
        <span part="title" class="title"><slot>${event.title ?? ''}</slot></span>
        <span part="meta" class="meta">
          ${timeLabel ? html`<span part="time" class="time">${timeLabel}</span>` : nothing}
          <span part="status" class="status">
            <span class="status-icon" aria-hidden="true">${schedulerEventStatusGlyph(status)}</span>
            <span class="status-text">${statusLabel}</span>
          </span>
        </span>
        ${
          this.interactive
            ? html`
                <span
                  part="handle-start"
                  class="handle handle-start"
                  data-scheduler-handle="start"
                  aria-hidden="true"
                ></span>
                <span
                  part="handle-end"
                  class="handle handle-end"
                  data-scheduler-handle="end"
                  aria-hidden="true"
                ></span>
              `
            : nothing
        }
      </div>
    `;
  }
}

defineElement('lm-scheduler-event', LmSchedulerEvent);

declare global {
  interface HTMLElementTagNameMap {
    'lm-scheduler-event': LmSchedulerEvent;
  }
}
