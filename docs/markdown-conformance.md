# Markdown conformance

Status: **L1**.

[`lm-markdown`](./components/markdown.md) renders Markdown as Lit templates
from a neutral AST. The work is split into three documented levels. This release
implements **L1 only** with the `lumbre-l1` parser; L2 and L3 are roadmap.

Levels are documentation and planning, not runtime modes. There is no `level`
attribute and no `flavor` property in this version.

## L1 — Minimal subset

| Blocks                                                           | Inline                                                   |
| ---------------------------------------------------------------- | -------------------------------------------------------- |
| Paragraphs                                                       | Text and backslash escapes                               |
| ATX headings (`#` through `######`)                              | Code spans                                               |
| Fenced code with three backticks or three tildes, plus info text | `*em*`, `**strong**`, `***both***`, `_em_`, `__strong__` |
| Nested blockquotes                                               | Inline links with an optional title                      |
| Ordered and unordered lists, nested, tight and loose             | Inline images with an optional title                     |
| Thematic breaks                                                  | Autolinks (`<https://…>` and `<mail@…>`)                 |
| Blank lines                                                      | Soft and hard breaks                                     |
|                                                                  | Numeric entities and a small set of named entities       |

### Not in L1

- Setext headings (`===` or `---` under a paragraph).
- Indented code blocks.
- HTML blocks and inline HTML: rendered as escaped text.
- Reference links and link definitions.
- Lazy continuation in blockquotes and lists.
- Exact tab semantics: tabs expand to four spaces.
- Full emphasis and link-destination edge cases.
- GFM tables, strikethrough, task lists and GFM autolinks.
- Heading IDs, callouts and link interception.

Unsupported syntax degrades to text. It never loses content and never injects
HTML. For the supported constructs, L1 follows CommonMark 0.31.2 in the
documented cases.

Known deviations until L2:

- `foo` followed by `---` renders a paragraph and a thematic break, not a setext
  heading.
- Indented text stays a paragraph.
- A blockquote without `>` on the next line closes instead of continuing through
  lazy continuation.

## L2 — CommonMark

The target is **100 % of the 652 examples of CommonMark 0.31.2** with extensions
disabled. This includes setext headings, indented code, HTML blocks and inline
HTML, reference links, tabs, lazy continuation, link destinations and titles,
the full entity set and the full emphasis algorithm.

Conformance is measured at the **AST level**, not in the rendered document.
CommonMark includes raw HTML: the AST represents it, but `lm-markdown` never
injects it. The production renderer always escapes it; a test-only strict
renderer can compare against the spec.

L2 does not depend on `marked` or another parser library. A future adapter may
implement the same AST for consumers that need a different parser, but the
built-in parser remains the default.

## L3 — Lumbre enrichment

L3 is additive and explicitly **not CommonMark**:

- GFM-inspired tables, strikethrough, task lists and autolinks.
- Heading IDs and anchors.
- Callouts rendered with `lm-alert`.
- Fence metadata such as a filename or highlighted line ranges.
- Opt-in Mermaid flowchart diagrams for fenced `mermaid` blocks; without a
  registered diagram renderer the fence stays L1 code.
- Link interception through a pure `lm-navigate` event.

L3 must be disabled when running L2 conformance. The public component keeps the
Lumbre profile; conformance tests pass an internal options object with
extensions disabled.

## Security

- No `innerHTML` or `unsafeHTML`; the AST is rendered with Lit templates.
- Raw HTML is escaped, never executed.
- Links and images accept `http`, `https`, `mailto`, `tel`, `#` and relative
  destinations. `javascript:` and `data:` are rejected.
- The renderer revalidates every link and image destination before emitting a
  node, including ASTs produced by a custom parser. A parser cannot widen the
  allowlist.
- The component does not add `target` or `rel`; consumers keep control of
  navigation.
- Images are URLs. The browser loads them; the component does not fetch them.
- Diagram SVG produced by an opt-in renderer is sanitized with the shared
  element and attribute allowlist before rendering; scripts, inline events,
  inline styles and external resources are removed.

## Parser contract

```ts
export interface MarkdownParser {
  id: string;
  parse(source: string): MarkdownBlock[];
}
```

`lm-markdown` uses the built-in L1 parser when `parser` is not set. A custom
parser produces the same `MarkdownBlock` AST and is rendered by the same safe
renderer. The renderer revalidates links, images and raw text for every AST, so
a custom parser cannot bypass the URL allowlist or the escaping boundary.

## Roadmap

- L1 ships with this release.
- L2 starts with the conformance harness and grows until the full spec passes.
- L3 features are documented per feature as they land.

## Related

- [Agnostic content components](./agnostic-content.md)
- [ADR 0007](./adr/0007-contenido-agnostico.md)
- [API guidelines](./api-guidelines.md)
