import * as React from 'react';
import { createComponent } from '@lit/react';
import { LmSchedulerSlot } from '@lumbre-ui/components/scheduler-slot';

/** React wrapper for `<lm-scheduler-slot>`. */
export const SchedulerSlot = createComponent({
  react: React,
  tagName: 'lm-scheduler-slot',
  elementClass: LmSchedulerSlot,
  displayName: 'SchedulerSlot',
});
