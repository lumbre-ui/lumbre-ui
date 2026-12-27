import * as React from 'react';
import { createComponent } from '@lit/react';
import { LmWindow } from '@lumbre-ui/components/window';

/** React wrapper for `<lm-window>`. */
export const Window = createComponent({
  react: React,
  tagName: 'lm-window',
  elementClass: LmWindow,
  displayName: 'Window',
  events: {
    onLmBeforeClose: 'lm-before-close',
    onLmClose: 'lm-close',
    onLmDrag: 'lm-drag',
    onLmMove: 'lm-move',
    onLmResize: 'lm-resize',
    onLmMaximize: 'lm-maximize',
    onLmMinimize: 'lm-minimize',
    onLmRestore: 'lm-restore',
  },
});
