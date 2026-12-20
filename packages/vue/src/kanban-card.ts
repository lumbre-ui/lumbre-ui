import { assignSlotNodes, type Slots } from '@lit-labs/vue-utils/wrapper-utils.js';
import { defineComponent, h } from 'vue';
import '@lumbre-ui/components/kanban';
import type { LmKanbanCard } from '@lumbre-ui/components/kanban';

/** Vue wrapper for `<lm-kanban-card>`. */
export const KanbanCard = defineComponent({
  name: 'KanbanCard',
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    return () => h('lm-kanban-card', attrs, assignSlotNodes(slots as Slots));
  },
});

/** Element instance type for `<lm-kanban-card>`. */
export type KanbanCardElement = LmKanbanCard;
