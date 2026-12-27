# Markdown

Status: **experimental**.

`<lm-markdown>` renders a safe Markdown preview from a neutral AST. L1 supports
paragraphs, ATX headings, fenced code, nested blockquotes, ordered and unordered
lists, thematic breaks, inline code, emphasis, links, images, autolinks, entities
and hard/soft breaks. The full matrix is in
[Markdown conformance](../markdown-conformance.md).

The parser is built in and DOM-free. Raw HTML is rendered as text; links and
images use a protocol allowlist. Fenced code is rendered with
[Code](./code.md). L2 (full CommonMark) and L3 (Lumbre enrichment) are roadmap,
not part of this release.

## Installation

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/markdown';
```

## Examples

Basic preview:

```html
<lm-markdown label="Readme"></lm-markdown>
<script type="module">
  const preview = document.querySelector('lm-markdown');
  preview.markdown = `# Release notes

- Faster previews
- **Safe** links and images

\`\`\`ts
const answer = 42;
\`\`\`
`;
</script>
```

Custom parser with the same AST:

```ts
import type { MarkdownParser } from '@lumbre-ui/components/markdown';

const parser: MarkdownParser = {
  id: 'custom',
  parse(source) {
    return [
      {
        type: 'paragraph',
        children: [{ type: 'text', value: source }],
      },
    ];
  },
};

document.querySelector('lm-markdown').parser = parser;
```

File preview integration:

```ts
import { registerFilePreviewRenderer } from '@lumbre-ui/components/file-preview';
import { createMarkdownFilePreviewRenderer } from '@lumbre-ui/components/markdown';

const dispose = registerFilePreviewRenderer(createMarkdownFilePreviewRenderer());
```

The renderer uses the `readText()` limit of `lm-file-preview`, so large files
are truncated before parsing. It is opt-in; importing `lm-markdown` alone does
not change the built-in text preview.

### Opt-in Mermaid flowcharts

Fenced blocks stay `lm-code` by default. Register the Mermaid diagram renderer
to render ` ```mermaid ` flowcharts as SVG diagrams; unregistered fences and
unsupported Mermaid diagram types keep the code fallback:

```ts
import '@lumbre-ui/components/markdown';
import { registerMarkdownDiagramRenderer } from '@lumbre-ui/components/markdown';
import { mermaidRenderer } from '@lumbre-ui/components/markdown/mermaid';

registerMarkdownDiagramRenderer(mermaidRenderer);
```

```html
<lm-markdown label="Release flow"></lm-markdown>
<script type="module">
  document.querySelector('lm-markdown').markdown = `\`\`\`mermaid
flowchart TD
  A[Draft] --> B{Review}
  B -->|Approve| C[Publish]
  B -->|Changes| A
\`\`\``;
</script>
```

The built-in renderer parses Mermaid flowcharts (`flowchart`/`graph` in
`TD`, `TB`, `BT`, `RL` and `LR` directions), nodes, shapes, edges, link labels,
comments, frontmatter and accessibility metadata (`accTitle`/`accDescr`).
Subgraphs are ignored while their nodes and edges still render. Unsupported
diagram types fall back to `lm-code`.

The `mermaid` subpath owns its parser and SVG generator, with its own size
budget. Registering it never changes the `lm-markdown` element entry in the
aggregate.

## API

### Attributes and properties

| Attribute  | Property           | Type                        | Default     | Description                                                  |
| ---------- | ------------------ | --------------------------- | ----------- | ------------------------------------------------------------ |
| `markdown` | `markdown`         | `string`                    | `""`        | Markdown source                                              |
| —          | `parser`           | `MarkdownParser`            | built-in L1 | Parser override                                              |
| `label`    | `label`            | `string`                    | `""`        | Accessible name for the region                               |
| —          | `diagramRenderers` | `MarkdownDiagramRenderer[]` | `[]`        | Instance diagram renderers, tried before the global registry |

### Helpers

```ts
import { markdownParser, parseMarkdown } from '@lumbre-ui/components/markdown';

