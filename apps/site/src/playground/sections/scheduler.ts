// Generated from the playground demo sections. Each module owns its imports.
import '@lumbre-ui/components/scheduler';
import '@lumbre-ui/components/select';
import type { LmScheduler, LmSelect } from '@lumbre-ui/components';
import type {
  SchedulerEvent,
  SchedulerResource,
  SchedulerSlot,
  SchedulerView,
} from '@lumbre-ui/components/scheduler';

const markup = `
    <section class="section" data-page="scheduler">
      <h2>Scheduler</h2>
      <lm-scheduler
        id="scheduler-demo"
        label="Team schedule"
        view="week"
        date="2026-12-20"
        time-zone="UTC"
        locale="en-US"
        style="max-inline-size: 56rem"
      ></lm-scheduler>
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
      </div>
      <p id="scheduler-status" class="muted"></p>
    </section>

`;

const resources: SchedulerResource[] = [
  { id: 'room-a', title: 'Room A' },
  { id: 'room-b', title: 'Room B' },
];

const slots: SchedulerSlot[] = [
  {
    id: 'booking-1',
    start: '2026-12-20T10:00:00Z',
    end: '2026-12-20T10:30:00Z',
    resourceId: 'room-a',
    status: 'available',
  },
  {
    id: 'booking-2',
    start: '2026-12-20T16:00:00Z',
    end: '2026-12-20T16:30:00Z',
    resourceId: 'room-b',
    status: 'pending',
  },
];

const events: SchedulerEvent[] = [
  {
    id: 'consultation',
    title: 'Morning consultation',
    start: '2026-12-20T09:00:00Z',
    end: '2026-12-20T10:00:00Z',
    resourceId: 'room-a',
    status: 'confirmed',
    tone: 'success',
  },
  {
    id: 'review',
    title: 'Afternoon review',
    start: '2026-12-20T15:00:00Z',
    end: '2026-12-20T16:00:00Z',
    resourceId: 'room-b',
    status: 'tentative',
  },
  {
    id: 'conference',
    title: 'Conference',
    start: '2026-12-21',
    end: '2026-12-23',
    allDay: true,
    resourceId: 'room-a',
  },
];

export function render(): string {
  return markup;
}

export function setup(): void {
  const scheduler = document.querySelector<LmScheduler>('#scheduler-demo');
  const viewSelect = document.querySelector<LmSelect>('#scheduler-view');
  const dateSelect = document.querySelector<LmSelect>('#scheduler-date');
  const zoneSelect = document.querySelector<LmSelect>('#scheduler-time-zone');
  const overlapSelect = document.querySelector<LmSelect>('#scheduler-overlap');
  const status = document.querySelector<HTMLElement>('#scheduler-status');
  if (!scheduler) return;
  const target = scheduler;

  target.resources = resources;
  target.events = events;
  target.slots = slots;

  function updateStatus(): void {
    if (!status) return;
    status.textContent = `${target.resolvedView} · ${target.date} · ${target.resolvedTimeZone} · ${target.overlapStrategy}`;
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
  target.addEventListener('lm-scheduler-date-change', updateStatus);
  target.addEventListener('lm-scheduler-view-change', () => {
    if (viewSelect) viewSelect.value = target.resolvedView;
    updateStatus();
  });
  updateStatus();
}
