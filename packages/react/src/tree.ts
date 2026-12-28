import * as React from 'react';
import { createComponent } from '@lit/react';
import { LmTree } from '@lumbre-ui/components/tree';

/** React wrapper for `<lm-tree>`. */
export const Tree = createComponent({
  react: React,
  tagName: 'lm-tree',
  elementClass: LmTree,
  displayName: 'Tree',
  events: {
    onLmChange: 'lm-change',
    onLmExpand: 'lm-expand',
    onLmEditStart: 'lm-edit-start',
    onLmEditCommit: 'lm-edit-commit',
    onLmEditCancel: 'lm-edit-cancel',
    onLmDrop: 'lm-drop',
  },
});
