import { assignSlotNodes, type Slots } from '@lit-labs/vue-utils/wrapper-utils.js';
import { defineComponent, h } from 'vue';
import '@lumbre-ui/components/scheduler';
import type { LmScheduler } from '@lumbre-ui/components/scheduler';

/** Vue wrapper for `<lm-scheduler>`. */
export const Scheduler = defineComponent({
  name: 'Scheduler',
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    return () => h('lm-scheduler', attrs, assignSlotNodes(slots as Slots));
  },
});

/** Element instance type for `<lm-scheduler>`. */
export type SchedulerElement = LmScheduler;
