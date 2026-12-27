# Code editor

Status: **experimental**.

`<lm-code-editor>` is a text and code editor with a built-in textarea engine.
It renders a highlighted overlay when a highlighter is registered; otherwise it
stays a plain textarea with an optional line-number gutter. External engines are
provided by the application through adapters.

The component is presentational: it never persists anything. It emits
`lm-save` and the application writes the value, then clears `dirty`. It shares
the chrome and state with [Editor](./editor.md).

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/code-editor';
```

Highlighters are opt-in and shared with `lm-code`:

```ts
import { registerCodeHighlighter } from '@lumbre-ui/components/code';
import { typescriptHighlighter } from '@lumbre-ui/components/code/highlighters';

registerCodeHighlighter(typescriptHighlighter);
```

The catalog is split into the core entry plus `code/highlighters/systems`,
`code/highlighters/scripting`, `code/highlighters/structured` and
`code/highlighters/all`. See [Code](./code.md#language-catalog).

## Examples

Basic editor:

```html
<lm-code-editor language="ts" line-numbers label="main.ts"></lm-code-editor>
<script type="module">
  const editor = document.querySelector('lm-code-editor');
  editor.value = `const answer = 42;`;
  editor.addEventListener('lm-save', () => {
    // Persist editor.value, then clear the dirty state.
    editor.dirty = false;
  });
</script>
```

Language from the file name:

```html
<lm-code-editor name="src/main.ts" line-numbers></lm-code-editor>
```

Wrapping disables the highlighted overlay and the gutter so line numbers never
drift:

```html
<lm-code-editor wrap></lm-code-editor>
```

Read-only, loading and errors:

```html
<lm-code-editor readonly></lm-code-editor>
<lm-code-editor loading></lm-code-editor>
<lm-code-editor error="The file could not be loaded."></lm-code-editor>
```

### Custom engine

An adapter mounts its engine in a host and reports edits back:

```ts
import {
  registerCodeEditorAdapter,
  type CodeEditorAdapter,
  type CodeEditorSession,
} from '@lumbre-ui/components/code-editor';

const adapter: CodeEditorAdapter = {
  id: 'my-engine',
  mount(host, context) {
    const area = document.createElement('textarea');
    area.value = context.value;
    area.readOnly = context.readOnly;
    host.append(area);

    area.addEventListener('input', () => context.emitInput(area.value));
    area.addEventListener('change', () => context.emitChange(area.value));

    const session: CodeEditorSession = {
      setValue(value) {
        area.value = value;
      },
      getValue: () => area.value,
      setReadOnly(readOnly) {
        area.readOnly = readOnly;
      },
      focus: () => area.focus(),
      destroy: () => area.remove(),
    };

    return session;
  },
};

registerCodeEditorAdapter(adapter);
```

```html
<lm-code-editor adapter="my-engine" label="Custom engine"></lm-code-editor>
```

If the adapter is not registered or fails to mount, the editor falls back to the
textarea engine, emits `lm-error` and shows a message. Adapters own their own
completion UI; `completions` only applies to the built-in textarea engine.

### Autocomplete

Autocomplete is opt-in and runs on the built-in textarea engine. Assign a
`completions` provider; it receives the current value, caret position, word
prefix and canonical language, and returns items synchronously or as a
`Promise`:

```ts
editor.completions = ({ prefix, language }) => [
  { label: 'const', kind: 'keyword', detail: 'keyword' },
  { label: 'console', kind: 'variable', insertText: 'console.log' },
];
```

Async providers are supported; stale responses are discarded when the caret or
the value moves on:

```ts
editor.completions = async ({ prefix, language }) => {
  const query = new URLSearchParams({ prefix, language });
  const response = await fetch(`/api/completions?${query}`);
  return response.json();
};
```

The list opens while typing a word, after a character in
`completion-triggers` (default `.`) and with Ctrl/Cmd+Space. The editor filters
the returned items by `label` or `insertText` from the start of the prefix.
Accepting replaces the word under the caret, the current selection or the item
`range`; the edit keeps native undo, marks `dirty` and emits `lm-input` and
`lm-completion-insert`.

| Key             | Action                      |
| --------------- | --------------------------- |
| Ctrl/Cmd+Space  | Open or refresh suggestions |
| ArrowUp/Down    | Move the active option      |
| Enter or Tab    | Accept the active option    |
| Escape          | Close without editing       |
| Left/Right/Home | Close and move the caret    |

### Diagnostics

Diagnostics are opt-in. Assign a provider that returns ranges over the current
value; the editor normalizes, sorts and renders them as wavy underlines, counts
them in the status row and exposes them to assistive technology:

```ts
import { createSyntaxDiagnostics } from '@lumbre-ui/components/code-editor/diagnostics';

