import * as React from 'react';
import { createComponent } from '@lit/react';
import { LmFinancialChart } from '@lumbre-ui/components/financial-chart';

/** React wrapper for `<lm-financial-chart>`. */
export const FinancialChart = createComponent({
  react: React,
  tagName: 'lm-financial-chart',
  elementClass: LmFinancialChart,
  displayName: 'FinancialChart',
});
