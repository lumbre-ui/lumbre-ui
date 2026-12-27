import * as React from 'react';
import { createComponent } from '@lit/react';
import { LmScheduler } from '@lumbre-ui/components/scheduler';

/** React wrapper for `<lm-scheduler>`. */
export const Scheduler = createComponent({
  react: React,
  tagName: 'lm-scheduler',
  elementClass: LmScheduler,
  displayName: 'Scheduler',
  events: {
    onLmSchedulerViewChange: 'lm-scheduler-view-change',
    onLmSchedulerDateChange: 'lm-scheduler-date-change',
    onLmScheduleSelect: 'lm-schedule-select',
    onLmScheduleOpen: 'lm-schedule-open',
    onLmScheduleChange: 'lm-schedule-change',
  },
});