const editor = document.querySelector('lm-code-editor');
editor.diagnostics = createSyntaxDiagnostics();
```

`createSyntaxDiagnostics()` covers the structural syntax of all languages in the
catalog: unterminated strings, comments, templates, regular expressions, raw
strings and heredocs, unbalanced delimiters, unclosed or mismatched HTML/XML
tags, unclosed Markdown fences and inline code, invalid diff hunks and hunk
counts, and JSX/TSX tag balance. It does not perform semantic validation (types,
undefined names, imports).

Embedded regions are diagnosed with their parent offsets:

- HTML, XML, Vue and Astro `script` content is treated as JavaScript or
  TypeScript according to `type`/`lang`; `style` content is CSS or SCSS.
- Markdown fenced code blocks use the fence info string to resolve the language.
- Vue `{{...}}` and Astro `{...}` template expressions are analyzed as
  JavaScript or TypeScript; Astro frontmatter uses TypeScript.
- Interpolated strings reuse the highlighter's `interpolationRegions()`: Python
  f-strings, Kotlin, Swift, C#, Ruby, shell, PHP and SCSS report diagnostics with
  the parent document offsets.
- JSX/TSX tags, attributes and `{...}` expressions are checked; expressions
  recurse into the same dialect so nested JSX keeps its offsets.
- Recursion is capped and results are normalized, deduplicated and limited to
  200 diagnostics.

The lexical scanner skips the opaque regions it can recognize without a parser:
JavaScript/TypeScript regular expressions, Rust character literals and
lifetimes, raw and long strings, heredocs, C# verbatim and raw strings, YAML
block scalars, TOML literal strings, CSS `url(...)`, SQL dollar-quoted strings
and nested comments in Rust, Swift and Kotlin. Makefile and Dockerfile content
is line-oriented, so delimiter balance is not checked there.

It is still lexical, not a parser. It does not validate nested JSX inside
attribute expressions, YAML indentation or semantic rules such as types,
imports and undefined names. Use a parser-backed provider when exact diagnostics
are required; the opt-in `web-tree-sitter` runtime is available from
[`@lumbre-ui/components/code/tree-sitter`](./code.md#parser-runtime-web-tree-sitter).

Pass a canonical language id to pin the provider, or provide your own:

```ts
editor.diagnostics = ({ value, language }) => [
  { message: 'Unexpected token', severity: 'error', start: 10, end: 14 },
];
```

Async providers are supported and stale responses are discarded. Providers own
the message text, so applications can localize it or connect a real parser.
`refreshDiagnostics()` re-runs the provider immediately, and the editor emits
`lm-diagnostic` with the normalized list. With `wrap`, inline underlines are
unavailable because the overlay is disabled; errors still appear in the status
row.

#### Parser-backed diagnostics

Connect `web-tree-sitter` through the opt-in diagnostics subpath without
changing `CodeDiagnosticProvider`:

```ts
import { createTreeSitterParser } from '@lumbre-ui/components/code/tree-sitter';
import { createTreeSitterDiagnostics } from '@lumbre-ui/components/code-editor/diagnostics/tree-sitter';

const parser = createTreeSitterParser({
  runtime: { wasm: { url: '/assets/web-tree-sitter.wasm' } },
  grammars: { typescript: { url: '/assets/tree-sitter-typescript.wasm' } },
});

