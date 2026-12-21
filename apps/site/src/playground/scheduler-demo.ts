import type { LmDatePicker } from '@lumbre-ui/components/date-picker';
import type { LmDialog } from '@lumbre-ui/components/dialog';
import type { LmInput } from '@lumbre-ui/components/input';
import type { LmScheduler } from '@lumbre-ui/components/scheduler';
import type { LmSelect } from '@lumbre-ui/components/select';
import type { LmTimePicker } from '@lumbre-ui/components/time-picker';
import type { LmTimeZonePicker } from '@lumbre-ui/components/timezone-picker';
import type {
  SchedulerChangeDetail,
  SchedulerChangeProposal,
  SchedulerEvent,
  SchedulerEventStatus,
  SchedulerOpenDetail,
  SchedulerResource,
  SchedulerSlot,
  SchedulerTarget,
} from '@lumbre-ui/components/scheduler';

export interface SchedulerDemoUtils {
  addSchedulerDays(value: string, days: number): string;
  instantToZonedParts(
    value: string | number,
    timeZone: string,
  ): { date: string; minutes: number } | null;
  localDateTimeToInstant(date: string, time: string, timeZone: string): string | null;
  parseSchedulerInstant(value: string): number | null;
  isSchedulerDate(value: string): boolean;
}

export interface SetupSchedulerDemoOptions {
  root: ParentNode;
  prefix: string;
  editorPrefix?: string;
  utils: SchedulerDemoUtils;
}

export const schedulerDemoResources: SchedulerResource[] = [
  { id: 'room-a', title: 'Room A', subtitle: 'Second floor', tone: 'primary' },
  { id: 'room-b', title: 'Room B', subtitle: 'Studio', tone: 'success' },
];

