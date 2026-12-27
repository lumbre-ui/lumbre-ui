# Code

Status: **experimental**.

`<lm-code>` is a read-only code block with language detection, optional syntax
highlighting, line numbers and copy support. It is presentational: it never
reads the file, never executes code and never loads a highlighter by itself.
Without a registered highlighter it renders the source as plain text.

The code itself is a JavaScript property, not an attribute. That keeps newlines
and indentation intact and avoids escaping a large string in HTML.

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/code';
```

Highlighters are opt-in. Import only the languages the page needs:

```ts
import { registerCodeHighlighter } from '@lumbre-ui/components/code';
import {
  javascriptHighlighter,
  typescriptHighlighter,
} from '@lumbre-ui/components/code/highlighters';

registerCodeHighlighter(typescriptHighlighter);
registerCodeHighlighter(javascriptHighlighter);
```

## Examples

Basic block:

```html
<lm-code language="ts" line-numbers copy></lm-code>
<script type="module">
  const code = document.querySelector('lm-code');
  code.code = `export function greet(name: string) {
  return \`Hello \${name}\`;
}`;
</script>
```

Language detected from the file name:

```html
<lm-code name="src/main.ts" copy></lm-code>
<script type="module">
  document.querySelector('lm-code').code = 'const answer = 42;';
</script>
```

Detected from a MIME type:

```html
<lm-code mime-type="application/json" line-numbers></lm-code>
<script type="module">
  document.querySelector('lm-code').code = '{"answer":42,"ok":true}';
</script>
```

Long lines can wrap. Wrapping hides the line-number gutter so numbers never
drift from their logical line:

```html
<lm-code wrap copy></lm-code>
```

A custom highlighter is a small contract. Tokens are text, so the source is
always escaped by Lit:

```ts
import { registerCodeHighlighter, type CodeHighlighter } from '@lumbre-ui/components/code';

const lumbre: CodeHighlighter = {
  id: 'lumbre',
  languages: ['lumbre'],
  tokenize(code) {
    return code.split('\n').map((line) =>
      line
        ? line.split(/(\s+)/).map((value) => ({
            type: value === 'rule' ? 'keyword' : 'plain',
            value,
          }))
        : [],
    );
  },
};

registerCodeHighlighter(lumbre);
```

The catalog also exports `createCodeHighlighter()` for declarative definitions
with keywords, types, comments, strings, variables and markup tags.

## API

### Attributes and properties

| Attribute      | Property           | Type              | Default | Description                                        |
| -------------- | ------------------ | ----------------- | ------- | -------------------------------------------------- |
| `code`         | `code`             | `string`          | `""`    | Source code (property only)                        |
| `language`     | `language`         | `string`          | `""`    | Explicit language id or alias                      |
| `name`         | `name`             | `string`          | `""`    | File name used for detection                       |
| `mime-type`    | `mimeType`         | `string`          | `""`    | MIME type used for detection                       |
| `file`         | `file`             | `File`            | none    | Name and MIME metadata only; contents are not read |
| `line-numbers` | `lineNumbers`      | `boolean`         | `false` | Shows the line-number gutter                       |
| `wrap`         | `wrap`             | `boolean`         | `false` | Wraps long lines and hides the gutter              |
| `copy`         | `copy`             | `boolean`         | `false` | Shows the copy button                              |
| `label`        | `label`            | `string`          | `""`    | Accessible name for the scroll region              |
| —              | `highlighter`      | `CodeHighlighter` | none    | Instance highlighter override                      |
| —              | `resolvedLanguage` | `string`          | —       | Resolved canonical language id (read-only)         |

`language` wins over `name`, which wins over `mimeType`. An unknown explicit
language is preserved so a custom highlighter can handle it. Without a match the
resolved language is `plaintext`. `resolveCodeLanguage()` exposes the same rules.

### Helpers

```ts
import {
  getCodeHighlighters,
  getCodeLanguageLabel,
  registerCodeHighlighter,
  resolveCodeHighlighter,
  resolveCodeLanguage,
  unregisterCodeHighlighter,
} from '@lumbre-ui/components/code';

