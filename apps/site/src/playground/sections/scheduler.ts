import '@lumbre-ui/components/button';
import '@lumbre-ui/components/date-picker';
import '@lumbre-ui/components/dialog';
import '@lumbre-ui/components/input';
import '@lumbre-ui/components/scheduler';
import '@lumbre-ui/components/select';
import '@lumbre-ui/components/switch';
import '@lumbre-ui/components/time-picker';
import '@lumbre-ui/components/timezone-picker';
import {
  addSchedulerDays,
  instantToZonedParts,
  isSchedulerDate,
  localDateTimeToInstant,
  parseSchedulerInstant,
} from '@lumbre-ui/components/scheduler';
import type { LmScheduler } from '@lumbre-ui/components/scheduler';
import type { LmSelect } from '@lumbre-ui/components/select';
import type { LmSwitch } from '@lumbre-ui/components/switch';
import type { SchedulerView } from '@lumbre-ui/components/scheduler';
import { schedulerEditorMarkup, setupSchedulerDemo } from '../scheduler-demo.js';

const markup = `
    <section class="section" data-page="scheduler">
      <h2>Scheduler</h2>
      <p class="muted">
        Week and agenda views with resource lanes, overlapping events and booking slots. Double-click
        an event, slot or empty cell (or press Enter on a focused item) to edit it in the composed
        dialog; drag to move, resize, switch resource or create a range. Use the header controls or
        configuration to navigate, switch views and change the display time zone.
      </p>
      <lm-scheduler
        id="scheduler-demo"
        label="Team schedule"
        view="week"
        date="2026-12-20"
        time-zone="UTC"
        locale="en-US"
        interactive
        cues
        style="margin-block-start: var(--lm-space-4); max-inline-size: 56rem"
      ></lm-scheduler>
      <p id="scheduler-notice" class="muted" role="status"></p>
    </section>

    <section class="section" data-page="scheduler">
      <h2>Configuration</h2>
      <div class="demo-controls">
        <lm-select id="scheduler-view" label="View" value="week">
          <option value="day">Day</option>
          <option value="week">Week</option>
          <option value="month">Month</option>
          <option value="agenda">Agenda</option>
        </lm-select>
        <lm-select id="scheduler-date" label="Date" value="2026-12-20">
          <option value="2026-12-20">2026-12-20</option>
          <option value="2026-12-21">2026-12-21</option>
          <option value="2027-01-15">2027-01-15</option>
        </lm-select>
        <lm-select id="scheduler-time-zone" label="Time zone" value="UTC">
          <option value="UTC">UTC</option>
          <option value="Europe/Madrid">Europe/Madrid</option>
          <option value="America/New_York">America/New_York</option>
        </lm-select>
        <lm-select id="scheduler-overlap" label="Overlap" value="columns">
          <option value="columns">Columns</option>
          <option value="stack">Stack</option>
        </lm-select>
        <lm-switch id="scheduler-interactive" label="Interactive gestures" checked></lm-switch>
        <lm-switch id="scheduler-cues" label="Non-color pattern cues" checked></lm-switch>
      </div>
      <p id="scheduler-status" class="muted" style="margin-block-start: var(--lm-space-3)"></p>
      ${schedulerEditorMarkup('scheduler-editor')}
    </section>

`;

export function render(): string {
  return markup;
}

export function setup(): void {
  const scheduler = document.querySelector<LmScheduler>('#scheduler-demo');
  const viewSelect = document.querySelector<LmSelect>('#scheduler-view');
  const dateSelect = document.querySelector<LmSelect>('#scheduler-date');
  const zoneSelect = document.querySelector<LmSelect>('#scheduler-time-zone');
  const overlapSelect = document.querySelector<LmSelect>('#scheduler-overlap');
  const interactiveSwitch = document.querySelector<LmSwitch>('#scheduler-interactive');
  const cuesSwitch = document.querySelector<LmSwitch>('#scheduler-cues');
  const status = document.querySelector<HTMLElement>('#scheduler-status');
  if (!scheduler) return;
  const target = scheduler;
  target.interactive = true;
  target.cues = true;

  setupSchedulerDemo({
    root: target.closest('[data-playground-body]') ?? document,
    prefix: 'scheduler',
    editorPrefix: 'scheduler-editor',
    utils: {
      addSchedulerDays,
      instantToZonedParts: (value, zone) => instantToZonedParts(value, zone),
      localDateTimeToInstant: (date, time, zone) => localDateTimeToInstant(date, time, zone),
      parseSchedulerInstant,
      isSchedulerDate,
    },
  });

  function updateStatus(): void {
    if (!status) return;
    status.textContent = `${target.resolvedView} · ${target.date} · ${target.resolvedTimeZone} · ${target.overlapStrategy} · ${
      target.interactive ? 'interactive' : 'read-only'
    }${target.cues ? ' · cues' : ''}`;
  }

  viewSelect?.addEventListener('lm-change', () => {
    target.view = (viewSelect?.value ?? 'week') as SchedulerView;
    updateStatus();
  });
  dateSelect?.addEventListener('lm-change', () => {
    target.date = dateSelect?.value || '2026-12-20';
    updateStatus();
  });
  zoneSelect?.addEventListener('lm-change', () => {
    target.timeZone = zoneSelect?.value || 'UTC';
    updateStatus();
  });
  overlapSelect?.addEventListener('lm-change', () => {
    target.overlapStrategy = overlapSelect?.value === 'stack' ? 'stack' : 'columns';
    updateStatus();
  });
  if (interactiveSwitch) {
    interactiveSwitch.checked = target.interactive;
    interactiveSwitch.addEventListener('lm-change', () => {
      target.interactive = interactiveSwitch.checked;
      updateStatus();
    });
  }
  if (cuesSwitch) {
    cuesSwitch.checked = target.cues;
    cuesSwitch.addEventListener('lm-change', () => {
      target.cues = cuesSwitch.checked;
      updateStatus();
    });
  }
  target.addEventListener('lm-scheduler-date-change', updateStatus);
  target.addEventListener('lm-scheduler-view-change', () => {
    if (viewSelect) viewSelect.value = target.resolvedView;
    updateStatus();
  });
  updateStatus();
}
