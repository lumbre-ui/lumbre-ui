import * as React from 'react';
import { createComponent } from '@lit/react';
import { LmKanban } from '@lumbre-ui/components/kanban';

/** React wrapper for `<lm-kanban>`. */
export const Kanban = createComponent({
  react: React,
  tagName: 'lm-kanban',
  elementClass: LmKanban,
  displayName: 'Kanban',
  events: {
    onLmBeforeCardMove: 'lm-before-card-move',
    onLmCardMove: 'lm-card-move',
    onLmCardActivate: 'lm-card-activate',
    onLmBeforeColumnMove: 'lm-before-column-move',
    onLmColumnMove: 'lm-column-move',
  },
});
