# Component catalog

Status: **review**. This page records what each public element is for, what it
composes with and whether it is worth keeping before `1.0`.

Decision values:

- **Keep**: clear primitive or recurring behavior.
- **Keep (experimental)**: valid, but still needs validation with pilot apps.
- **Review**: works, but could be replaced by composition or plain CSS.
- **Dropped**: removed from the catalog.

## Foundations

| Tag                  | Use                                            | Composes with                  | Decision            |
| -------------------- | ---------------------------------------------- | ------------------------------ | ------------------- |
| `lm-icon`            | Icon from the original Lumbre UI set           | Buttons, fields, lists, menus  | Keep                |
| `lm-file-icon`       | MIME-aware file icon with extension badge      | File preview, lists, tables    | Keep (experimental) |
| `lm-file-preview`    | Extensible preview with an icon fallback       | File picker, galleries         | Keep (experimental) |
| `lm-code`            | Read-only code block with opt-in highlighting  | Docs, file preview, editors    | Keep (experimental) |
| `lm-code-editor`     | Text/code editor with pluggable engines        | Code, file preview, panels     | Keep (experimental) |
| `lm-svg-editor`      | SVG source editor with sanitized live preview  | Icons, illustrations, docs     | Keep (experimental) |
| `lm-vector-editor`   | JSON vector canvas with snapping and history   | Diagrams, drawing tools        | Keep (experimental) |
| `lm-image-editor`    | Image transform/adjustment editor              | Media pages, avatars, docs     | Keep (experimental) |
| `lm-image-preview`   | Image preview with transparency and metadata   | SVG editor, uploads, galleries | Keep (experimental) |
| `lm-bitmap-editor`   | Pixel bitmap editor with effects and file I/O  | Photo editing, annotations     | Keep (experimental) |
| `lm-console`         | Read-only output with severity levels          | REPL, panels, docs             | Keep (experimental) |
| `lm-chart`           | Accessible chart with opt-in renderers         | Dashboards, tables, reports    | Keep (experimental) |
| `lm-financial-chart` | Financial OHLC chart with candlestick/OHLC     | Dashboards, markets, reports   | Keep (experimental) |
| `lm-sparkline`       | Compact inline trend without chart chrome      | Tables, metrics, cards         | Keep (experimental) |
| `lm-media-player`    | Accessible audio/video with opt-in streaming   | Media pages, records, docs     | Keep (experimental) |
| `lm-map`             | Agnostic map surface with MapLibre adapter     | Dashboards, geo forms, search  | Keep (experimental) |
| `lm-markdown`        | Safe Markdown preview from a neutral AST       | Code, file preview, docs       | Keep (experimental) |
| `lm-editor`          | Thin editor host for custom surfaces           | Code editor, panels, windows   | Keep (experimental) |
| `lm-flag`            | Offline country flag by ISO code               | Phone input, lists, tables     | Keep (experimental) |
| `lm-spinner`         | Indeterminate loading indicator                | Buttons, empty states, tables  | Keep                |
| `lm-badge`           | Small status or count label                    | Cards, list items, tabs        | Keep                |
| `lm-divider`         | Semantic separator                             | Cards, menus, panels           | Keep                |
| `lm-scrollbar`       | Custom scrollbar styling for scroll containers | Panels, tables, lists          | Review              |
| `lm-format-bytes`    | Localized byte sizes                           | Tables, file lists             | Keep                |
| `lm-format-date`     | Localized date/time formatting                 | Tables, cards, details         | Keep                |
| `lm-format-number`   | Localized numbers                              | Tables, metrics                | Keep                |
| `lm-format-phone`    | International phone formatting                 | Phone input, tables            | Keep (experimental) |
| `lm-relative-time`   | “3 minutes ago” formatting                     | Activity lists, comments       | Keep                |
| `lm-repl`            | Evaluator-driven REPL over editor and console  | Docs, playgrounds, tools       | Keep (experimental) |

## Layout

| Tag            | Use                                                                                  | Composes with                       | Decision            |
| -------------- | ------------------------------------------------------------------------------------ | ----------------------------------- | ------------------- |
| `lm-column`    | Vertical rhythm or kanban collection column                                          | Any content, `lm-kanban`, `lm-card` | Keep                |
| `lm-row`       | Wrapping horizontal group                                                            | Toolbars, tag rows                  | Keep                |
| `lm-grid`      | Responsive auto grid                                                                 | Cards, dashboards                   | Keep                |
| `lm-page-grid` | 12/8/4 page columns per viewport                                                     | App shells                          | Keep                |
| `lm-card`      | Surface with header, actions, body and footer regions                                | Grids, lists, panels, `lm-kanban`   | Review              |
| `lm-kanban`    | Accessible Kanban board over `lm-column` and `lm-card` with opt-in column reordering | Column, card, menu, dialog          | Keep (experimental) |

## Roadmapping

