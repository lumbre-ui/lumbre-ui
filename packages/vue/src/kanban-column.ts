import { assignSlotNodes, type Slots } from '@lit-labs/vue-utils/wrapper-utils.js';
import { defineComponent, h } from 'vue';
import '@lumbre-ui/components/kanban';
import type { LmKanbanColumn } from '@lumbre-ui/components/kanban';

/** Vue wrapper for `<lm-kanban-column>`. */
export const KanbanColumn = defineComponent({
  name: 'KanbanColumn',
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    return () => h('lm-kanban-column', attrs, assignSlotNodes(slots as Slots));
  },
});

/** Element instance type for `<lm-kanban-column>`. */
export type KanbanColumnElement = LmKanbanColumn;
