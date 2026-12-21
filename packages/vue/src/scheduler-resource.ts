import { assignSlotNodes, type Slots } from '@lit-labs/vue-utils/wrapper-utils.js';
import { defineComponent, h } from 'vue';
import '@lumbre-ui/components/scheduler-resource';
import type { LmSchedulerResource } from '@lumbre-ui/components/scheduler-resource';

/** Vue wrapper for `<lm-scheduler-resource>`. */
export const SchedulerResource = defineComponent({
  name: 'SchedulerResource',
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    return () => h('lm-scheduler-resource', attrs, assignSlotNodes(slots as Slots));
  },
});

/** Element instance type for `<lm-scheduler-resource>`. */
export type SchedulerResourceElement = LmSchedulerResource;
