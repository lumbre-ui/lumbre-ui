import { html, nothing, type PropertyValues } from 'lit';
import { defineElement, LumbreElement } from '@lumbre-ui/core';
import { enableLocaleUpdates } from '@lumbre-ui/core/i18n';
import '../code/code.js';
import type { MarkdownBlock, MarkdownParser } from './ast.js';
import {
  subscribeMarkdownDiagramRenderers,
  type MarkdownDiagramRenderer,
} from './diagram-renderer.js';
import { markdownParser } from './parser.js';
import { renderMarkdown } from './render.js';
import { markdownStyles } from './markdown.styles.js';

/**
 * A safe Markdown preview rendered from a neutral AST.
 *
 * L1 supports paragraphs, ATX headings, fenced code, nested blockquotes,
 * ordered and unordered lists, thematic breaks, inline code, emphasis, links,
 * images, autolinks, entities and hard/soft breaks. Raw HTML is rendered as
 * text; links and images use a protocol allowlist. Fenced code uses `lm-code`
 * unless a registered diagram renderer handles its language. Set `parser` to
 * replace the built-in L1 parser with another AST producer.
 *
 * @summary Safe Markdown preview with a pluggable parser and diagram renderers.
 *
 * @customElement lm-markdown
 *
 * @part base - The preview wrapper.
 * @part content - The rendered document.
 * @part code - A fenced code block rendered with `lm-code`.
 * @part diagram - A fenced diagram rendered by a registered diagram renderer.
 * @part inline-code - An inline code span.
 * @part fallback - Raw source shown when a custom parser throws.
 *
 * @cssprop --lm-markdown-gap - Paragraph and block spacing.
 * @cssprop --lm-markdown-heading-gap - Space above headings.
 * @cssprop --lm-markdown-code-bg - Inline and fenced code background.
 * @cssprop --lm-markdown-quote-border - Blockquote accent border.
 * @cssprop --lm-markdown-diagram-bg - Diagram surface background.
 * @cssprop --lm-markdown-diagram-border - Diagram border color.
 * @cssprop --lm-markdown-diagram-fg - Diagram label color.
 * @cssprop --lm-markdown-diagram-accent - Diagram node outline color.
 *
 * @fires lm-error - Emitted when a custom parser throws. The source is shown as a safe fallback.
 */
export class LmMarkdown extends LumbreElement {
  static styles = markdownStyles;

  static properties = {
    markdown: { type: String },
    parser: { attribute: false },
    label: { type: String },
    diagramRenderers: { attribute: false },
  };

  /** Markdown source. */
  declare markdown: string;
  /** Parser override. Defaults to the built-in L1 parser. */
  declare parser: MarkdownParser | undefined;
  /** Accessible name for the preview region. */
  declare label: string;
  /** Diagram renderers for fenced diagram languages; tried before the global registry. */
  declare diagramRenderers: readonly MarkdownDiagramRenderer[];

  private blocks: MarkdownBlock[] = [];
  private parseError = false;
  private readonly disposers: Array<() => void> = [];

  constructor() {
    super();
    this.markdown = '';
    this.parser = markdownParser;
    this.label = '';
    this.diagramRenderers = [];
    enableLocaleUpdates(this);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.disposers.push(subscribeMarkdownDiagramRenderers(() => this.requestUpdate()));
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    for (const dispose of this.disposers) dispose();
    this.disposers.length = 0;
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (this.hasUpdated && !changed.has('markdown') && !changed.has('parser')) return;

    try {
      this.blocks = (this.parser ?? markdownParser).parse(this.markdown);
      this.parseError = false;
    } catch (error) {
      this.blocks = [];
      this.parseError = true;
      this.emit('lm-error', { error });
    }
  }

  protected render() {
    return html`
      <div
        part="base"
        class="base"
        role=${this.label ? 'region' : nothing}
        aria-label=${this.label || nothing}
      >
        <div part="content" class="content">
          ${
            this.parseError
              ? html`<pre part="fallback" class="fallback">${this.markdown}</pre>`
              : renderMarkdown(this.blocks, this.diagramRenderers)
          }
        </div>
      </div>
    `;
  }
}

defineElement('lm-markdown', LmMarkdown);

declare global {
  interface HTMLElementTagNameMap {
    'lm-markdown': LmMarkdown;
  }
}