editor.diagnostics = createTreeSitterDiagnostics(parser);
```

The provider maps parser `ERROR` and `MISSING` nodes to error diagnostics,
clamps ranges and gives zero-width missing nodes a visible span. It deletes the
parsed tree after reading it. If the runtime, grammar or parse is unavailable
—including a blocked CSP or a missing asset—it returns the lexical
`createSyntaxDiagnostics()` result instead; pass `fallback` to override that
provider or `language` to pin the grammar. The editor keeps discarding stale
async responses when the value changes. See
[Parser runtime](./code.md#parser-runtime-web-tree-sitter) for asset and CSP
configuration.

### Document symbols

Enrich an existing provider with the identifiers already present in the
document:

```ts
import { withDocumentSymbols } from '@lumbre-ui/components/code-editor/symbols';

editor.completions = withDocumentSymbols(({ language }) => keywords[language] ?? []);
```

The helper extracts identifiers, shell variables, markup tags and attributes,
CSS properties and configuration keys, skips strings and comments, filters by
the current prefix and places document symbols before the provider items.
Duplicates keep the provider metadata, results are ordered by proximity to the
caret and then by frequency, and the merged list is capped at 50 items by
default (`{ limit }` overrides it). `createDocumentSymbols()` returns a provider
with only document symbols, and `{ language }` pins extraction to one language.

This is lexical assistance, not semantic analysis: it never resolves types,
imports or cross-file symbols.

#### Parser-backed document symbols

Use the parser-backed provider with the same completion contract and the
existing autocomplete UI:

```ts
import { createTreeSitterParser } from '@lumbre-ui/components/code/tree-sitter';
import { createTreeSitterDocumentSymbols } from '@lumbre-ui/components/code-editor/symbols/tree-sitter';

const parser = createTreeSitterParser({
  runtime: { wasm: { url: '/assets/web-tree-sitter.wasm' } },
  grammars: { typescript: { url: '/assets/tree-sitter-typescript.wasm' } },
});

