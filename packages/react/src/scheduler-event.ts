import * as React from 'react';
import { createComponent } from '@lit/react';
import { LmSchedulerEvent } from '@lumbre-ui/components/scheduler-event';

/** React wrapper for `<lm-scheduler-event>`. */
export const SchedulerEvent = createComponent({
  react: React,
  tagName: 'lm-scheduler-event',
  elementClass: LmSchedulerEvent,
  displayName: 'SchedulerEvent',
});