| Tag               | Use                                                                  | Composes with                                         | Decision            |
| ----------------- | -------------------------------------------------------------------- | ----------------------------------------------------- | ------------------- |
| `lm-roadmap`      | Controlled roadmap with horizons, lanes, today marker and filters    | Roadmap item, toolbar controls, overlays, menu        | Keep (experimental) |
| `lm-roadmap-item` | Presentational initiative card with status, progress, tags, actions  | Roadmap, card, badge, progress, dialog/drawer/popover | Keep (experimental) |

## Scheduling

| Tag                     | Use                                                                 | Composes with                                      | Decision            |
| ----------------------- | ------------------------------------------------------------------- | -------------------------------------------------- | ------------------- |
| `lm-scheduler`          | Controlled day/week/month/agenda scheduler with resources and slots | Scheduler resource, event, slot, pickers, overlays | Keep (experimental) |
| `lm-scheduler-resource` | Presentational resource lane with heading and body slot             | Scheduler, scheduler event, scheduler slot         | Keep (experimental) |
| `lm-scheduler-event`    | Presentational timed or all-day event block                         | Scheduler, scheduler resource, scheduler slot      | Keep (experimental) |
| `lm-scheduler-slot`     | Presentational availability or booking slot                         | Scheduler, scheduler resource, scheduler event     | Keep (experimental) |

## Forms

| Tag                    | Use                                                    | Composes with                 | Decision            |
| ---------------------- | ------------------------------------------------------ | ----------------------------- | ------------------- |
| `lm-field`             | Label, help, error and ARIA wiring for custom controls | Any form control              | Keep                |
| `lm-form`              | Native form coordination and reset                     | All form controls             | Keep                |
| `lm-input`             | Single-line text and common input types                | Field, form, popover          | Keep                |
| `lm-keyboard`          | On-screen keyboard with roving focus                   | Kiosks, touch, assistive apps | Keep (experimental) |
| `lm-phone-input`       | International phone input with country selector        | Field, form, flag             | Keep (experimental) |
| `lm-textarea`          | Multi-line text                                        | Field, form                   | Keep                |
| `lm-terminal`          | ANSI/PTY host with injected transport and adapter      | Shells, tools, docs           | Keep (experimental) |
| `lm-checkbox`          | Boolean or multi-select                                | Field, form                   | Keep                |
| `lm-dropzone`          | Generic drop area for files, links and custom payloads | File picker, form             | Keep (experimental) |
| `lm-file-picker`       | Form-associated file selection with optional drop area | Uploads, forms                | Keep (experimental) |
| `lm-color-picker`      | Form-associated color control with presets and alpha   | Color swatch, form, popover   | Keep (experimental) |
| `lm-color-swatch`      | Presentational color chip with transparency support    | Color picker, presets         | Keep (experimental) |
| `lm-switch`            | Immediate boolean setting                              | Field, form                   | Keep                |
| `lm-radio`             | Option inside a radio group                            | Radio group                   | Keep                |
| `lm-radio-group`       | Single choice from a short list                        | Field, form                   | Keep                |
| `lm-slider`            | Numeric range with steps                               | Field, form                   | Keep                |
| `lm-select`            | Form-associated closed select with rich options        | Form, dialog, drawer          | Keep                |
| `lm-calendar`          | Standalone localized month grid with keyboard support  | Date picker, custom pickers   | Keep (experimental) |
| `lm-date-picker`       | Form-associated date control with popover/sheet        | Calendar, form, popover       | Keep (experimental) |
| `lm-date-range-picker` | Form-associated period picker with two-click range     | Calendar, form, popover       | Keep (experimental) |
| `lm-time-list`         | Presentational vertical strip of time steps            | Time picker, schedulers       | Keep (experimental) |
| `lm-time-picker`       | Form-associated time control with popover/sheet        | Time list, form, popover      | Keep (experimental) |
| `lm-timezone-list`     | IANA zone list with keyboard typeahead                 | Time zone picker, schedulers  | Keep (experimental) |
| `lm-timezone-picker`   | Form-associated IANA zone control with offsets         | Time zone list, form, popover | Keep (experimental) |
| `lm-option`            | Rich option item                                       | Select, menu                  | Keep                |

`lm-combobox` was dropped. For short lists use `lm-select`; for inline search
compose `lm-input` + `lm-popover` + `lm-list`/`lm-option` + `lm-empty-state`;
for modal search compose `lm-dialog` + `lm-input` + `lm-list`.

## Overlays and feedback

| Tag              | Use                                            | Composes with           | Decision            |
| ---------------- | ---------------------------------------------- | ----------------------- | ------------------- |
| `lm-tooltip`     | Short, non-interactive description             | Any trigger             | Keep                |
| `lm-popover`     | Generic anchored surface with dialog semantics | Forms, lists, menus     | Keep                |
| `lm-dialog`      | Centered modal decision surface                | Forms, tables, details  | Keep                |
| `lm-drawer`      | Side or bottom modal panel                     | Forms, filters, details | Keep                |
| `lm-toast`       | Transient global notification                  | App shell               | Keep                |
| `lm-alert`       | Inline semantic message                        | Forms, cards, pages     | Keep                |
| `lm-progress`    | Determinate or indeterminate progress          | Tables, uploads         | Keep                |
| `lm-prompt`      | Single-line command prompt with history        | REPL recipes, tools     | Keep (experimental) |
| `lm-skeleton`    | Loading placeholder shapes                     | Lists, tables, cards    | Keep                |
| `lm-empty-state` | Empty or zero-results message                  | Tables, lists, search   | Keep                |

