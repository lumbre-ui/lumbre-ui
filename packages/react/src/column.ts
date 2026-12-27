import * as React from 'react';
import { createComponent } from '@lit/react';
import { LmColumn } from '@lumbre-ui/components/column';

/** React wrapper for `<lm-column>`. */
export const Column = createComponent({
  react: React,
  tagName: 'lm-column',
  elementClass: LmColumn,
  displayName: 'Column',
  events: {
    onLmColumnCollapseRequest: 'lm-column-collapse-request',
    onLmColumnCollapse: 'lm-column-collapse',
  },
});
