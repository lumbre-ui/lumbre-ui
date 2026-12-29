# Documentation

Normative contracts live here. They are written in English because they are part of the public project documentation; the plan and ADRs remain in Spanish.

The same pages are published by `apps/site` (`bun run dev`, route `/docs`), which adds navigation and a generated API reference alongside the Markdown sources.

## Contracts

- [API guidelines](./api-guidelines.md) — public surface, naming, state, events, composition, DoD.
- [Agnostic content](./agnostic-content.md) — plain inputs, pure resolvers, pluggable engines and safe fallbacks.
- [Accessibility](./accessibility.md) — WCAG 2.2 AA, keyboard, focus, ARIA, testing.
- [Theming](./theming.md) — token layers, light/dark, scopes, cascade layers.
- [Responsive](./responsive.md) — viewport modes, controller, container queries, adaptive presentations.
- [Testing](./testing.md) — shared helpers, viewport fixtures and conventions.
- [SSR](./ssr.md) — server rendering, hydration, overlays, frameworks.
- [i18n](./i18n.md) — `@lit/localize` runtime catalogs, locale resolution, RTL.
- [Browser support](./browser-support.md) — baseline, features, polyfills, test matrix.
- [Versioning](./versioning.md) — lockstep, SemVer, changesets, deprecation.
- [Release](./release.md) — publicación manual, verificación y tag.

## Guides

- [Component catalog](./component-catalog.md) — usage, composition and keep/drop review.
- [Component DoD checklist](./component-dod.md) — evidence matrix and manual audit checklist for every public custom element.
- [Markdown conformance](./markdown-conformance.md) — L1 scope and the L2/L3 roadmap.
- [Table ↔ cards recipe](./recipes/table-cards.md) — responsive switch from a table to cards.
- [File explorer and project tree recipe](./recipes/file-explorer.md) — virtualized large list/tree with row actions, inline editing and drop targets.
- [Scheduler editor recipe](./recipes/scheduler-editor.md) — controlled scheduler editor with pickers, overlays, host validation and discard confirmation.
- [Roadmap detail recipe](./recipes/roadmap-detail.md) — controlled roadmap filters, actions and item detail with overlays.
- [REPL recipe](./recipes/repl.md) — prompt, console and an injected evaluator.
- [Core](./core.md)
- [Router](./router.md)
- [React](./react.md)
- [Vue](./vue.md)
- [Form controls](./form-controls.md)
- [Framework tabs](./framework-tabs.md)

## Components

- [Accordion](./components/accordion.md)
- [Alert](./components/alert.md)
- [Badge](./components/badge.md)
- [Bitmap editor](./components/bitmap-editor.md)
- [Breadcrumb item](./components/breadcrumb-item.md)
- [Breadcrumb](./components/breadcrumb.md)
- [Button](./components/button.md)
- [Calendar](./components/calendar.md)
- [Card](./components/card.md)
- [Chart](./components/chart.md)
- [Checkbox](./components/checkbox.md)
- [Code editor](./components/code-editor.md)
- [Code](./components/code.md)
- [Color picker](./components/color-picker.md)
- [Color swatch](./components/color-swatch.md)
- [Column](./components/column.md)
- [Console](./components/console.md)
- [Date picker](./components/date-picker.md)
- [Date range picker](./components/date-range-picker.md)
- [Details](./components/details.md)
- [Dialog](./components/dialog.md)
- [Divider](./components/divider.md)
- [Drawer](./components/drawer.md)
- [Dropzone](./components/dropzone.md)
- [Editor](./components/editor.md)
- [Empty state](./components/empty-state.md)
- [Field](./components/field.md)
- [File icon](./components/file-icon.md)
- [File picker](./components/file-picker.md)
- [File preview](./components/file-preview.md)
- [Flag](./components/flag.md)
- [Form](./components/form.md)
- [Format bytes](./components/format-bytes.md)
- [Format date](./components/format-date.md)
- [Format number](./components/format-number.md)
- [Format phone](./components/format-phone.md)
- [Grid](./components/grid.md)
- [Icon](./components/icon.md)
- [Image editor](./components/image-editor.md)
- [Image preview](./components/image-preview.md)
- [Input](./components/input.md)
- [Keyboard key](./components/keyboard-key.md)
- [Keyboard](./components/keyboard.md)
- [List](./components/list.md)
- [Map](./components/map.md)
- [Markdown](./components/markdown.md)
- [Media player](./components/media-player.md)
- [Menu item](./components/menu-item.md)
- [Menu](./components/menu.md)
- [Option](./components/option.md)
- [Page grid](./components/page-grid.md)
- [Pagination](./components/pagination.md)
- [Panel group](./components/panel-group.md)
- [Panel zone](./components/panel-zone.md)
- [Panel](./components/panel.md)
- [Phone input](./components/phone-input.md)
- [Popover](./components/popover.md)
- [Progress](./components/progress.md)
- [Prompt](./components/prompt.md)
- [Radio group](./components/radio-group.md)
- [Radio](./components/radio.md)
- [Relative time](./components/relative-time.md)
- [Roadmap](./components/roadmap.md)
- [Roadmap item](./components/roadmap-item.md)
- [Row](./components/row.md)
- [Scheduler](./components/scheduler.md)
- [Scheduler event](./components/scheduler-event.md)
- [Scheduler resource](./components/scheduler-resource.md)
- [Scheduler slot](./components/scheduler-slot.md)
- [Scrollbar](./components/scrollbar.md)
- [Select](./components/select.md)
- [Skeleton](./components/skeleton.md)
- [Slider](./components/slider.md)
- [Sparkline](./components/sparkline.md)
- [Spinner](./components/spinner.md)
- [SVG editor](./components/svg-editor.md)
- [Switch](./components/switch.md)
- [Tab](./components/tab.md)
- [Table](./components/table.md)
- [Tabs](./components/tabs.md)
- [Terminal](./components/terminal.md)
- [Textarea](./components/textarea.md)
- [Time list](./components/time-list.md)
- [Time picker](./components/time-picker.md)
- [Time zone list](./components/timezone-list.md)
- [Time zone picker](./components/timezone-picker.md)
- [Toast](./components/toast.md)
- [Tooltip](./components/tooltip.md)
- [Tree item](./components/tree-item.md)
- [Tree](./components/tree.md)
- [Vector editor](./components/vector-editor.md)
- [Window](./components/window.md)

## Design

- [Visual direction](./visual-direction.md) — personality, palette, type, shape, density, motion.

## Architecture decisions

- [ADR index](./adr/README.md)

## Project-level documents

- [Plan](../PLAN.md) (Spanish)
- [Contributing](../CONTRIBUTING.md)
- [Security](../SECURITY.md)
- [Code of Conduct](../CODE_OF_CONDUCT.md)
