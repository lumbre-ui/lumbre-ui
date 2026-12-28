# Component Definition of Done checklist

Status: **audit**. Each row records the repository evidence for one public custom
element. Manual checks are listed per component after the matrix; an unchecked
manual box means the audit still needs a human pass before `1.0`.

## Criteria

| Gate | Evidence |
| --- | --- |
| Docs | Page under `docs/components/` with status, examples, API, accessibility and related links. |
| Preview | Default live example configured in `apps/site/src/docs/previews.ts` and mounted after the page title. |
| Playground | Configuration playground mapped in `apps/site/src/docs/component-pages.ts` and rendered before related links. |
| Unit | Unit test file next to the component source. |
| Browser | Browser test file next to the component source. |
| Axe | Browser test runs `expectAxeClean()` or `axe.run()`. |
| SSR | Fixture entry in `test-utils/ssr-fixture-manifest.ts`. |
| Size | Budget in `.size-limit.json` (subcomponents may inherit the parent entry budget). |
| Wrappers | React and Vue wrappers generated for the element. |
| Manual | Keyboard, screen reader, RTL, reduced motion, forced colors, locales, visual states and responsive modes. |

## Automated evidence matrix

`92/92` components have no automated gaps. Regenerate this
file with `node scripts/component-dod.mjs` after changing tests, docs or
playground mappings.

| Component | Docs | Preview | Playground | Unit | Browser | Axe | SSR | Size | Wrappers | Pending |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `lm-accordion` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-alert` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-badge` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-bitmap-editor` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 10 kB | ✓ | — |
| `lm-breadcrumb` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-breadcrumb-item` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB (parent) | ✓ | — |
| `lm-button` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-calendar` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-card` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-chart` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 9 kB | ✓ | — |
| `lm-checkbox` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-code` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 6 kB | ✓ | — |
| `lm-code-editor` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 14 kB | ✓ | — |
| `lm-color-picker` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 8 kB | ✓ | — |
| `lm-color-swatch` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-column` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-console` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-date-picker` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 8 kB | ✓ | — |
| `lm-date-range-picker` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 8 kB | ✓ | — |
| `lm-details` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-dialog` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-divider` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-drawer` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-dropzone` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-editor` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-empty-state` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-field` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-file-icon` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 6 kB | ✓ | — |
| `lm-file-picker` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 8 kB | ✓ | — |
| `lm-file-preview` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 8 kB | ✓ | — |
| `lm-financial-chart` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 12 kB | ✓ | — |
| `lm-flag` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-form` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-format-bytes` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-format-date` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-format-number` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-format-phone` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-grid` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-icon` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-image-editor` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 8 kB | ✓ | — |
| `lm-image-preview` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-input` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-kanban` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 10 kB | ✓ | — |
| `lm-keyboard` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-keyboard-key` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB (parent) | ✓ | — |
| `lm-list` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 10 kB | ✓ | — |
| `lm-map` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 8 kB | ✓ | — |
| `lm-markdown` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 12 kB | ✓ | — |
| `lm-media-player` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 8 kB | ✓ | — |
| `lm-menu` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 6 kB | ✓ | — |
| `lm-menu-item` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 6 kB (parent) | ✓ | — |
| `lm-option` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-page-grid` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-pagination` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-panel` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-panel-group` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 10 kB | ✓ | — |
| `lm-panel-zone` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 8 kB | ✓ | — |
| `lm-phone-input` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 10 kB | ✓ | — |
| `lm-popover` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-progress` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-prompt` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 6 kB | ✓ | — |
| `lm-radio` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-radio-group` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-relative-time` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-row` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-scheduler` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 24 kB | ✓ | — |
| `lm-scheduler-event` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-scheduler-resource` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 3 kB | ✓ | — |
| `lm-scheduler-slot` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-scrollbar` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-select` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 6 kB | ✓ | — |
| `lm-skeleton` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-slider` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-sparkline` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-spinner` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 2 kB | ✓ | — |
| `lm-svg-editor` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 16 kB | ✓ | — |
| `lm-switch` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-tab` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 6 kB (parent) | ✓ | — |
| `lm-table` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-tabs` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 6 kB | ✓ | — |
| `lm-terminal` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-textarea` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-time-list` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 6 kB | ✓ | — |
| `lm-time-picker` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 8 kB | ✓ | — |
| `lm-timezone-list` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 6 kB | ✓ | — |
| `lm-timezone-picker` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 8 kB | ✓ | — |
| `lm-toast` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-tooltip` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 4 kB | ✓ | — |
| `lm-tree` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 10 kB | ✓ | — |
| `lm-tree-item` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 10 kB (parent) | ✓ | — |
| `lm-vector-editor` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 10 kB | ✓ | — |
| `lm-window` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ 6 kB | ✓ | — |

## Manual audit checklist

Mark a component with `[x]` only after the manual gates are audited. The
checkbox state is preserved when this file is regenerated.

- [x] `lm-accordion` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-alert` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-badge` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-bitmap-editor` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-breadcrumb` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-breadcrumb-item` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-button` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-calendar` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-card` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-chart` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-checkbox` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-code` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-code-editor` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-color-picker` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-color-swatch` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-column` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-console` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-date-picker` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-date-range-picker` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-details` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-dialog` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-divider` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-drawer` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-dropzone` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-editor` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-empty-state` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-field` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-file-icon` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-file-picker` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-file-preview` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [ ] `lm-financial-chart` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-flag` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-form` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-format-bytes` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-format-date` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-format-number` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-format-phone` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-grid` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-icon` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-image-editor` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-image-preview` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-input` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [ ] `lm-kanban` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-keyboard` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-keyboard-key` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-list` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-map` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-markdown` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-media-player` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-menu` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-menu-item` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-option` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-page-grid` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-pagination` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-panel` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-panel-group` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-panel-zone` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-phone-input` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-popover` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-progress` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-prompt` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-radio` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-radio-group` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-relative-time` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-row` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [ ] `lm-scheduler` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [ ] `lm-scheduler-event` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [ ] `lm-scheduler-resource` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [ ] `lm-scheduler-slot` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-scrollbar` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-select` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-skeleton` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-slider` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-sparkline` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-spinner` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-svg-editor` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-switch` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-tab` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-table` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-tabs` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-terminal` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-textarea` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-time-list` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-time-picker` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-timezone-list` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-timezone-picker` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-toast` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-tooltip` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-tree` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-tree-item` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-vector-editor` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.
- [x] `lm-window` — keyboard/focus, screen reader/ARIA, RTL, reduced motion, forced colors, locales, visual states and responsive viewports.

## Playground

The standalone `/playground` route has been removed. Live configuration
playgrounds are embedded in each component page under `/docs`, mapped in
`apps/site/src/docs/component-pages.ts` and loaded lazily through
`apps/site/src/playground/loaders.ts`.
