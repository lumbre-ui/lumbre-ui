import * as React from 'react';
import { createComponent } from '@lit/react';
import { LmKanbanColumn } from '@lumbre-ui/components/kanban';

/** React wrapper for `<lm-kanban-column>`. */
export const KanbanColumn = createComponent({
  react: React,
  tagName: 'lm-kanban-column',
  elementClass: LmKanbanColumn,
  displayName: 'KanbanColumn',
  events: {
    onLmColumnCollapseRequest: 'lm-column-collapse-request',
    onLmColumnCollapse: 'lm-column-collapse',
  },
});
