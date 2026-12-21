import * as React from 'react';
import { createComponent } from '@lit/react';
import { LmSchedulerResource } from '@lumbre-ui/components/scheduler-resource';

/** React wrapper for `<lm-scheduler-resource>`. */
export const SchedulerResource = createComponent({
  react: React,
  tagName: 'lm-scheduler-resource',
  elementClass: LmSchedulerResource,
  displayName: 'SchedulerResource',
});
