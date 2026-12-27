import { afterEach, describe, expect, it } from 'vitest';
import { expectAxeClean } from '@test-utils/axe';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { resetViewport, setViewport } from '@test-utils/viewport';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import './markdown.js';
import { registerMarkdownDiagramRenderer } from './diagram-renderer.js';
import type { LmMarkdown } from './markdown.js';
import { markdownStyles } from './markdown.styles.js';
import { mermaidRenderer } from './mermaid.js';

const SOURCE = `# Markdown preview

A paragraph with **strong**, *emphasis*, \`inline code\` and a [link](https://example.com).

> A quote with **content**.

- One
- Two
  - Nested

3. Three
4. Four

\`\`\`ts
const answer = 42;
\`\`\`

![Alt](/image.png)

---
`;

function createMarkdown(markdown = SOURCE): LmMarkdown {
  const main = document.createElement('main');
  main.style.inlineSize = '560px';
  const element = document.createElement('lm-markdown') as LmMarkdown;
  element.label = 'Markdown preview';
  element.markdown = markdown;
  main.append(element);
  document.body.append(main);
  return element;
}

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-lm-theme');
  document.documentElement.removeAttribute('dir');
  resetViewport();
});

describe('lm-markdown in the browser', () => {
  it('has no axe violations in light and dark themes', async () => {
    const markdown = createMarkdown();
    await markdown.updateComplete;

    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await markdown.updateComplete;
      await expectAxeClean();
    }
  });

  it('has no axe violations with raw HTML and unsafe links', async () => {
    const markdown = createMarkdown(
      '<script>alert(1)</script>\n\n[bad](javascript:alert(1))\n\n![bad](data:image/png;base64,x)',
    );
    await markdown.updateComplete;

    await expectAxeClean();
    expect(markdown.shadowRoot?.querySelector('script')).toBeNull();
    expect(markdown.shadowRoot?.querySelector('a')).toBeNull();
  });

  it('has no axe violations in RTL', async () => {
    document.documentElement.dir = 'rtl';
    const markdown = createMarkdown();
    await markdown.updateComplete;

    await expectAxeClean();
  });

  it('renders a fenced code block with lm-code', async () => {
    const markdown = createMarkdown('```ts\nconst answer = 42;\n```');
    await markdown.updateComplete;

    const code = markdown.shadowRoot?.querySelector('lm-code');
    expect(code).not.toBeNull();
    await (code as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
    expect(code?.shadowRoot?.textContent).toContain('const answer = 42;');
  });

  it('keeps images inside the available width', async () => {
    const markdown = createMarkdown('![Wide](data:image/png;base64,aaaa)');
    await markdown.updateComplete;

    expect(markdown.shadowRoot?.querySelector('img')).toBeNull();
  });

  it('renders accessible mermaid flowcharts in light/dark themes and forced-colors CSS', async () => {
    const dispose = registerMarkdownDiagramRenderer(mermaidRenderer);
    try {
      const markdown = createMarkdown(
        '```mermaid\nflowchart TD\n  A[Start] --> B{Decision}\n  B -->|Yes| C[Done]\n```',
      );
      await markdown.updateComplete;

      expect(markdown.shadowRoot?.querySelector('lm-code')).toBeNull();
      const figure = markdown.shadowRoot?.querySelector('figure[part~="diagram"]');
      const svg = figure?.querySelector('svg');
      expect(svg).not.toBeNull();
      expect(svg?.getAttribute('role')).toBe('img');
      expect(svg?.getAttribute('aria-label')).toBe('Mermaid flowchart');
      expect(svg?.querySelector('title')?.textContent).toBe('Mermaid flowchart');
      expect(svg?.querySelector('desc')?.textContent).toContain('Start');
      expect(svg?.textContent).toContain('Decision');
      expect(svg?.textContent).toContain('Yes');

      for (const theme of ['light', 'dark'] as const) {
        document.documentElement.dataset.lmTheme = theme;
        await markdown.updateComplete;
        await expectAxeClean();
      }

      const styles = markdownStyles.cssText;
      expect(styles).toContain('.diagram');
      expect(styles).toContain('--lm-markdown-diagram-bg');
      expect(styles).toContain('forced-colors: active');
      expect(styles).toContain('CanvasText');
      expect(styles).toContain('Canvas');
    } finally {
      dispose();
    }
  });

  it('localizes the default mermaid diagram title', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    const dispose = registerMarkdownDiagramRenderer(mermaidRenderer);
    try {
      const markdown = createMarkdown('```mermaid\nflowchart TD\n  A-->B\n```');
      await markdown.updateComplete;
      expect(markdown.shadowRoot?.querySelector('svg title')?.textContent).toBe(
        'Diagrama de flujo Mermaid',
      );
      expect(markdown.shadowRoot?.querySelector('svg')?.getAttribute('aria-label')).toBe(
        'Diagrama de flujo Mermaid',
      );
    } finally {
      dispose();
      await configureLumbreLocalization({ locale: 'en' });
    }
  });

  it('escapes untrusted mermaid labels and sanitizes before rendering', async () => {
    const dispose = registerMarkdownDiagramRenderer(mermaidRenderer);
    try {
      const markdown = createMarkdown(
        [
          '```mermaid',
          'flowchart TD',
          '  A["<script>alert(1)</script>"] --> B["x & y"]',
          '  click A "javascript:alert(1)"',
          '```',
        ].join('\n'),
      );
      await markdown.updateComplete;

      const svg = markdown.shadowRoot?.querySelector('figure[part~="diagram"] svg');
      expect(svg).not.toBeNull();
      expect(svg?.querySelector('script')).toBeNull();
      expect(svg?.querySelector('[onload]')).toBeNull();
      expect(svg?.querySelector('[onclick]')).toBeNull();
      expect(svg?.querySelector('a')).toBeNull();
      expect(svg?.querySelector('image')).toBeNull();
      expect(svg?.querySelector('foreignObject')).toBeNull();
      expect(svg?.textContent).toContain('<script>alert(1)</script>');
      expect(svg?.textContent).toContain('x & y');
      await expectAxeClean();
    } finally {
      dispose();
    }
  });

  it('supports a mobile RTL container, safe parser fallback and forced-colors CSS', async () => {
    document.documentElement.dir = 'rtl';
    setViewport('mobile');
    const markdown = createMarkdown();
    const main = markdown.parentElement;
    if (main) main.style.inlineSize = '100%';
    await markdown.updateComplete;

    expect(markdown.matches(':dir(rtl)')).toBe(true);
    expect(markdown.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth + 1);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );

    markdown.parser = {
      id: 'broken',
      parse: () => {
        throw new Error('parser failed');
      },
    };
    markdown.markdown = '# Raw fallback';
    await markdown.updateComplete;
    const fallback = markdown.shadowRoot?.querySelector('[part~="fallback"]');
    expect(fallback?.textContent).toContain('# Raw fallback');
    expect(Array.from(fallback?.children ?? [])).toHaveLength(0);

    const styles = markdownStyles.cssText;
    expect(styles).toContain('padding-inline-start');
    expect(styles).toContain('border-inline-start');
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('CanvasText');
    expect(styles).toContain('Canvas');
    expect(styles).not.toContain('animation:');
    expect(styles).not.toContain('transition:');
    await expectAxeClean();
  });
});
