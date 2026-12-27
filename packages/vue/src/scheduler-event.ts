import { assignSlotNodes, type Slots } from '@lit-labs/vue-utils/wrapper-utils.js';
import { defineComponent, h } from 'vue';
import '@lumbre-ui/components/scheduler-event';
import type { LmSchedulerEvent } from '@lumbre-ui/components/scheduler-event';

/** Vue wrapper for `<lm-scheduler-event>`. */
export const SchedulerEvent = defineComponent({
  name: 'SchedulerEvent',
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    return () => h('lm-scheduler-event', attrs, assignSlotNodes(slots as Slots));
  },
});

/** Element instance type for `<lm-scheduler-event>`. */
export type SchedulerEventElement = LmSchedulerEvent;