parseMarkdown('# Title');
markdownParser.id; // 'lumbre-l1'
```

The exported AST types are `MarkdownBlock`, `MarkdownInline` and
`MarkdownParser`. Diagram renderers use `MarkdownDiagramRenderer` and
`MarkdownDiagram`; the registry exports `registerMarkdownDiagramRenderer`,
`unregisterMarkdownDiagramRenderer`, `getMarkdownDiagramRenderers`,
`resolveMarkdownDiagramRenderer` and `subscribeMarkdownDiagramRenderers`.
`registerMarkdownDiagramRenderer()` returns a disposer. Renderers are resolved
by language, trying instance `diagramRenderers` before the global registry and
higher priorities first.

### Events

- `lm-error` fires when a custom parser throws. The source is shown as a safe
  raw-text fallback.

### Slots

None.

### Parts

| Part          | Description                                |
| ------------- | ------------------------------------------ |
| `base`        | Preview wrapper                            |
| `content`     | Rendered document                          |
| `code`        | Fenced code block rendered with `lm-code`  |
| `diagram`     | Fenced diagram rendered as a sanitized SVG |
| `inline-code` | Inline code span                           |
| `fallback`    | Raw source shown when a parser throws      |

### CSS custom properties

| Property                       | Description                |
| ------------------------------ | -------------------------- |
| `--lm-markdown-gap`            | Block spacing              |
| `--lm-markdown-heading-gap`    | Space above headings       |
| `--lm-markdown-code-bg`        | Inline and fenced code bg  |
| `--lm-markdown-quote-border`   | Blockquote accent border   |
| `--lm-markdown-diagram-bg`     | Diagram surface background |
| `--lm-markdown-diagram-border` | Diagram border color       |
| `--lm-markdown-diagram-fg`     | Diagram label color        |
| `--lm-markdown-diagram-accent` | Diagram node outline color |

## Security

- The AST is rendered with Lit templates; raw HTML never reaches `innerHTML`.
- Links allow `http`, `https`, `mailto`, `tel`, `#` and relative destinations.
- Images allow `http`, `https`, relative and protocol-relative destinations.
- `javascript:`, `vbscript:` and `data:` are rejected. Unsafe links keep their
  text; unsafe images fall back to their alt text.
- External images are left to the browser; the component does not fetch them.
- Diagram SVG returned by any renderer is sanitized at the render boundary with
  an element and attribute allowlist before reaching the shadow root. Scripts,
  foreign objects, inline event handlers, inline styles, external references and
  unsafe URLs are removed; labels are escaped as text. Mermaid `click`
  directives are ignored and never produce links.
- Diagram renderers return SVG markup only; the host runs the sanitizer even for
  custom renderers, so a plugin cannot bypass the allowlist.

## Accessibility

- Headings keep the source level; the consumer is responsible for a sensible
  document outline.
- Lists, blockquotes, links and images use native semantic elements.
- Images always require alt text from the Markdown source.
- Fenced code uses the keyboard-scrollable `lm-code` surface.
- Mermaid flowcharts expose an accessible `<title>` and `<desc>` and a `role="img"`
  label; `accTitle` and `accDescr` override the default localized title and
  description. Diagram colors follow theme tokens for light/dark contrast, and
  `forced-colors` maps shapes, edges, labels and the diagram surface to
  `CanvasText`/`Canvas`. Diagrams scale inside narrow containers without
  horizontal overflow.
- Pass `label` to expose the preview as a named region.
- The preview has no automatic focus management; it is content, not a widget.
- The component has no built-in copy; headings, links, alt text and code come
  from the Markdown source and are supplied/localized by the application.
- Lists, blockquotes and inline/fenced code use logical inline margins,
  padding and borders for RTL; `overflow-wrap: anywhere`, responsive images and
  `lm-code` keep narrow mobile containers inside the viewport.
- Forced-colors mode maps text, headings, links, quote borders and code blocks
  to `CanvasText`/`Canvas`. There are no animations or transitions, so reduced
  motion needs no override.
- A custom parser failure falls back to the raw source as escaped text, emits
  `lm-error`, and never injects HTML.

## Related

- [Markdown conformance](../markdown-conformance.md)
- [Code](./code.md)
- [File preview](./file-preview.md)
- [Agnostic content components](../agnostic-content.md)
- [API guidelines](../api-guidelines.md)
