import { assignSlotNodes, type Slots } from '@lit-labs/vue-utils/wrapper-utils.js';
import { defineComponent, h } from 'vue';
import '@lumbre-ui/components/scheduler-slot';
import type { LmSchedulerSlot } from '@lumbre-ui/components/scheduler-slot';

/** Vue wrapper for `<lm-scheduler-slot>`. */
export const SchedulerSlot = defineComponent({
  name: 'SchedulerSlot',
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    return () => h('lm-scheduler-slot', attrs, assignSlotNodes(slots as Slots));
  },
});

/** Element instance type for `<lm-scheduler-slot>`. */
export type SchedulerSlotElement = LmSchedulerSlot;