resolveCodeLanguage({ language: 'ts' }); // 'typescript'
resolveCodeLanguage({ name: 'main.ts', mimeType: 'text/plain' }); // 'typescript'
resolveCodeLanguage({ mimeType: 'application/ld+json' }); // 'json'
resolveCodeLanguage({ language: 'nope' }); // 'nope'
getCodeLanguageLabel('ts'); // 'TypeScript'
```

`registerCodeHighlighter()` returns a disposer. Registering another highlighter
with the same id replaces it.

### Highlighter contract

```ts
interface CodeHighlighter {
  id: string;
  languages: string[];
  priority?: number;
  tokenize(code: string, language: string): CodeToken[][];
}
```

`languages` accepts `*` as a fallback. Higher priorities win, then the most
recent registration. Instance `highlighter` values win over the global registry.
If a highlighter throws, returns a different line count or does not round-trip
the source, the component falls back to plain text instead of corrupting the
surface.

### Language catalog

Highlighters are opt-in. The default entry ships the web and data formats:

- `@lumbre-ui/components/code/highlighters`: JavaScript, TypeScript, JSON, CSS, SCSS, HTML, XML, Shell, SQL, Diff and Lit.
- `@lumbre-ui/components/code/highlighters/systems`: Rust, Go, Java, C, C++, C#, Swift and Kotlin.
- `@lumbre-ui/components/code/highlighters/scripting`: Python, Ruby, PHP and Lua.
- `@lumbre-ui/components/code/highlighters/structured`: YAML, TOML, INI, HTTP, GraphQL, Dockerfile, Makefile and Markdown.
- `@lumbre-ui/components/code/highlighters/jsx`: JSX and TSX, with tags, attributes and nested expressions.
- `@lumbre-ui/components/code/highlighters/mermaid`: Mermaid diagrams, with diagram keywords, arrows, labels, comments and directives.
- `@lumbre-ui/components/code/highlighters/all`: every built-in highlighter, intended for documentation and playgrounds.

```ts
import { registerCodeHighlighter } from '@lumbre-ui/components/code';
import { allHighlighters } from '@lumbre-ui/components/code/highlighters/all';

for (const highlighter of allHighlighters) registerCodeHighlighter(highlighter);
```

The language resolver recognizes common ids, extensions and MIME types for the
whole catalog. HTML also covers Vue and Astro markup. Languages without a
registered highlighter render as plain text.

The nested `lit` highlighter understands Lit templates: TypeScript/JavaScript
around `html`, `css`, `svg` and `unsafeCSS` tagged templates, markup, `${...}`
expressions and CSS declarations. It is a router over the existing highlighters,
not a separate grammar.

JSX and TSX have their own canonical ids and highlighter. Tags and attributes
use the markup token types, `{...}` expressions are highlighted as JavaScript or
TypeScript, and nested JSX inside an expression recurses into the same dialect.

Mermaid diagrams keep their own opt-in subpath so the default catalog and the
aggregate entry stay within budget:

```ts
import { registerCodeHighlighter } from '@lumbre-ui/components/code';
import { mermaidHighlighter } from '@lumbre-ui/components/code/highlighters/mermaid';

registerCodeHighlighter(mermaidHighlighter);
```

`lm-code` recognizes `mermaid`, `.mmd` and `.mermaid` files and Mermaid MIME
types. The highlighter colors diagram headers and structural keywords,
directions, link and arrow operators, node identifiers, quoted and edge labels,
comments, directives, frontmatter, numbers and hash colors.

```html
<lm-code language="mermaid" copy></lm-code>
<script type="module">
  document.querySelector('lm-code').code = `flowchart TD
  A[Start] --> B{Decision}
  B -->|Yes| C[Done]`;
</script>
```

String literals with interpolation are split by `interpolationRegions()` into
`CodeRegion`s: literal segments carry a `token` (`string`, `punctuation` or
`operator`) and the embedded expression carries the language id. Supported
forms: JavaScript/TypeScript template literals `${...}`, Python f-strings
`{...}` (any casing of the `f`, `rf` and `fr` prefixes, with `{{`/`}}` escapes),
Kotlin `${...}` and `$name`, Swift `\(...)`, C# `$"..."` with escaped
`{{`/`}}`, Ruby `#{...}` and `$name`, shell `${...}`, `$((...))` and `$name`,
PHP `{$...}`, `${...}` and `$name`, and SCSS `#{...}`. Nested interpolations are
delegated through the same router with a depth limit, and the surrounding
lexical state (such as brace depth) is carried across segments so routed
languages keep classifying declarations after a literal.

HTML, Vue and Astro delegate `<script>` and `<style>` bodies to JavaScript or
TypeScript and CSS, including `lang="ts"`. Vue `{{...}}` and Astro `{...}`
template expressions are highlighted as JavaScript or TypeScript, and Astro
frontmatter uses TypeScript. Markdown fenced blocks delegate to the highlighter
registered for their info string; without a registration the body stays plain.

`createRoutedHighlighter()` is the opt-in helper for embedded languages. A
router returns `{ language, start, end }` regions and the helper delegates each
region to a resolved highlighter while keeping the surrounding source intact.
A region can instead set `token` to emit literal text directly:

