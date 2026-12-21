import { assignSlotNodes, type Slots } from '@lit-labs/vue-utils/wrapper-utils.js';
import { defineComponent, h } from 'vue';
import '@lumbre-ui/components/kanban';
import type { LmKanban } from '@lumbre-ui/components/kanban';

/** Vue wrapper for `<lm-kanban>`. */
export const Kanban = defineComponent({
  name: 'Kanban',
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    return () => h('lm-kanban', attrs, assignSlotNodes(slots as Slots));
  },
});

/** Element instance type for `<lm-kanban>`. */
export type KanbanElement = LmKanban;
