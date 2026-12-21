import { html, nothing } from 'lit';
import { defineElement, LumbreElement } from '@lumbre-ui/core';
import { enableLocaleUpdates, getLocale } from '@lumbre-ui/core/i18n';
import {
  SCHEDULER_TONES,
  safeSchedulerCssColor,
  schedulerSlotStatus,
  schedulerSlotStatusGlyph,
  schedulerSlotStatusLabel,
  schedulerSlotTimeLabel,
  schedulerSlotTone,
} from '../scheduler/scheduler-format.js';
import type { SchedulerSlot } from '../scheduler/scheduler-types.js';
import { schedulerSlotStyles } from './scheduler-slot.styles.js';

/**
 * Presentational availability or booking slot piece of the scheduler family.
 *
 * It renders one controlled `SchedulerSlot` range with its label, localized
 * time summary and non-color availability state. `lm-scheduler` composes it for
 * bookable slots; use it directly in custom compositions with the same
 * contract.
 *
 * @summary Presentational availability or booking slot with a status cue.
 *
 * @customElement lm-scheduler-slot
 *
 * @slot - Custom slot label; wins over `slot.title` for visible copy.
 *
 * @part base - The slot surface.
 * @part label - The visible slot title when provided.
 * @part status - The availability cue and localized status text.
 *
 * @cssprop --lm-scheduler-fg - Slot text color.
 * @cssprop --lm-scheduler-slot-bg - Slot surface background.
 * @cssprop --lm-scheduler-slot-available - Available slot accent.
 * @cssprop --lm-scheduler-slot-unavailable - Unavailable slot accent.
 * @cssprop --lm-scheduler-slot-pending - Pending slot accent.
 */
export class LmSchedulerSlot extends LumbreElement {
  static styles = schedulerSlotStyles;

  static properties = {
    slot: { attribute: false },
    locale: { type: String },
    timeZone: { attribute: 'time-zone', type: String },
    cues: { type: Boolean, reflect: true },
    selected: { type: Boolean, reflect: true },
  };

  /**
   * Controlled slot object to render; treated as read-only.
   *
   * @type {SchedulerSlot | null}
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  declare slot: any;
  /** BCP 47 locale override for the time and status summary. */
  declare locale: string;
  /** IANA display time zone used for the time summary. */
  declare timeZone: string;
  /** Adds non-color pattern cues paired with the slot tone. */
  declare cues: boolean;
  /** Reflects selection styling and state. */
  declare selected: boolean;

  constructor() {
    super();
    this.slot = null;
    this.locale = '';
    this.timeZone = '';
    this.cues = false;
    this.selected = false;
    enableLocaleUpdates(this);
  }

  private get resolvedLocale(): string {
    return this.locale || getLocale();
  }

  private accessibleLabel(slot: SchedulerSlot | null): string {
    if (!slot) return '';
    const title = slot.title?.trim() ?? '';
    const statusLabel = schedulerSlotStatusLabel(schedulerSlotStatus(slot));
    const parts = [
      title || statusLabel,
      title ? statusLabel : '',
      schedulerSlotTimeLabel(slot, this.resolvedLocale, this.timeZone),
      slot.resourceId ?? '',
    ];
    return parts.filter(Boolean).join(' · ');
  }

  protected render() {
    const slot = this.slot;
    if (!slot) {
      return html`<div part="base" class="base" data-empty></div>`;
    }
    const status = schedulerSlotStatus(slot);
    const tone = schedulerSlotTone(slot);
    const explicitTone = slot.tone !== undefined && SCHEDULER_TONES.includes(slot.tone);
    const color = safeSchedulerCssColor(slot.color);
    const statusLabel = schedulerSlotStatusLabel(status);
    const title = slot.title?.trim() ?? '';
    const style = color
      ? `--lm-scheduler-slot-accent: ${color}; --lm-scheduler-slot-custom: ${color};`
      : nothing;
    return html`
      <div
        part="base"
        class="base"
        role="group"
        aria-label=${this.accessibleLabel(slot)}
        aria-current=${this.selected ? 'true' : nothing}
        data-status=${status}
        data-tone=${tone}
        ?data-tone-explicit=${explicitTone}
        ?data-cues=${this.cues}
        ?data-selected=${this.selected}
        style=${style}
      >
        <span part="label" class="label"><slot>${title}</slot></span>
        <span part="status" class="status">
          <span class="status-icon" aria-hidden="true">${schedulerSlotStatusGlyph(status)}</span>
          <span class="status-text">${statusLabel}</span>
        </span>
      </div>
    `;
  }
}

defineElement('lm-scheduler-slot', LmSchedulerSlot);

declare global {
  interface HTMLElementTagNameMap {
    'lm-scheduler-slot': LmSchedulerSlot;
  }
}
