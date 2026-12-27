import { assignSlotNodes, type Slots } from '@lit-labs/vue-utils/wrapper-utils.js';
import { defineComponent, h } from 'vue';
import '@lumbre-ui/components/financial-chart';
import type { LmFinancialChart } from '@lumbre-ui/components/financial-chart';

/** Vue wrapper for `<lm-financial-chart>`. */
export const FinancialChart = defineComponent({
  name: 'FinancialChart',
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    return () => h('lm-financial-chart', attrs, assignSlotNodes(slots as Slots));
  },
});

/** Element instance type for `<lm-financial-chart>`. */
export type FinancialChartElement = LmFinancialChart;