export function createSchedulerDemoEvents(): SchedulerEvent[] {
  return [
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
      id: 'standup',
      title: 'Team stand-up',
      start: '2026-12-20T09:30:00Z',
      end: '2026-12-20T10:15:00Z',
      resourceId: 'room-a',
      status: 'tentative',
      tone: 'warning',
    },
    {
      id: 'deep-work',
      title: 'Deep work block',
      start: '2026-12-20T09:00:00Z',
      end: '2026-12-20T11:00:00Z',
      resourceId: 'room-b',
      status: 'confirmed',
      tone: 'primary',
    },
    {
      id: 'review',
      title: 'Afternoon review',
      start: '2026-12-20T15:00:00Z',
      end: '2026-12-20T16:00:00Z',
      resourceId: 'room-b',
      status: 'confirmed',
      tone: 'primary',
    },
    {
      id: 'workshop',
      title: 'Design workshop',
      start: '2026-12-20T15:30:00Z',
      end: '2026-12-20T16:45:00Z',
      resourceId: 'room-b',
      status: 'tentative',
      tone: 'warning',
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
}

export function createSchedulerDemoSlots(): SchedulerSlot[] {
  return [
    {
      id: 'booking-1',
      start: '2026-12-20T11:00:00Z',
      end: '2026-12-20T11:30:00Z',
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
    {
      id: 'booking-3',
      title: 'Maintenance',
      start: '2026-12-20T12:00:00Z',
      end: '2026-12-20T12:30:00Z',
      resourceId: 'room-a',
      status: 'unavailable',
    },
  ];
}

/** Markup for the host-composed event editor used by the scheduler demos. */
export function schedulerEditorMarkup(prefix: string): string {
  return `
  <lm-dialog id="${prefix}-dialog" layout="task" label="Schedule editor">
    <div class="demo-controls">
      <lm-input id="${prefix}-title" label="Title" required></lm-input>
      <lm-date-picker id="${prefix}-start-date" label="Start date" required></lm-date-picker>
      <lm-time-picker id="${prefix}-start-time" label="Start time" step="15" value="09:00"></lm-time-picker>
      <lm-date-picker id="${prefix}-end-date" label="End date" required></lm-date-picker>
      <lm-time-picker id="${prefix}-end-time" label="End time" step="15" value="10:00"></lm-time-picker>
      <lm-timezone-picker id="${prefix}-time-zone" label="Event time zone" value="UTC"></lm-timezone-picker>
      <lm-select id="${prefix}-resource" label="Resource" value="room-a">
        <option value="room-a">Room A</option>
        <option value="room-b">Room B</option>
      </lm-select>
      <lm-select id="${prefix}-status" label="Status" value="confirmed">
        <option value="confirmed">Confirmed</option>
        <option value="tentative">Tentative</option>
        <option value="cancelled">Cancelled</option>
      </lm-select>
    </div>
    <p id="${prefix}-error" class="muted" role="alert" hidden></p>
    <lm-button slot="footer" id="${prefix}-cancel" variant="ghost">Cancel</lm-button>
    <lm-button slot="footer" id="${prefix}-save">Save</lm-button>
  </lm-dialog>
  <lm-dialog id="${prefix}-discard" layout="dialog" label="Discard changes?">
    <p>Your changes to this schedule item have not been saved.</p>
    <lm-button slot="footer" id="${prefix}-keep" variant="ghost">Keep editing</lm-button>
    <lm-button slot="footer" id="${prefix}-discard-confirm" tone="danger">Discard</lm-button>
  </lm-dialog>`;
}

function clockFromMinutes(minutes: number): string {
  const total = Math.round(minutes);
  const normalized = ((total % 1440) + 1440) % 1440;
  const hour = Math.floor(normalized / 60);
  const minute = normalized % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function normalizedStatus(value: string | undefined): SchedulerEventStatus {
  return value === 'tentative' || value === 'cancelled' ? value : 'confirmed';
}

export function setupSchedulerDemo({
  root,
  prefix,
  editorPrefix = prefix,
  utils,
}: SetupSchedulerDemoOptions): void {
  const query = <T extends Element>(id: string): T | null => root.querySelector<T>(`#${id}`);
  const foundScheduler = query<LmScheduler>(`${prefix}-demo`);
  if (!foundScheduler) return;
  const scheduler: LmScheduler = foundScheduler;
  const editorQuery = <T extends Element>(name: string): T | null =>
    query<T>(`${editorPrefix}-${name}`);

  const dialog = editorQuery<LmDialog>('dialog');
  const discardDialog = editorQuery<LmDialog>('discard');
  const titleInput = editorQuery<LmInput>('title');
  const startDatePicker = editorQuery<LmDatePicker>('start-date');
  const startTimePicker = editorQuery<LmTimePicker>('start-time');
  const endDatePicker = editorQuery<LmDatePicker>('end-date');
  const endTimePicker = editorQuery<LmTimePicker>('end-time');
  const zonePicker = editorQuery<LmTimeZonePicker>('time-zone');
  const resourceSelect = editorQuery<LmSelect>('resource');
  const statusSelect = editorQuery<LmSelect>('status');
  const errorText = editorQuery<HTMLElement>('error');
  const cancelButton = editorQuery<HTMLElement>('cancel');
  const saveButton = editorQuery<HTMLElement>('save');
  const keepButton = editorQuery<HTMLElement>('keep');
  const discardButton = editorQuery<HTMLElement>('discard-confirm');
  const notice = query<HTMLElement>(`${prefix}-notice`);

  type EditorMode =
    | { kind: 'event'; id: string; allDay: boolean }
    | { kind: 'slot'; slotId: string; allDay: false }
    | { kind: 'range'; allDay: false };

  let events = createSchedulerDemoEvents();
  let slots = createSchedulerDemoSlots();
  let nextEventNumber = 1;
  let editing: EditorMode | null = null;
  let dirty = false;

  scheduler.resources = schedulerDemoResources;
  scheduler.events = events;
  scheduler.slots = slots;

  function setNotice(message: string): void {
    if (notice) notice.textContent = message;
  }

  function setError(message: string): void {
    if (!errorText) return;
    errorText.textContent = message;
    errorText.hidden = !message;
  }

  function markDirty(): void {
    if (dialog?.open) dirty = true;
  }

  function nextEventId(): string {
    let id = `event-${nextEventNumber}`;
    while (events.some((event) => event.id === id)) {
      nextEventNumber += 1;
      id = `event-${nextEventNumber}`;
    }
    nextEventNumber += 1;
    return id;
  }

  function rangesOverlap(
    start: string,
    end: string,
    allDay: boolean,
    otherStart: string,
    otherEnd: string,
    otherAllDay: boolean,
  ): boolean {
    if (allDay !== otherAllDay) return false;
    if (allDay) return start < otherEnd && otherStart < end;
    const startMs = utils.parseSchedulerInstant(start);
    const endMs = utils.parseSchedulerInstant(end);
    const otherStartMs = utils.parseSchedulerInstant(otherStart);
    const otherEndMs = utils.parseSchedulerInstant(otherEnd);
    if (startMs === null || endMs === null || otherStartMs === null || otherEndMs === null) {
      return false;
    }
    return startMs < otherEndMs && otherStartMs < endMs;
  }

  function proposalError(proposal: SchedulerChangeProposal, excludeId?: string): string | null {
    const allDay = Boolean(proposal.allDay);
    if (allDay) {
      if (
        !utils.isSchedulerDate(proposal.start) ||
        !utils.isSchedulerDate(proposal.end) ||
        proposal.end <= proposal.start
      ) {
        return 'The end must be after the start.';
      }
    } else {
      const startMs = utils.parseSchedulerInstant(proposal.start);
      const endMs = utils.parseSchedulerInstant(proposal.end);
      if (startMs === null || endMs === null || endMs <= startMs) {
        return 'The end must be after the start.';
      }
    }
    const overlap = events.some(
      (event) =>
        event.id !== excludeId &&
        (event.resourceId ?? '') === (proposal.resourceId ?? '') &&
        rangesOverlap(
          event.start,
          event.end,
          Boolean(event.allDay),
          proposal.start,
          proposal.end,
          allDay,
        ),
    );
    return overlap ? 'That time overlaps another event in this resource.' : null;
  }

  function fillTimedRange(start: string, end: string, zone: string): void {
    const startParts = utils.instantToZonedParts(start, zone);
    const endParts = utils.instantToZonedParts(end, zone);
    if (startParts && startDatePicker && startTimePicker) {
      startDatePicker.value = startParts.date;
      startTimePicker.value = clockFromMinutes(startParts.minutes);
    }
    if (endParts && endDatePicker && endTimePicker) {
      endDatePicker.value = endParts.date;
      endTimePicker.value = clockFromMinutes(endParts.minutes);
    }
  }

  function setTimeFieldsDisabled(disabled: boolean): void {
    if (startTimePicker) startTimePicker.disabled = disabled;
    if (endTimePicker) endTimePicker.disabled = disabled;
    if (startDatePicker) startDatePicker.disabled = false;
    if (endDatePicker) endDatePicker.disabled = false;
  }

  function openEditor(target: SchedulerTarget): void {
    if (!dialog) return;
    discardDialog?.hide();
    setError('');
    setNotice('');
    dirty = false;
    const zone = scheduler.resolvedTimeZone || 'UTC';
    if (zonePicker) zonePicker.value = zone;

    if (target.target === 'event') {
      const event = events.find((item) => item.id === target.event.id) ?? target.event;
      const allDay = Boolean(event.allDay);
      editing = { kind: 'event', id: event.id, allDay };
      if (titleInput) titleInput.value = event.title;
      if (resourceSelect) resourceSelect.value = event.resourceId ?? 'room-a';
      if (statusSelect) statusSelect.value = event.status ?? 'confirmed';
      setTimeFieldsDisabled(allDay);
      if (allDay) {
        if (startDatePicker) startDatePicker.value = event.start;
        if (endDatePicker) endDatePicker.value = utils.addSchedulerDays(event.end, -1);
        if (startTimePicker) startTimePicker.value = '00:00';
        if (endTimePicker) endTimePicker.value = '23:59';
      } else {
        fillTimedRange(event.start, event.end, zone);
      }
    } else if (target.target === 'slot') {
      const slot = slots.find((item) => item.id === target.slot.id) ?? target.slot;
      editing = { kind: 'slot', slotId: slot.id, allDay: false };
      setTimeFieldsDisabled(false);
      if (titleInput) titleInput.value = slot.title?.trim() || 'New booking';
      if (resourceSelect) resourceSelect.value = slot.resourceId ?? 'room-a';
      if (statusSelect) statusSelect.value = 'confirmed';
      fillTimedRange(slot.start, slot.end, zone);
    } else {
      editing = { kind: 'range', allDay: false };
      setTimeFieldsDisabled(false);
      if (titleInput) titleInput.value = 'New event';
      if (resourceSelect) resourceSelect.value = target.resourceId ?? 'room-a';
      if (statusSelect) statusSelect.value = 'confirmed';
      fillTimedRange(target.range.start, target.range.end, zone);
    }
    dirty = false;
    dialog.show();
    void dialog.updateComplete.then(() => titleInput?.focus());
  }

  function saveEditor(): void {
    if (!editing) return;
    const title = titleInput?.value.trim() ?? '';
    if (!title) {
      setError('Enter a title.');
      titleInput?.focus();
      return;
    }
    const resourceId = resourceSelect?.value || undefined;
    const status = normalizedStatus(statusSelect?.value);
    const zone = zonePicker?.value || scheduler.resolvedTimeZone || 'UTC';
    const startDateValue = startDatePicker?.value ?? '';
    const endDateValue = endDatePicker?.value ?? '';
    const currentEditing = editing;
    const allDay = currentEditing.allDay;
    const existing =
      currentEditing.kind === 'event'
        ? events.find((item) => item.id === currentEditing.id)
        : undefined;
    let start = '';
    let end = '';
    let geometryUnchanged: boolean;

    if (allDay) {
      if (!utils.isSchedulerDate(startDateValue) || !utils.isSchedulerDate(endDateValue)) {
        setError('Choose valid start and end dates.');
        return;
      }
      if (endDateValue < startDateValue) {
        setError('The end date must not be before the start date.');
        return;
      }
      start = startDateValue;
      end = utils.addSchedulerDays(endDateValue, 1);
      geometryUnchanged = Boolean(
        existing &&
        existing.start === start &&
        existing.end === end &&
        Boolean(existing.allDay) &&
        (existing.resourceId ?? '') === (resourceId ?? ''),
      );
      if (!geometryUnchanged) {
        const overlap = events.some(
          (event) =>
            event.id !== existing?.id &&
            (event.resourceId ?? '') === (resourceId ?? '') &&
            Boolean(event.allDay) &&
            rangesOverlap(event.start, event.end, true, start, end, true),
        );
        if (overlap) {
          setError('That date overlaps another all-day event in this resource.');
          return;
        }
      }
    } else {
      if (!utils.isSchedulerDate(startDateValue) || !utils.isSchedulerDate(endDateValue)) {
        setError('Choose valid start and end dates.');
        return;
      }
      const startIso = utils.localDateTimeToInstant(
        startDateValue,
        startTimePicker?.value ?? '',
        zone,
      );
      const endIso = utils.localDateTimeToInstant(endDateValue, endTimePicker?.value ?? '', zone);
      if (!startIso || !endIso) {
        setError('That local time is skipped by a daylight-saving transition.');
        return;
      }
      const startMs = utils.parseSchedulerInstant(startIso);
      const endMs = utils.parseSchedulerInstant(endIso);
      if (startMs === null || endMs === null || endMs <= startMs) {
        setError('The end must be after the start.');
        return;
      }
      start = startIso;
      end = endIso;
      geometryUnchanged = Boolean(
        existing &&
        !existing.allDay &&
        utils.parseSchedulerInstant(existing.start) === startMs &&
        utils.parseSchedulerInstant(existing.end) === endMs &&
        (existing.resourceId ?? '') === (resourceId ?? ''),
      );
      if (geometryUnchanged && existing) {
        start = existing.start;
        end = existing.end;
      } else {
        const error = proposalError({ start, end, allDay: false, resourceId }, existing?.id);
        if (error) {
          setError(error);
          return;
        }
      }
    }

    const nextEvent: SchedulerEvent = {
      ...existing,
      id: existing?.id ?? nextEventId(),
      title,
      start,
      end,
      allDay,
      resourceId,
      status,
      tone: existing?.tone ?? 'primary',
    };
    if (currentEditing.kind === 'event') {
      events = events.map((event) => (event.id === existing?.id ? nextEvent : event));
    } else {
      events = [...events, nextEvent];
      if (currentEditing.kind === 'slot') {
        const slotId = currentEditing.slotId;
        slots = slots.filter((slot) => slot.id !== slotId);
        scheduler.slots = slots;
      }
    }
    scheduler.events = events;
    dirty = false;
    setError('');
    dialog?.hide();
    setNotice(`Saved "${nextEvent.title}".`);
    void scheduler.updateComplete.then(() => scheduler.focusEvent(nextEvent.id));
  }

  scheduler.addEventListener('lm-schedule-open', (event) => {
    const detail = (event as CustomEvent<SchedulerOpenDetail>).detail;
    openEditor(detail);
  });

  scheduler.addEventListener('lm-schedule-change', (event) => {
    const detail = (event as CustomEvent<SchedulerChangeDetail>).detail;
    const error = proposalError(detail.next, detail.event?.id);
    if (error) {
      event.preventDefault();
      setError(error);
      setNotice(error);
      return;
    }
    if (detail.event) {
      const existing = detail.event;
      const updated: SchedulerEvent = {
        ...existing,
        start: detail.next.start,
        end: detail.next.end,
        allDay: Boolean(detail.next.allDay),
        resourceId: detail.next.resourceId,
        title: detail.next.title ?? existing.title,
        status: detail.next.status ?? existing.status,
        tone: detail.next.tone ?? existing.tone,
        color: detail.next.color ?? existing.color,
        metadata: detail.next.metadata ?? existing.metadata,
      };
      events = events.map((item) => (item.id === existing.id ? updated : item));
      setNotice(`Updated "${updated.title}".`);
    } else {
      const created: SchedulerEvent = {
        id: nextEventId(),
        title: detail.next.title?.trim() || 'New event',
        start: detail.next.start,
        end: detail.next.end,
        allDay: Boolean(detail.next.allDay),
        resourceId: detail.next.resourceId,
        status: detail.next.status ?? 'confirmed',
        tone: detail.next.tone ?? 'primary',
      };
      events = [...events, created];
      setNotice(`Created "${created.title}".`);
    }
    setError('');
    scheduler.events = events;
  });

  dialog?.addEventListener('lm-before-close', (event) => {
    if (!dirty) return;
    event.preventDefault();
    discardDialog?.show();
  });
  dialog?.addEventListener('lm-close', () => {
    editing = null;
    dirty = false;
    setError('');
  });
  dialog?.addEventListener('lm-change', markDirty);
  dialog?.addEventListener('input', markDirty);
  cancelButton?.addEventListener('click', () => dialog?.hide());
  saveButton?.addEventListener('click', saveEditor);
  keepButton?.addEventListener('click', () => {
    discardDialog?.hide();
    void dialog?.updateComplete.then(() => titleInput?.focus());
  });
  discardButton?.addEventListener('click', () => {
    dirty = false;
    discardDialog?.hide();
    dialog?.hide();
  });
}
