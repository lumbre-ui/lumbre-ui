import * as React from 'react';
import { createComponent } from '@lit/react';
import { LmList } from '@lumbre-ui/components/list';

/** React wrapper for `<lm-list>`. */
export const List = createComponent({
  react: React,
  tagName: 'lm-list',
  elementClass: LmList,
  displayName: 'List',
  events: {
    onLmChange: 'lm-change',
    onLmEditStart: 'lm-edit-start',
    onLmEditCommit: 'lm-edit-commit',
    onLmEditCancel: 'lm-edit-cancel',
    onLmDrop: 'lm-drop',
  },
});