`lm-dropdown` was dropped. Use `lm-select` for rich single selection and
`lm-menu` for action lists.

## Navigation and data

| Tag                  | Use                                      | Composes with                     | Decision            |
| -------------------- | ---------------------------------------- | --------------------------------- | ------------------- |
| `lm-accordion`       | Expandable sections                      | Details                           | Keep                |
| `lm-details`         | Native disclosure                        | Accordion, any content            | Keep                |
| `lm-tabs`            | Horizontal tab navigation                | Tab, panels                       | Keep                |
| `lm-tab`             | Tab trigger and panel label              | Tabs                              | Keep                |
| `lm-menu`            | Navigation or action menu with submenus  | Menu item, safe triangle          | Keep                |
| `lm-menu-item`       | Menu row, link or submenu trigger        | Menu                              | Keep                |
| `lm-breadcrumb`      | Hierarchical location                    | Breadcrumb item                   | Keep                |
| `lm-breadcrumb-item` | Breadcrumb link or current page          | Breadcrumb                        | Keep                |
| `lm-pagination`      | Page navigation                          | Tables, lists                     | Keep                |
| `lm-list`            | Selectable vertical list                 | Option                            | Keep                |
| `lm-table`           | Simple semantic table                    | Empty state, skeleton, pagination | Keep                |
| `lm-tree`            | Hierarchical selection with lazy loading | Tree item, menu                   | Keep (experimental) |
| `lm-tree-item`       | Tree node                                | Tree                              | Keep (experimental) |

## Panels and workspace

| Tag              | Use                                     | Composes with           | Decision            |
| ---------------- | --------------------------------------- | ----------------------- | ------------------- |
| `lm-panel`       | Draggable, closable panel               | Panel zone, panel group | Keep                |
| `lm-panel-zone`  | Drop target and tab strip               | Panel, panel group      | Keep                |
| `lm-panel-group` | Docking, splitting, proportional resize | Zones, panels           | Keep                |
| `lm-window`      | Floating window with drag and resize    | Panel group, tabs       | Keep (experimental) |

## Dropped

| Tag                  | Reason                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------------- |
| `lm-combobox`        | Redundant with `lm-select` and composable from input + popover + list; removed before `1.0`.  |
| `lm-command-palette` | Composable from dialog + input + list; removed to avoid a second modal search implementation. |
| `lm-command-item`    | Only existed for the command palette.                                                         |
| `lm-dropdown`        | Overlapped with `lm-select` and `lm-menu`; removed before `1.0`.                              |
| `lm-list-item`       | Merged into `lm-option`; the list and select now share the same row item.                     |
| `lm-accordion-item`  | Replaced by `lm-details`; the accordion now coordinates native disclosures.                   |

## Pair review

### `lm-column` / `lm-row`

Keep both. They share `gapAlignmentStyles` and only differ in axis and wrapping:
`column` is a vertical flow, `row` is a wrapping inline row. Merging them
into one `lm-flow` would save one tag but add `direction`/`wrap` configuration
to every template. The pair costs about 1 kB each and keeps intent explicit.

### `*-item` pairs

| Pair                                   | Decision | Reason                                                                                                                           |
| -------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `lm-accordion` + `lm-details`          | Keep     | The detail owns the native summary, panel, open state and `lm-toggle`; the accordion coordinates single mode and keyboard focus. |
| `lm-breadcrumb` + `lm-breadcrumb-item` | Keep     | The parent coordinates first/separator/current; the item owns link/current rendering.                                            |
| `lm-list` + `lm-option`                | Keep     | The shared option owns value, selection, disabled and media/description slots.                                                   |
| `lm-menu` + `lm-menu-item`             | Keep     | The item owns link/button semantics, submenu trigger and safe-triangle behavior.                                                 |
| `lm-tree` + `lm-tree-item`             | Keep     | The item owns expansion, lazy children, selection and `treeitem` semantics.                                                      |
| `lm-option`                            | Keep     | Rich option shared by select and menu; not a pair but the same item contract.                                                    |

Removing an item element would move its slots, state and ARIA into the parent,
making the parent larger and preventing per-item composition. None of the
remaining pairs are redundant.

## Main overlaps to resolve before `1.0`

1. **`lm-card` vs plain layout**: keep only if its slots and states carry real
   behavior; otherwise document a recipe with `lm-column` and tokens.
2. **`lm-scrollbar`**: keep only if custom scrollbars are a real product need.
3. **`lm-window`**: validate with a pilot app; it overlaps with panel groups.
