import { html, nothing } from 'lit';
import { defineElement, LumbreElement } from '@lumbre-ui/core';
import { enableLocaleUpdates, msg } from '@lumbre-ui/core/i18n';
import { safeSchedulerCssColor, schedulerResourceTone } from '../scheduler/scheduler-format.js';
import type { SchedulerResource } from '../scheduler/scheduler-types.js';
import { schedulerResourceStyles } from './scheduler-resource.styles.js';

/**
 * Presentational resource lane piece of the scheduler family.
 *
 * It renders one controlled `SchedulerResource` heading and exposes the lane
 * body through the default slot. `lm-scheduler` composes it for declared and
 * unassigned resource lanes; use it directly in custom compositions that share
 * the same contract.
 *
 * @summary Presentational resource lane with heading and body slot.
 *
 * @customElement lm-scheduler-resource
 *
 * @slot - Lane body content.
 * @slot header - Custom lane heading; wins over `resource.title` and subtitle.
 *
 * @part base - The lane surface.
 * @part header - The lane heading wrapper.
 * @part title - The resource heading.
 * @part subtitle - The optional resource subtitle.
 * @part body - The lane body wrapper around the default slot.
 *
 * @cssprop --lm-scheduler-bg - Lane background.
 * @cssprop --lm-scheduler-fg - Primary text color.
 * @cssprop --lm-scheduler-muted - Subtitle and secondary text.
 * @cssprop --lm-scheduler-border - Lane border color.
 * @cssprop --lm-scheduler-resource-width - Lane width in horizontal scheduler views.
 */
export class LmSchedulerResource extends LumbreElement {
  static styles = schedulerResourceStyles;

  static properties = {
    resource: { attribute: false },
    cues: { type: Boolean, reflect: true },
  };

  /** Controlled resource object to render; treated as read-only. */
  declare resource: SchedulerResource | null;
  /** Adds a non-color pattern cue paired with the resource tone. */
  declare cues: boolean;

  constructor() {
    super();
    this.resource = null;
    this.cues = false;
    enableLocaleUpdates(this);
  }

  private get headerLabel(): string {
    const parts: string[] = [];
    for (const child of Array.from(this.children ?? [])) {
      if (child.getAttribute('slot') !== 'header') continue;
      const text = child.textContent?.trim();
      if (text) parts.push(text);
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  private get label(): string {
    const header = this.headerLabel;
    if (header) return header;
    const title = this.resource?.title?.trim();
    return title || msg('Resource', { id: 'scheduler.resource' });
  }

  private readonly handleHeaderSlotChange = (): void => {
    this.requestUpdate();
  };

  protected render() {
    const resource = this.resource;
    const label = this.label;
    const tone = schedulerResourceTone(resource);
    const color = safeSchedulerCssColor(resource?.color);
    const subtitle = resource?.subtitle?.trim() ?? '';
    return html`
      <div
        part="base"
        class="base"
        role="group"
        aria-label=${label}
        data-tone=${tone}
        ?data-cues=${this.cues}
        style=${color ? `--lm-scheduler-resource-custom: ${color}` : nothing}
      >
        <div part="header" class="header">
          <slot name="header" @slotchange=${this.handleHeaderSlotChange}>
            <span part="title" class="title" role="heading" aria-level="3">${label}</span>
            ${subtitle ? html`<span part="subtitle" class="subtitle">${subtitle}</span>` : nothing}
          </slot>
        </div>
        <div part="body" class="body">
          <slot></slot>
        </div>
      </div>
    `;
  }
}

defineElement('lm-scheduler-resource', LmSchedulerResource);

declare global {
  interface HTMLElementTagNameMap {
    'lm-scheduler-resource': LmSchedulerResource;
  }
}
