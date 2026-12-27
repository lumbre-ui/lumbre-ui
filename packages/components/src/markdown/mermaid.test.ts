import { describe, expect, it } from 'vitest';
import { mermaidRenderer } from './mermaid.js';

function render(source: string): string {
  const diagram = mermaidRenderer.render(source, 'mermaid');
  if (!diagram) throw new Error('Expected a Mermaid diagram');
  return diagram.svg;
}

describe('mermaidRenderer', () => {
  it('declares the mermaid language', () => {
    expect(mermaidRenderer.id).toBe('mermaid');
    expect(mermaidRenderer.languages).toEqual(['mermaid']);
  });

  it('renders a deterministic flowchart with nodes, shapes and edge labels', () => {
    const source = [
      'flowchart TD',
      '  A([Start]) --> B{Decision}',
      '  B -->|Yes| C(((Done)))',
      '  B -.-> D[[Subroutine]]',
      '  D ==> E{{Hexagon}}',
      '  E --> F[(Database)]',
      '  A --> G>Asymmetric]',
      '  style A fill:#f9f',
      '  classDef hot fill:#f00',
    ].join('\n');
    const svg = render(source);

    expect(svg).toBe(render(source));
    expect(svg).toContain('<svg');
    expect(svg).toContain('viewBox="0 0 ');
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-label="Mermaid flowchart"');
    expect(svg).toContain('<title>Mermaid flowchart</title>');
    expect(svg).toContain('<desc>');
    expect(svg).toContain('Start');
    expect(svg).toContain('Decision');
    expect(svg).toContain('Yes');
    expect(svg).toContain('mermaid-node--diamond');
    expect(svg).toContain('mermaid-node--double-circle');
    expect(svg).toContain('mermaid-node--subroutine');
    expect(svg).toContain('mermaid-edge--dotted');
    expect(svg).toContain('mermaid-edge--thick');
    expect(svg).toContain('mermaid-edge-label');
    expect(svg).toContain('mermaid-arrowhead');
  });

  it('supports every direction, chains and node groups', () => {
    for (const direction of ['TD', 'TB', 'BT', 'RL', 'LR']) {
      const svg = render(`flowchart ${direction}\n  A & B --> C & D\n  C --> E`);
      expect(svg).toContain('<svg');
      expect(svg).toContain('A');
      expect(svg).toContain('E');
    }
    expect(render('graph LR\n  A --> B').length).toBeGreaterThan(0);
  });

  it('supports frontmatter, accessibility metadata and comments', () => {
    const svg = render(
      [
        '---',
        'title: Release flow',
        '---',
        'flowchart LR',
        '  accDescr: Steps from draft to publish',
        '  %% a comment',
        '  A[Draft] --> B[Publish]',
      ].join('\n'),
    );

    expect(svg).toContain('<title>Release flow</title>');
    expect(svg).toContain('<desc>Steps from draft to publish</desc>');
    expect(svg).not.toContain('a comment');
  });

  it('escapes labels and ignores unsafe click directives', () => {
    const svg = render(
      [
        'flowchart TD',
        '  A["<script>alert(1)</script>"] --> B["x & y"]',
        '  click A "javascript:alert(1)"',
      ].join('\n'),
    );

    expect(svg).not.toContain('<script');
    expect(svg).not.toContain('onclick=');
    expect(svg).not.toContain('href=');
    expect(svg).not.toContain('javascript:');
    expect(svg).not.toContain('style=');
    expect(svg).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(svg).toContain('x &amp; y');
  });

  it('returns null for unsupported or malformed diagrams so Markdown falls back', () => {
    expect(mermaidRenderer.render('', 'mermaid')).toBeNull();
    expect(mermaidRenderer.render('flowchart TD', 'mermaid')).toBeNull();
    expect(mermaidRenderer.render('flowchart TD\n  A -->', 'mermaid')).toBeNull();
    expect(mermaidRenderer.render('sequenceDiagram\n  A->>B: Hello', 'mermaid')).toBeNull();
    expect(mermaidRenderer.render('pie title Pets\n  "Dogs": 3', 'mermaid')).toBeNull();
  });

  it('keeps self-loops and semicolon-separated statements deterministic', () => {
    const selfLoop = render('flowchart TD\n  A --> A');
    expect(selfLoop).toContain('A');
    expect(selfLoop).toContain('mermaid-arrowhead');

    const inline = render('flowchart LR; A-->B; B-->C');
    expect(inline).toContain('A');
    expect(inline).toContain('B');
    expect(inline).toContain('C');
  });
});
