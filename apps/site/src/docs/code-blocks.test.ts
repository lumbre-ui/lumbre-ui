import { afterEach, describe, expect, it } from 'vitest';
import type { DocPage } from './generated/docs.js';
import { hydrateCodeBlocks } from './code-blocks.js';
import { renderMarkdown } from './markdown.js';

function page(markdown: string): DocPage {
  return {
    slug: 'guides/example',
    source: 'docs/example.md',
    title: 'Example',
    group: 'guides',
    markdown,
  };
}

function renderInto(markdown: string): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderMarkdown(page(markdown));
  document.body.append(container);
  return container;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('hydrateCodeBlocks', () => {
  it('replaces fenced code with lm-code and keeps the language', () => {
    const container = renderInto('```ts\nconst answer = 42;\n```');

    expect(hydrateCodeBlocks(container)).toBe(1);

    const code = container.querySelector('lm-code');
    expect(code).not.toBeNull();
    expect(code?.code).toBe('const answer = 42;');
    expect(code?.language).toBe('ts');
    expect(code?.copy).toBe(true);
    expect(code?.lineNumbers).toBe(true);
    expect(container.querySelector('pre')).toBeNull();
  });

  it('leaves unlabeled blocks without line numbers', () => {
    const container = renderInto('```\nplain text\n```');

    hydrateCodeBlocks(container);

    const code = container.querySelector('lm-code');
    expect(code?.language).toBe('');
    expect(code?.lineNumbers).toBe(false);
    expect(code?.copy).toBe(true);
  });

  it('keeps heading ids, link rewriting and table wrapping', () => {
    const container = renderInto(
      '# Title\n\nSee [Markdown](./components/markdown.md).\n\n| A | B |\n| - | - |\n| 1 | 2 |\n',
    );

    hydrateCodeBlocks(container);

    expect(container.querySelector('h1')?.id).toBe('title');
    expect(container.querySelector('a')?.getAttribute('href')).toBe('#/components/markdown');
    expect(container.querySelector('.table-wrap table')).not.toBeNull();
  });

  it('escapes markup inside code and is idempotent', () => {
    const container = renderInto('```html\n<lm-button>Save</lm-button>\n```');

    hydrateCodeBlocks(container);
    hydrateCodeBlocks(container);

    const blocks = container.querySelectorAll('lm-code');
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.code).toBe('<lm-button>Save</lm-button>');
    expect(container.querySelector('button')).toBeNull();
  });

  it('does not touch inline code', () => {
    const container = renderInto('Inline `code` here.');

    hydrateCodeBlocks(container);

    expect(container.querySelector('p code')?.textContent).toBe('code');
    expect(container.querySelector('lm-code')).toBeNull();
  });

  it('creates framework code groups on opted-in pages', () => {
    const container = renderInto('```html\n<lm-button>Save</lm-button>\n```');

    hydrateCodeBlocks(container, { page: 'components/button' });

    const group = container.querySelector('.code-group');
    expect(group).not.toBeNull();
    expect(container.querySelector('pre')).toBeNull();
    expect(group?.querySelectorAll('[role="tab"]')).toHaveLength(4);
    expect(group?.querySelectorAll('[role="tabpanel"]')).toHaveLength(4);
    expect(group?.querySelectorAll('lm-code')).toHaveLength(4);
  });

  it('keeps single blocks outside the rollout allowlist', () => {
    const container = renderInto('```html\n<lm-button>Save</lm-button>\n```');

    hydrateCodeBlocks(container, { page: 'guides/router' });

    expect(container.querySelector('.code-group')).toBeNull();
    expect(container.querySelectorAll('lm-code')).toHaveLength(1);
  });

  it('keeps deferred component examples as single HTML blocks', () => {
    const container = renderInto('```html\n<lm-roadmap label="Product roadmap"></lm-roadmap>\n```');

    hydrateCodeBlocks(container, { page: 'components/roadmap' });

    expect(container.querySelector('.code-group')).toBeNull();
    expect(container.querySelectorAll('lm-code')).toHaveLength(1);
    expect(container.querySelector('lm-code')?.language).toBe('html');
  });

  it('keeps usage fences with inline scripts as single blocks', () => {
    const container = renderInto(
      '```html\n<lm-dialog label="Confirm"></lm-dialog>\n<script>dialog.show();</script>\n```',
    );

    hydrateCodeBlocks(container, { page: 'components/dialog' });

    expect(container.querySelector('.code-group')).toBeNull();
    expect(container.querySelector('lm-code')?.language).toBe('html');
  });

  it('creates Bun/npm tabs for installation commands on any page', () => {
    const container = renderInto('```bash\nbun add @lumbre-ui/components @lumbre-ui/core lit\n```');

    hydrateCodeBlocks(container, { page: 'guides/react' });

    const group = container.querySelector('.code-group');
    expect(group).not.toBeNull();
    expect(
      [...(group?.querySelectorAll('[role="tab"]') ?? [])].map((tab) => tab.textContent),
    ).toEqual(['Bun', 'npm']);
    const codes = [...(group?.querySelectorAll('lm-code') ?? [])];
    expect(codes.map((code) => code.code)).toEqual([
      'bun add @lumbre-ui/components @lumbre-ui/core lit',
      'npm install @lumbre-ui/components @lumbre-ui/core lit',
    ]);
    expect(codes.every((code) => code.language === 'bash')).toBe(true);
  });

  it('keeps other shell commands as single blocks', () => {
    const container = renderInto('```bash\nbun run test\n```');

    hydrateCodeBlocks(container, { page: 'guides/react' });

    expect(container.querySelector('.code-group')).toBeNull();
    expect(container.querySelector('lm-code')?.language).toBe('bash');
  });

  it('keeps HTML fences without component usage as single blocks', () => {
    const container = renderInto('```html\n<div class="demo">Static</div>\n```');

    hydrateCodeBlocks(container, { page: 'components/button' });

    expect(container.querySelector('.code-group')).toBeNull();
    expect(container.querySelector('lm-code')?.language).toBe('html');
  });
});
