# Agnostic content components

Status: **normative**.

Lumbre components that display or edit content accept plain data and optional
metadata. They do not own a framework model, storage, network access or a
third-party engine. The pattern started with `lm-file-icon` and
`lm-file-preview` and now applies to code, editors and Markdown.

## Rules

1. **Plain inputs.** Accept strings, `File`/`Blob` values or a small metadata
   object. Never require a framework model or a class instance.
2. **Explicit resolution.** Resolve metadata with exported pure helpers.
   Priority is explicit property, file name or MIME type, content, safe
   fallback. Resolvers are tested by table.
3. **No implicit IO.** Never fetch, upload, persist or read a file unless the
   contract says so. When IO is unavoidable, the host owns and releases the
   resource. `lm-file-preview` is the precedent: it creates and revokes object
   URLs and caches bounded text reads.
4. **Pluggable engines.** Highlighters, parsers and editor engines are passed
   by the consumer or registered explicitly. A registry entry has an `id`, an
   optional priority and a documented contract. Instance values take precedence
   over the global registry.
5. **Safe fallback.** Without an engine the component still renders something
   useful: plain text, a generic icon or an escaped document. A missing engine
   never produces a blank surface.
6. **No untrusted HTML.** Render with Lit templates. Never pass content through
   `innerHTML` or `unsafeHTML`. Validate links, images and raw HTML at the render
   boundary, including content produced by custom parsers or engines, so a
   plugin cannot bypass the allowlist.
7. **Optional engines stay out of the aggregate entry.** `src/index.ts`
   re-exports every public element, so anything it imports is loaded by every
   consumer of `@lumbre-ui/components`. Engines with a runtime dependency or a
   large grammar live in an opt-in subpath and are never re-exported from the
   aggregate.
8. **SSR-safe.** Parsers, resolvers and render paths do not touch `window`,
   `document` or `navigator` at module scope or during render.

## Precedents

### `lm-file-icon`

Accepts `file`, `name`, `mimeType`, `extension` or `kind`. Exports
`resolveFileIconCategory()` and `resolveFileIconExtension()`. It never reads or
uploads the file, and it is the fallback that previews use when a renderer is
unavailable.

### `lm-file-preview`

Resolves renderers by `id` and `priority`: instance renderers before the global
registry, built-ins after that, and `lm-file-icon` as the final fallback. The
host owns object URLs, text reads and their cleanup.

## Application

### `lm-code`

A `code` string plus `language`, `name` or `mimeType`. Exports
`resolveCodeLanguage()`. Highlighters come from a registry with an opt-in
catalog. Without a highlighter the component renders plain text, the language
badge, line numbers and copy. See [Code](./components/code.md).

### `lm-editor`

A thin host: header, toolbar, surface, status, `readonly`, `dirty`, `loading`,
`error` and `lm-save`. It has no `value` and no engine. The consumer mounts the
surface and persists on save. See [Editor](./components/editor.md).

### `lm-code-editor`

A text/code editor with `value`, language, selection, dirty state and engine
adapters. The built-in textarea adapter is the fallback; external engines are
registered by the application. See [Code editor](./components/code-editor.md).

### `lm-markdown`

A neutral AST plus a parser contract. The built-in L1 parser covers a documented
subset; a custom parser targets the same AST. Raw HTML is escaped and links and
images use an allowlist. Diagram renderers are opt-in and resolved by fence
language, so unsupported fences and missing engines stay `lm-code`. Diagram SVG
is sanitized at the render boundary. See [Markdown](./components/markdown.md)
and [Markdown conformance](./markdown-conformance.md).

## Dependency layout

Public element entries live in `packages/components/src/<component>/index.ts`.
Engines that add a dependency or a large data set live in their own subpath:

```ts
import { registerCodeHighlighter } from '@lumbre-ui/components/code';
import { javascriptHighlighter } from '@lumbre-ui/components/code/highlighters';
```

The aggregate entry imports only the public elements and their safe fallbacks.
Optional engines are loaded by the application that opts into them.

## Engine modules never register themselves

A module that ships an engine — a highlighter, a renderer, a parser, an editor
adapter, a terminal adapter or a chart type — exports values and nothing else.
Importing it has no observable effect: it does not touch a registry, does not
call `customElements.define` and does not mutate a global.

Registration belongs to the application, once, during startup:

```ts
import { registerCodeHighlighter } from '@lumbre-ui/components/code';
import { typescriptHighlighter } from '@lumbre-ui/components/code/highlighters';

registerCodeHighlighter(typescriptHighlighter);
```

The site does this per playground section in
`apps/site/src/playground/sections/chart.ts`, `markdown.ts`, `editors.ts` and
`code.ts`, plus `apps/site/src/docs/code-blocks.ts`. That is the only place
where a catalog is registered wholesale, and it is application code, not library
code.

Why not self-register: a self-registering module cannot be tree-shaken, so a
consumer that imports the aggregate would pay for every engine; and the same
module imported twice, or from two bundles on the same page, would register
twice and the last one would silently win.

### Checklist for a new engine

1. The engine lives in its own module or subpath, never in the element entry.
2. The module exports the engine object, not a registration side effect.
3. The engine has an `id`, an optional `priority` and a documented contract.
4. Instance values take precedence over the global registry.
5. The registry exposes `register*` (returning a disposer) and `unregister*`.
6. The element renders a safe fallback with no engine registered.
7. The subpath has an `exports` entry, a Vite entry and a `.size-limit.json`
   budget.
8. `src/index.ts` does not import the subpath.
9. `packages/components/package.json` `sideEffects` lists only the entries that
   define elements, never a glob.

`packages/components/src/optional-engines.test.ts` enforces items 1, 2, 6, 7, 8
and 9 for every registered engine surface, so a regression fails CI instead of
relying on review.

## Testing

- Table tests for every resolver and every fallback.
- Unit tests for escaping and for the link and image allowlists.
- SSR tests for each element and parser.
- Browser tests for the fallback surface and the engine path.
- A size budget per entry and per optional subpath.
- No engine registered by default; tests assert the plain fallback first.

## Related

- [API guidelines](./api-guidelines.md)
- [File icon](./components/file-icon.md)
- [File preview](./components/file-preview.md)
- [Markdown conformance](./markdown-conformance.md)
- [ADR 0007](./adr/0007-contenido-agnostico.md)
