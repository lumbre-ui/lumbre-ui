import * as React from 'react';
import { createComponent } from '@lit/react';
import { LmTreeItem } from '@lumbre-ui/components/tree';

/** React wrapper for `<lm-tree-item>`. */
export const TreeItem = createComponent({
  react: React,
  tagName: 'lm-tree-item',
  elementClass: LmTreeItem,
  displayName: 'TreeItem',
  events: {
    onLmToggle: 'lm-toggle',
    onLmEditStart: 'lm-edit-start',
    onLmEditCommit: 'lm-edit-commit',
    onLmEditCancel: 'lm-edit-cancel',
  },
});
