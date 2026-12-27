import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MarkdownParser } from './ast.js';
import {
  getMarkdownDiagramRenderers,
  registerMarkdownDiagramRenderer,
  resolveMarkdownDiagramRenderer,
  unregisterMarkdownDiagramRenderer,
  type MarkdownDiagramRenderer,
} from './diagram-renderer.js';
import { LmMarkdown } from './markdown.js';
import { mermaidRenderer } from './mermaid.js';

function createMarkdown(options: Partial<LmMarkdown> = {}): LmMarkdown {
  const markdown = document.createElement('lm-markdown') as LmMarkdown;
  Object.assign(markdown, options);
  document.body.append(markdown);
  return markdown;
}

function shadow(markdown: LmMarkdown): ShadowRoot {
  if (!markdown.shadowRoot) throw new Error('Missing shadow root');
  return markdown.shadowRoot;
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('lm-markdown', () => {
  it('renders semantic headings, paragraphs and emphasis', async () => {
    const markdown = createMarkdown({
      markdown: '# Title\n\nHello **world** and *friends*.',
    });
    await markdown.updateComplete;

    expect(shadow(markdown).querySelector('h1')?.textContent).toBe('Title');
    expect(shadow(markdown).querySelector('p strong')?.textContent).toBe('world');
    expect(shadow(markdown).querySelector('p em')?.textContent).toBe('friends');
  });

  it('renders tight and loose lists differently', async () => {
    const tight = createMarkdown({ markdown: '- One\n- Two' });
    await tight.updateComplete;
    expect(shadow(tight).querySelector('li > p')).toBeNull();

    tight.markdown = '- One\n\n- Two';
    await tight.updateComplete;
    expect(shadow(tight).querySelector('li > p')).not.toBeNull();

    tight.markdown = '3. Three';
    await tight.updateComplete;
    expect(shadow(tight).querySelector('ol')?.getAttribute('start')).toBe('3');
  });

  it('renders fenced code with lm-code', async () => {
    const markdown = createMarkdown({ markdown: '```ts\nconst a = 1;\n```' });
    await markdown.updateComplete;

    const code = shadow(markdown).querySelector<HTMLElement & { code: string }>('lm-code');
    expect(code).not.toBeNull();
    expect(code?.code).toBe('const a = 1;');
    expect(code?.getAttribute('language')).toBe('ts');
    expect(code?.hasAttribute('copy')).toBe(true);
  });

  it('renders links and images with a safe URL policy', async () => {
    const markdown = createMarkdown({
      markdown:
        '[safe](https://example.com "Home") [bad](javascript:alert(1)) ![alt](/image.png) ![bad](data:image/png;base64,x)',
    });
    await markdown.updateComplete;

    const links = shadow(markdown).querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute('href')).toBe('https://example.com');
    expect(links[0]?.getAttribute('title')).toBe('Home');

    const images = shadow(markdown).querySelectorAll('img');
    expect(images).toHaveLength(1);
    expect(images[0]?.getAttribute('src')).toBe('/image.png');
    expect(images[0]?.getAttribute('alt')).toBe('alt');
    expect(shadow(markdown).textContent).toContain('bad');
    expect(shadow(markdown).textContent).not.toContain('data:image');
  });

  it('escapes raw HTML instead of injecting it', async () => {
    const source = '<script>alert(1)</script>';
    const markdown = createMarkdown({ markdown: source });
    await markdown.updateComplete;

    expect(shadow(markdown).querySelector('script')).toBeNull();
    expect(shadow(markdown).textContent).toContain(source);
  });

  it('renders autolinks, escapes and hard breaks', async () => {
    const markdown = createMarkdown({
      markdown: '<https://example.com>\n\\*not em\\*  \nnext',
    });
    await markdown.updateComplete;

    expect(shadow(markdown).querySelector('a')?.getAttribute('href')).toBe('https://example.com');
    expect(shadow(markdown).textContent).toContain('*not em*');
    expect(shadow(markdown).querySelector('br')).not.toBeNull();
  });

  it('labels the preview region', async () => {
    const markdown = createMarkdown({ markdown: 'Hello', label: 'Readme' });
    await markdown.updateComplete;

    const base = shadow(markdown).querySelector('[part~="base"]');
    expect(base?.getAttribute('role')).toBe('region');
    expect(base?.getAttribute('aria-label')).toBe('Readme');
  });

  it('uses a custom parser', async () => {
    const parser: MarkdownParser = {
      id: 'custom',
      parse: () => [
        {
          type: 'paragraph',
          children: [{ type: 'text', value: 'custom output' }],
        },
      ],
    };
    const markdown = createMarkdown({ markdown: 'ignored', parser });
    await markdown.updateComplete;

    expect(shadow(markdown).textContent).toContain('custom output');
  });

  it('falls back to the source when a parser throws', async () => {
    const parser: MarkdownParser = {
      id: 'broken',
      parse: () => {
        throw new Error('boom');
      },
    };
    const markdown = createMarkdown({ markdown: '# raw source' });
    await markdown.updateComplete;
    const listener = vi.fn();
    markdown.addEventListener('lm-error', listener);

    markdown.parser = parser;
    await markdown.updateComplete;

    expect(listener).toHaveBeenCalledTimes(1);
    const fallback = shadow(markdown).querySelector('[part~="fallback"]');
    expect(fallback?.textContent).toContain('# raw source');
  });

  it('renders nothing for empty source', async () => {
    const markdown = createMarkdown({ markdown: '' });
    await markdown.updateComplete;

    expect(shadow(markdown).querySelector('[part~="content"]')?.textContent?.trim()).toBe('');
  });

  it('keeps a mermaid fence as code until a renderer is registered', async () => {
    const source = '```mermaid\nflowchart TD\n  A[Start] --> B[Done]\n```';
    const markdown = createMarkdown({ markdown: source });
    await markdown.updateComplete;

    expect(shadow(markdown).querySelector('lm-code')?.getAttribute('language')).toBe('mermaid');
    expect(shadow(markdown).querySelector('figure[part~="diagram"]')).toBeNull();

    const dispose = registerMarkdownDiagramRenderer(mermaidRenderer);
    try {
      await markdown.updateComplete;
      const figure = shadow(markdown).querySelector('figure[part~="diagram"]');
      expect(figure).not.toBeNull();
      expect(figure?.getAttribute('data-diagram')).toBe('mermaid');
      expect(shadow(markdown).querySelector('lm-code')).toBeNull();
      expect(figure?.querySelector('svg')?.getAttribute('role')).toBe('img');
      expect(figure?.querySelector('title')?.textContent).toBe('Mermaid flowchart');
      expect(figure?.querySelector('desc')?.textContent).toContain('Start');
      expect(figure?.textContent).toContain('Done');
    } finally {
      dispose();
    }
    await markdown.updateComplete;
    expect(shadow(markdown).querySelector('figure[part~="diagram"]')).toBeNull();
    expect(shadow(markdown).querySelector('lm-code')).not.toBeNull();
  });

  it('sanitizes SVG returned by a custom diagram renderer', async () => {
    const renderer: MarkdownDiagramRenderer = {
      id: 'unsafe',
      languages: ['diagram'],
      render: () => ({
        svg: [
          '<svg viewBox="0 0 10 10" role="img" aria-label="Safe" onload="alert(1)">',
          '<title>Safe</title><desc>Sanitized</desc>',
          '<script>alert(1)</script>',
          '<rect width="10" height="10" onclick="alert(1)" style="fill:red" fill="url(https://evil.example/x)"/>',
          '<image href="https://evil.example/x.png"/>',
          '<foreignObject><div>bad</div></foreignObject>',
          '</svg>',
        ].join(''),
      }),
    };
    const dispose = registerMarkdownDiagramRenderer(renderer);
    try {
      const markdown = createMarkdown({ markdown: '```diagram\ncontent\n```' });
      await markdown.updateComplete;
      const svg = shadow(markdown).querySelector('figure[part~="diagram"] svg');
      expect(svg).not.toBeNull();
      expect(svg?.getAttribute('role')).toBe('img');
      expect(svg?.querySelector('title')?.textContent).toBe('Safe');
      expect(svg?.querySelector('desc')?.textContent).toBe('Sanitized');
      expect(svg?.querySelector('script')).toBeNull();
      expect(svg?.querySelector('image')).toBeNull();
      expect(svg?.querySelector('foreignObject')).toBeNull();
      const rect = svg?.querySelector('rect');
      expect(rect?.getAttribute('onload')).toBeNull();
      expect(rect?.getAttribute('onclick')).toBeNull();
      expect(rect?.getAttribute('style')).toBeNull();
      expect(rect?.getAttribute('fill')).toBeNull();
    } finally {
      dispose();
    }
  });

  it('falls back to code when a diagram renderer returns null, throws or has no SVG', async () => {
    const renderers: MarkdownDiagramRenderer[] = [
      { id: 'broken-null', languages: ['broken'], render: () => null },
      { id: 'broken-empty', languages: ['broken'], render: () => ({ svg: '' }) },
      {
        id: 'broken-throw',
        languages: ['broken'],
        render: () => {
          throw new Error('boom');
        },
      },
    ];
    for (const renderer of renderers) {
      const dispose = registerMarkdownDiagramRenderer(renderer);
      try {
        const markdown = createMarkdown({ markdown: '```broken\nsource\n```' });
        await markdown.updateComplete;
        expect(shadow(markdown).querySelector('figure[part~="diagram"]')).toBeNull();
        expect(shadow(markdown).querySelector('lm-code')?.getAttribute('language')).toBe(
          'broken',
        );
      } finally {
        dispose();
      }
    }
  });

  it('resolves diagram renderers by language and instance precedence', async () => {
    const globalRenderer: MarkdownDiagramRenderer = {
      id: 'global-diagram',
      languages: ['demo'],
      priority: 1,
      render: () => ({ svg: '<svg><title>Global</title></svg>' }),
    };
    const instanceRenderer: MarkdownDiagramRenderer = {
      id: 'instance-diagram',
      languages: ['demo'],
      priority: 5,
      render: () => ({ svg: '<svg><title>Instance</title></svg>' }),
    };
    const dispose = registerMarkdownDiagramRenderer(globalRenderer);
    try {
      expect(getMarkdownDiagramRenderers().map((renderer) => renderer.id)).toContain(
        'global-diagram',
      );
      expect(resolveMarkdownDiagramRenderer('DEMO')?.id).toBe('global-diagram');
      expect(resolveMarkdownDiagramRenderer('DEMO', [instanceRenderer])?.id).toBe(
        'instance-diagram',
      );

      const markdown = createMarkdown({
        markdown: '```demo\ncontent\n```',
        diagramRenderers: [instanceRenderer],
      });
      await markdown.updateComplete;
      expect(shadow(markdown).querySelector('title')?.textContent).toBe('Instance');
      expect(unregisterMarkdownDiagramRenderer('global-diagram')).toBe(true);
      expect(unregisterMarkdownDiagramRenderer('global-diagram')).toBe(false);
    } finally {
      dispose();
    }
  });

  it('renders diagrams inside nested blocks and custom parser output', async () => {
    const parser: MarkdownParser = {
      id: 'diagram-parser',
      parse: () => [
        {
          type: 'blockquote',
          children: [{ type: 'code', language: 'mermaid', value: 'flowchart LR\n A-->B' }],
        },
      ],
    };
    const dispose = registerMarkdownDiagramRenderer(mermaidRenderer);
    try {
      const markdown = createMarkdown({ markdown: 'ignored', parser });
      await markdown.updateComplete;
      expect(shadow(markdown).querySelector('blockquote figure[part~="diagram"] svg')).not.toBeNull();
    } finally {
      dispose();
    }
  });
});