editor.completions = createTreeSitterDocumentSymbols(parser);
```

It walks named AST nodes, collects declarations, identifiers, tags, attributes
and properties with their completion kinds, skips parser error/missing nodes,
filters by the current prefix and ranks closest symbols first with a limit of
50 by default (`{ limit }` or `{ language }` override it). When the parser or
grammar is unavailable it falls back to the lexical `createDocumentSymbols()`
provider; `fallback` replaces that provider. The editor ignores stale async
completion responses. Existing keyword providers can be composed by the
application around the returned `CodeCompletionProvider`.

The parser providers are opt-in subpaths with their own size budgets; the base
diagnostics and symbols entries, `CodeHighlighter` and `CodeEditorAdapter`
contracts stay unchanged. Highlighting remains lexical because
`CodeHighlighter.tokenize()` is synchronous and must round-trip the source.

### Line endings

The status row includes a line-ending selector (LF, CRLF, CR). It reports the
dominant ending in `value` and converts the whole file when another option is
chosen:

```ts
const editor = document.querySelector('lm-code-editor');
editor.lineEnding; // 'lf' | 'crlf' | 'cr'
editor.setLineEnding('crlf'); // rewrites every line ending
```

`setLineEnding()` keeps the caret, marks the editor dirty and emits `lm-input`
plus `lm-eol-change` with `{ eol, value }`. It is a whole-file conversion: the
native textarea reports `lf` for lines typed afterwards. The selector is
disabled for read-only, loading and external-engine sessions.

### Indentation and shortcuts

Pressing Enter inserts a new line with the current indentation and adds one level
after `{`, `[` or `(`. The status-bar selector sets the width from 1 to 8 spaces
and is bound to `indent-size`. Values outside that range are normalized, and the
selector is disabled for read-only, loading and external-engine sessions:

```html
<lm-code-editor indent-size="4" line-numbers></lm-code-editor>
```

Changing the selector emits `lm-indent-change` with `{ size }`. Enter uses the
native `insertText` command when the browser supports it so the newline stays in
the textarea undo history; otherwise it falls back to a programmatic range edit.

Tab and Shift+Tab indent or outdent the caret line or every line in the
selection. Use `tab-behavior="focus"` to leave Tab to the browser. Shortcut
resolution lives in a shared, DOM-free `editor/shortcuts.ts` core that the shell
also uses for Ctrl/Cmd+S and the code editor for completions.

### Status and selection

```html
<lm-code-editor line-numbers></lm-code-editor>
<script type="module">
  const editor = document.querySelector('lm-code-editor');
  editor.addEventListener('lm-selection-change', (event) => {
    const { line, column } = event.detail;
    console.log(`Ln ${line}, Col ${column}`);
  });
</script>
```

## API

### Attributes and properties

`lm-code-editor` also supports the [editor host properties](./editor.md#attributes-and-properties).

| Attribute             | Property             | Type                     | Default    | Description                                       |
| --------------------- | -------------------- | ------------------------ | ---------- | ------------------------------------------------- |
| `value`               | `value`              | `string`                 | `""`       | Current source value                              |
| `language`            | `language`           | `string`                 | `""`       | Explicit language id or alias                     |
| `name`                | `name`               | `string`                 | `""`       | File name used for detection                      |
| `mime-type`           | `mimeType`           | `string`                 | `""`       | MIME type used for detection                      |
| `file`                | `file`               | `File`                   | none       | Metadata only; contents are not read              |
| `line-numbers`        | `lineNumbers`        | `boolean`                | `false`    | Shows the line-number gutter                      |
| `wrap`                | `wrap`               | `boolean`                | `false`    | Wraps lines and disables overlay and gutter       |
| `indent-size`         | `indentSize`         | `number`                 | `2`        | Spaces inserted by Tab                            |
| `tab-behavior`        | `tabBehavior`        | `"indent" \| "focus"`    | `"indent"` | Whether Tab indents or moves focus                |
| —                     | `highlighter`        | `CodeHighlighter`        | none       | Instance highlighter override                     |
| `adapter`             | `adapter`            | `string`                 | `""`       | Engine id; empty or `textarea` uses the built-in  |
| —                     | `adapters`           | `CodeEditorAdapter[]`    | `[]`       | Instance engine adapters                          |
| —                     | `completions`        | `CodeCompletionProvider` | none       | Opt-in provider for the textarea engine           |
| `completion-triggers` | `completionTriggers` | `string`                 | `"."`      | Characters that open completions without a prefix |
| —                     | `diagnostics`        | `CodeDiagnosticProvider` | none       | Opt-in provider for syntax diagnostics            |
| —                     | `history`            | `boolean`                | `false`    | Opt-in value and selection history                |

### Methods

- `focus()` focuses the textarea or the mounted engine.
- `reset()` restores the initial value and clears `dirty`.
- `refreshDiagnostics()` re-runs the diagnostic provider immediately.
- `setLineEnding(eol)` rewrites every line ending in `value` (`lf`, `crlf` or `cr`).
- `undo()` and `redo()` travel the internal history when `history` is enabled.
- `clearHistory()` forgets every recorded step.
- `canUndo` and `canRedo` report availability without a step.

When `history` is `true` the editor records value and selection changes,
including programmatic writes, in a `CommandHistory` from
`@lumbre-ui/core/history`; Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z and Ctrl+Y drive it and
consecutive keystrokes within 800 ms collapse into one step. With `history` off
the native textarea undo stack is untouched.

### Events

- `lm-input`: user edit. Detail `{ value, dirty }`.
- `lm-change`: committed textarea value. Detail `{ value }`.
- `lm-save`: Ctrl/Cmd+S. Detail `{ value }`.
- `lm-selection-change`: selection changed. Detail `{ start, end, line, column }`.
- `lm-completion-insert`: a completion was accepted. Detail `{ item, value, position }`.
- `lm-diagnostic`: diagnostics recalculated. Detail `{ diagnostics }`.
- `lm-history-change`: history availability changed. Detail `{ canUndo, canRedo }`.
- `lm-eol-change`: line endings converted. Detail `{ eol, value }`.
- `lm-indent-change`: indentation width changed. Detail `{ size }`.
- `lm-error`: a requested adapter could not mount. Detail `{ adapter }`.

### Adapter contract

```ts
interface CodeEditorAdapter {
  id: string;
  languages?: string[];
  priority?: number;
  mount(
    host: HTMLElement,
    context: CodeEditorAdapterContext,
  ): CodeEditorSession | Promise<CodeEditorSession>;
}

interface CodeEditorSession {
  setValue(value: string): void;
  getValue(): string;
  setReadOnly(readOnly: boolean): void;
  focus(): void;
  destroy(): void;
  setSelection?(start: number, end: number): void;
}
```

`context` exposes `host`, `value`, `language`, `label`, `readOnly`,
`emitInput()`, `emitChange()`, `requestSave()` and `updateStatus()`. Instance
adapters win over the global registry.

### Parts

| Part                | Description                    |
| ------------------- | ------------------------------ |
| `base`              | Editor wrapper                 |
| `header`            | Header row                     |
| `toolbar`           | Toolbar row                    |
| `surface`           | Editing surface                |
| `gutter`            | Line-number gutter             |
| `gutter-track`      | Scrollable gutter content      |
| `editor`            | Textarea and highlight wrapper |
| `highlight`         | Highlighted overlay            |
| `textarea`          | Native textarea                |
| `engine`            | External engine host           |
| `loading`           | Loading overlay                |
| `message`           | Error message                  |
| `completion`        | Completion popup wrapper       |
| `completion-list`   | Completion listbox             |
| `completion-option` | One completion option          |
| `completion-label`  | Option label                   |
| `completion-detail` | Option detail                  |
| `status`            | Status row                     |
| `status-language`   | Language label                 |
| `status-position`   | Line and column                |
| `diagnostic-count`  | Error and warning counters     |
| `status-eol`        | Line-ending selector           |
| `status-indent`     | Indentation width selector     |
| `dirty`             | Unsaved-changes indicator      |

### CSS custom properties

| Property                     | Description            |
| ---------------------------- | ---------------------- |
| `--lm-code-editor-min-block` | Minimum editing height |
| `--lm-code-font`             | Code font family       |
| `--lm-code-font-size`        | Code font size         |
| `--lm-code-line-height`      | Code line height       |
| `--lm-code-padding`          | Editor padding         |
| `--lm-code-gutter-bg`        | Gutter background      |
| `--lm-code-gutter-fg`        | Gutter text color      |
| `--lm-code-keyword`          | Keyword color          |
| `--lm-code-string`           | String color           |
| `--lm-code-comment`          | Comment color          |

## Accessibility

- The native textarea keeps the accessible value and selection.
- The highlighted overlay and the gutter are hidden from assistive technology.
- The textarea has a localized fallback label when `label` is empty.
- Tab indents by default; set `tab-behavior="focus"` to keep the browser focus
  behavior.
- The editor is a labelled group when `label` is set.
- Loading is announced through a status region and errors use `role="alert"`.
- With `completions`, the editing surface is an editable combobox that controls
  a labelled listbox. The active option is exposed through
  `aria-activedescendant`, and caret movement closes the list.
- With `diagnostics`, the textarea sets `aria-invalid` when errors exist and is
  described by a polite live region with the counts and the first message. The
  status row shows only the counters; the message is also exposed in the token
  title. Underlines never rely on color alone.
- The line-ending and indentation selectors are native `<select>` elements with a
  localized accessible name, keyboard support and a visible focus ring.
- The fallback editor name, completion listbox name, status labels, dirty text
  and localized diagnostic counts/messages update when the active locale changes.
- Gutter padding and borders use logical properties; wrapping hides the gutter
  and overlay, and the completion list stays inside the editor on narrow and RTL
  layouts.
- Forced-colors mode maps surfaces, gutter, textarea, completion list and active
  option to `CanvasText`, `Canvas`, `Highlight` and `HighlightText`; the shared
  editor shell respects `prefers-reduced-motion`.

## Related

- [Editor](./editor.md)
- [Code](./code.md)
- [Agnostic content components](../agnostic-content.md)
- [API guidelines](../api-guidelines.md)
