import * as React from 'react';
import { createComponent } from '@lit/react';
import { LmKanbanCard } from '@lumbre-ui/components/kanban';

/** React wrapper for `<lm-kanban-card>`. */
export const KanbanCard = createComponent({
  react: React,
  tagName: 'lm-kanban-card',
  elementClass: LmKanbanCard,
  displayName: 'KanbanCard',
});
