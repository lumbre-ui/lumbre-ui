// Generated from the playground demo sections. Each module owns its imports.
import '@lumbre-ui/components/markdown';
import '@lumbre-ui/components/select';
import { registerMarkdownDiagramRenderer } from '@lumbre-ui/components/markdown';
import { mermaidRenderer } from '@lumbre-ui/components/markdown/mermaid';
import { MARKDOWN_SAMPLES } from './samples.js';
import type { LmMarkdown, LmSelect } from '@lumbre-ui/components';

const markup = `
    <section class="section" data-page="markdown">
      <h2>Markdown</h2>
      <div class="demo-controls">
        <lm-select id="markdown-sample" label="Sample" value="readme">
          <option value="readme">Readme</option>
          <option value="code">Code fence</option>
          <option value="safety">Safety</option>
          <option value="mermaid">Mermaid flowchart</option>
        </lm-select>
      </div>
      <lm-markdown
        id="markdown-demo"
        label="Markdown preview"
        style="margin-block-start: var(--lm-space-4); max-inline-size: 44rem"
      ></lm-markdown>
    </section>

`;

export function render(): string {
  return markup;
}

export function setup(): void {
  registerMarkdownDiagramRenderer(mermaidRenderer);
  const markdownDemo = document.querySelector<LmMarkdown>('#markdown-demo');
  const markdownSample = document.querySelector<LmSelect>('#markdown-sample');

  function updateMarkdownDemo(): void {
    if (!markdownDemo || !markdownSample) return;
    const sample = MARKDOWN_SAMPLES[markdownSample.value as keyof typeof MARKDOWN_SAMPLES];
    if (sample) markdownDemo.markdown = sample;
  }

  markdownSample?.addEventListener('lm-change', updateMarkdownDemo);
  updateMarkdownDemo();
}