```ts
import { createRoutedHighlighter } from '@lumbre-ui/components/code/highlighters';

const routed = createRoutedHighlighter({
  id: 'demo',
  languages: ['demo'],
  fallback: typescriptHighlighter,
  route: (code) => [
    { token: 'string', start: 0, end: code.indexOf('{') },
    { language: 'css', start: code.indexOf('{'), end: code.length },
  ],
  resolve: (language) => (language === 'css' ? cssHighlighter : undefined),
});
```

The interpolation scanner returns the same `CodeRegion` shape and diagnostics
reuse those boundaries instead of duplicating the literal scan.

```html
<lm-code language="lit" copy></lm-code>
<script type="module">
  document.querySelector('lm-code').code = `const view = html\`<p>\${name}</p>\`;`;
</script>
```

### Parser runtime (`web-tree-sitter`)

The opt-in `@lumbre-ui/components/code/tree-sitter` subpath provides lazy,
DOM-free loading for the `web-tree-sitter` runtime and its WASM grammars. It is
not imported by the aggregate entry, by `lm-code`, by `lm-code-editor` or by
the highlighter/diagnostic entries, and importing it neither initializes WASM
nor registers highlighters or editor adapters. `web-tree-sitter` is an optional
peer dependency; runtime and grammar assets stay under host control.

```ts
import { createTreeSitterParser } from '@lumbre-ui/components/code/tree-sitter';

const bytesFrom = async (url: string): Promise<Uint8Array> =>
  new Uint8Array(await (await fetch(url)).arrayBuffer());

const parser = createTreeSitterParser({
  runtime: {
    wasm: {
      load: () => bytesFrom('/assets/web-tree-sitter.wasm').then((bytes) => ({ bytes })),
    },
  },
  grammars: {
    typescript: {
      load: () =>
        bytesFrom('/assets/tree-sitter-typescript.wasm').then((bytes) => ({ bytes })),
    },
  },
});

