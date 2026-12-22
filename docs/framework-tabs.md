# Framework tabs

Status: **guide**. The component guides on the documentation site show most
usage examples as four tabs: **HTML**, **Lit**, **React** and **Vue**. Package
installation commands are shown as **Bun** and **npm** tabs using the same tab
group.

## How it works

The Markdown source stays framework-neutral: examples are authored as `html`
fences. After the page renders, the docs site turns each component usage fence
into a code group:

- **HTML** keeps the authored markup.
- **Lit** wraps the same markup in `html` tagged templates.
- **React** maps `lm-*` tags to `@lumbre-ui/react` wrappers, keeps attributes as
  JSX props, and uses fragments for multiple roots.
- **Vue** maps tags to `@lumbre-ui/vue` wrappers and converts native `slot`
  attributes into `<template #name>`.

Installation fences authored as `bash` commands starting with `bun add` become
two tabs: **Bun** keeps the authored command and **npm** replaces `bun add` with
`npm install`. This applies to guide and component pages as well as the
documentation home. Other shell commands stay as single blocks.

The generator lives in `apps/site/src/docs/frameworks.ts`; the accessible tab
list lives in `apps/site/src/docs/code-tabs.ts`. The generated variants are
only displayed as `lm-code` text: they are not executed.

## Conversion rules

- Kebab-case component attributes use their camelCase property name from the
  Custom Elements Manifest (`help-text` becomes `helpText`). ARIA and data
  attributes stay verbatim.
- Boolean attributes are bare when present and become typed bindings when an
  explicit `true`/`false` is authored (`dropzone="false"` becomes
  `dropzone={false}`).
- Attributes declared as numbers become numeric bindings (`max-files="5"`
  becomes `maxFiles={5}`).
- `class` becomes `className` and simple CSS strings become React style
  objects. A style that cannot be represented as an object is omitted instead
  of emitting invalid JSX.
- Siblings with the same `slot` attribute are grouped into one Vue template.

## What stays single-language

A fence stays as one block when the generator cannot produce an accurate
variant:

- Examples with an inline `<script>` that opens overlays, assigns element
  properties or listens to events. React and Vue need different refs,
  effects and property wiring.
- API payloads, configuration snippets and shell commands other than package
  installations.
- Markup that shows rendered output rather than component usage.
- Examples with no custom element.
- Guides for deferred elements whose React and Vue wrappers do not exist yet.
  Those pages are listed in `DEFERRED_PAGE_SLUGS` in
  `apps/site/src/docs/code-tabs.ts` and stay HTML-only until the wrappers ship.

This is intentional. The HTML tab is always the source of truth, so keeping a
scripted example HTML-only is safer than showing variants that do not run, and
deferred elements must not appear as imports that cannot be resolved.

## Adding a page

Component pages opt in through `TABBED_PAGE_SLUGS` in
`apps/site/src/docs/code-tabs.ts`. The unit suite scans every component guide
and fails when one has HTML usage fences but is missing from the list, except
for pages explicitly listed in `DEFERRED_PAGE_SLUGS`, so the rollout cannot
silently skip a new page.

Review the generated variants before adding a page: imports, camelCase props,
boolean/number bindings, slots and layout. Pages whose examples mostly rely on
inline scripts can still opt in; their static examples get tabs and the
scripted ones stay single.

## Verification

```bash
bun run test:unit
bun x vitest run --config vitest.browser.config.ts apps/site/src/docs/code-tabs.browser.test.ts --browser.name=chromium
bun run typecheck
bun run lint
bun run --cwd apps/site build
```

The browser test covers the tab list with axe and keyboard navigation,
including RTL arrows.