const tree = await parser.parse('typescript', 'const answer = 42;');
tree.delete();
```

- `runtime.wasm` and each grammar accept `{ url }`, `{ bytes }` or a `{ load }`
  callback returning one of those forms. `{ load }` lets the app fetch with its
  own credentials or CSP policy; `{ url }` uses the runtime loader directly.
- `runtime.locateFile` and `runtime.moduleOptions` are forwarded to
  `Parser.init()`, so the WASM location and Emscripten options are configurable.
- The runtime initializes on the first `init()`, `loadLanguage()` or `parse()`
  call. Grammars load per requested language and are cached; failed loads can be
  retried. `dispose()` deletes cached parser instances and clears grammar
  caches.
- `parse()` returns the `Tree`; the caller owns it and calls `tree.delete()` when
  finished. This runtime does not change the existing highlighter, adapter,
  diagnostic or symbol contracts and does not require the parser for the
  components' lexical fallback.
- The opt-in editor providers live in
  `@lumbre-ui/components/code-editor/diagnostics/tree-sitter` and
  `@lumbre-ui/components/code-editor/symbols/tree-sitter`; see
  [Code editor](./code-editor.md#parser-backed-diagnostics) for explicit
  connection and lexical fallback. Existing highlighters remain lexical and
  keep their synchronous `CodeHighlighter` contract.

CSP requirements: WASM compilation needs `script-src 'wasm-unsafe-eval'` (or
`'unsafe-eval'` in browsers without `wasm-unsafe-eval`). Loading runtime or
grammar URLs also requires `connect-src` for those origins; passing bytes
through `{ bytes }` or a host `{ load }` avoids that network requirement. The
module is SSR-safe and does not access `window`, `document` or a shadow root.
It does not execute `Parser.init()` at import time.

### Events

- `lm-copy` fires after a successful copy. `detail.text` is the source.
- `lm-copy-error` fires when the clipboard is unavailable or the copy fails.

### Slots

None. The source comes from the `code` property.

### Parts

| Part          | Description                    |
| ------------- | ------------------------------ |
| `base`        | Surface and header wrapper     |
| `header`      | Language label and copy button |
| `language`    | Resolved language label        |
| `copy`        | Copy button                    |
| `scroller`    | Scroll container               |
| `body`        | Gutter and code wrapper        |
| `gutter`      | Line-number gutter             |
| `line-number` | One line number                |
| `pre`         | Preformatted code element      |
| `code`        | Code element                   |

### CSS custom properties

| Property                | Description                 |
| ----------------------- | --------------------------- |
| `--lm-code-bg`          | Surface background          |
| `--lm-code-fg`          | Code text color             |
| `--lm-code-border`      | Border color                |
| `--lm-code-radius`      | Corner radius               |
| `--lm-code-font`        | Monospace font family       |
| `--lm-code-font-size`   | Font size                   |
| `--lm-code-line-height` | Line height                 |
| `--lm-code-padding`     | Code padding                |
| `--lm-code-tab-size`    | Tab size                    |
| `--lm-code-gutter-fg`   | Line-number color           |
| `--lm-code-gutter-bg`   | Line-number background      |
| `--lm-code-header-bg`   | Header background           |
| `--lm-code-header-fg`   | Header text color           |
| `--lm-code-max-block`   | Maximum height of the block |
| `--lm-code-keyword`     | Keyword color               |
| `--lm-code-type`        | Type color                  |
| `--lm-code-string`      | String color                |
| `--lm-code-comment`     | Comment color               |
| `--lm-code-number`      | Number color                |
| `--lm-code-boolean`     | Boolean color               |
| `--lm-code-function`    | Function color              |
| `--lm-code-property`    | Property color              |
| `--lm-code-operator`    | Operator color              |
| `--lm-code-punctuation` | Punctuation color           |
| `--lm-code-tag`         | Tag color                   |
| `--lm-code-attribute`   | Attribute color             |
| `--lm-code-constant`    | Constant color              |
| `--lm-code-variable`    | Variable color              |
| `--lm-code-regex`       | Regular expression color    |
| `--lm-code-inserted`    | Inserted diff line color    |
| `--lm-code-deleted`     | Deleted diff line color     |
| `--lm-code-meta`        | Metadata color              |

The defaults map to semantic tokens, so syntax colors follow the theme.

### Syntax palette

The syntax palette uses dedicated `--lm-color-syntax-*` semantic tokens. Both
light and dark values are checked against AA contrast on the code surface.

| Token         | Light     | Dark      |
| ------------- | --------- | --------- |
| `plain`       | `#16181d` | `#e8ebf2` |
| `keyword`     | `#43389a` | `#b9a7ff` |
| `type`        | `#0d6b6b` | `#6fd7d7` |
| `string`      | `#2f6f3e` | `#8fd694` |
| `comment`     | `#5b6472` | `#9aa3b2` |
| `number`      | `#8a4b00` | `#ffb86b` |
| `boolean`     | `#8a2f6b` | `#ff9ed2` |
| `function`    | `#1d5fae` | `#7cb7ff` |
| `property`    | `#3f4a5a` | `#c3ccda` |
| `operator`    | `#4f5868` | `#aab3c2` |
| `punctuation` | `#596273` | `#b4bdcb` |
| `tag`         | `#a3243b` | `#ff8a9a` |
| `attribute`   | `#7a5c00` | `#e8c56b` |
| `constant`    | `#775300` | `#e6c76a` |
| `variable`    | `#6b3fa0` | `#d0a8ff` |
| `regex`       | `#1f6f5c` | `#7de2c4` |
| `inserted`    | `#0e7a57` | `#52d1a4` |
| `deleted`     | `#b42333` | `#ff7d8a` |
| `meta`        | `#5f5878` | `#b9b1d6` |

Keywords use semibold weight; types, functions and attributes use medium; tags
use semibold; comments stay italic.

The `type` role covers primitive and built-in types plus declared or PascalCase
identifiers, so class, interface and struct names are distinguishable from
plain identifiers without a parser. The `property` role also covers object keys,
interface/class fields, optional `field?:` declarations and CSS/SCSS
declarations; type annotations (`const total: number`) and labels
(`outer: for (;;)`) stay plain.

## Accessibility

- The source stays selectable and is exposed as text, not as an image.
- The scroll region is keyboard focusable so it can be scrolled with the arrow,
  Page Up, Page Down, Home and End keys.
- Pass `label` when the code block needs an accessible region name.
- The copy button has a localized accessible name and announces the copied
  state through its label.
- Line numbers are decorative and hidden from assistive technology.
- Raw source is escaped; no HTML from the code is injected.
- Copy and copied labels are localized through `msg()` (`Copiar código`,
  `Copiar`, `Copiado` in Spanish) and update when the locale changes.
- The gutter uses logical inset, border and padding properties, keeping line
  numbers aligned in RTL; long lines scroll inside `lm-scrollbar` on narrow
  containers.
- `prefers-reduced-motion` disables copy transitions, and forced-colors mode
  maps borders, gutter and focus to `CanvasText`/`Highlight`. Syntax tokens keep
  AA contrast in light and dark themes and never rely on color alone for
  meaning.

## Related

- [File preview](./file-preview.md)
- [Icon](./icon.md)
- [Agnostic content components](../agnostic-content.md)
- [API guidelines](../api-guidelines.md)
