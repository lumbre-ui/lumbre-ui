import { describe, expect, it } from 'vitest';
import type { CodeLine } from '../tokens.js';
import { mermaidHighlighter } from './mermaid.js';

function text(lines: readonly CodeLine[]): string {
  return lines.map((line) => line.map((token) => token.value).join('')).join('\n');
}

function tokens(lines: readonly CodeLine[]): Array<{ type: string; value: string }> {
  return lines.flat();
}

function has(lines: readonly CodeLine[], type: string, value: string): boolean {
  return tokens(lines).some((token) => token.type === type && token.value === value);
}

describe('mermaidHighlighter', () => {
  it('declares the mermaid language id', () => {
    expect(mermaidHighlighter.id).toBe('mermaid');
    expect(mermaidHighlighter.languages).toEqual(['mermaid']);
  });

  it('keeps empty and CRLF input intact', () => {
    expect(mermaidHighlighter.tokenize('', 'mermaid')).toEqual([[]]);

    const code = 'flowchart TD\r\n  A --> B';
    const lines = mermaidHighlighter.tokenize(code, 'mermaid');

    expect(text(lines)).toBe(code);
    expect(lines).toHaveLength(2);
  });

  it('highlights flowcharts, links, labels and comments', () => {
    const code = [
      'flowchart TD',
      '  A[Start] --> B{Decision}',
      '  B -->|Yes| C[Done]',
      '  B -.-> D((Circle))',
      '  %% keep this note',
      '  subgraph Group',
      '    D --x E',
      '  end',
      '  style A fill:#f9f',
    ].join('\n');
    const lines = mermaidHighlighter.tokenize(code, 'mermaid');

    expect(text(lines)).toBe(code);
    expect(lines).toHaveLength(code.split('\n').length);
    expect(has(lines, 'keyword', 'flowchart')).toBe(true);
    expect(has(lines, 'keyword', 'subgraph')).toBe(true);
    expect(has(lines, 'keyword', 'end')).toBe(true);
    expect(has(lines, 'variable', 'A')).toBe(true);
    expect(has(lines, 'operator', '-->')).toBe(true);
    expect(has(lines, 'operator', '-.->')).toBe(true);
    expect(has(lines, 'operator', '--x')).toBe(true);
    expect(has(lines, 'punctuation', '[')).toBe(true);
    expect(has(lines, 'punctuation', '{')).toBe(true);
    expect(has(lines, 'string', 'Yes')).toBe(true);
    expect(has(lines, 'comment', '%% keep this note')).toBe(true);
    expect(has(lines, 'number', '#f9f')).toBe(true);
  });

  it('highlights sequence, class, state and ER diagrams', () => {
    const sequence = mermaidHighlighter.tokenize(
      'sequenceDiagram\n  participant A as Alice\n  actor B as Bob\n  Note over A,B: Hello\n  A->>B: Request\n  B-->>A: Response\n  alt OK\n    A-)B: async\n  end',
      'mermaid',
    );
    expect(has(sequence, 'keyword', 'sequenceDiagram')).toBe(true);
    expect(has(sequence, 'keyword', 'participant')).toBe(true);
    expect(has(sequence, 'keyword', 'actor')).toBe(true);
    expect(has(sequence, 'keyword', 'Note')).toBe(true);
    expect(has(sequence, 'keyword', 'alt')).toBe(true);
    expect(has(sequence, 'operator', '->>')).toBe(true);
    expect(has(sequence, 'operator', '-->>')).toBe(true);
    expect(has(sequence, 'operator', '-)')).toBe(true);
    expect(has(sequence, 'string', 'Request')).toBe(false);

    const classDiagram = mermaidHighlighter.tokenize(
      'classDiagram\n  class Animal {\n    +String name\n  }\n  Animal <|-- Duck\n  classDef red fill:#f00',
      'mermaid',
    );
    expect(has(classDiagram, 'keyword', 'classDiagram')).toBe(true);
    expect(has(classDiagram, 'keyword', 'class')).toBe(true);
    expect(has(classDiagram, 'keyword', 'classDef')).toBe(true);
    expect(has(classDiagram, 'operator', '<|--')).toBe(true);

    const stateDiagram = mermaidHighlighter.tokenize(
      'stateDiagram-v2\n  [*] --> Still\n  state Moving {\n    Still --> [*]\n  }',
      'mermaid',
    );
    expect(has(stateDiagram, 'keyword', 'stateDiagram-v2')).toBe(true);
    expect(has(stateDiagram, 'keyword', 'state')).toBe(true);
    expect(has(stateDiagram, 'operator', '-->')).toBe(true);

    const erDiagram = mermaidHighlighter.tokenize(
      'erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  CUSTOMER {\n    string name\n  }',
      'mermaid',
    );
    expect(has(erDiagram, 'keyword', 'erDiagram')).toBe(true);
    expect(has(erDiagram, 'operator', '||--o{')).toBe(true);

    const gantt = mermaidHighlighter.tokenize(
      'gantt\n  dateFormat YYYY-MM-DD\n  section Build\n  task Compile :a1, 2026-01-01, 2d',
      'mermaid',
    );
    expect(has(gantt, 'keyword', 'gantt')).toBe(true);
    expect(has(gantt, 'keyword', 'dateFormat')).toBe(true);
    expect(has(gantt, 'keyword', 'section')).toBe(true);
    expect(has(gantt, 'number', '2026-01-01')).toBe(true);
  });

  it('highlights directives as metadata and frontmatter', () => {
    const code = [
      '---',
      'title: Demo',
      '---',
      '%%{init: {"theme": "dark"}}%%',
      'flowchart LR',
      '  A["100%%"] --> B',
    ].join('\n');
    const lines = mermaidHighlighter.tokenize(code, 'mermaid');

    expect(text(lines)).toBe(code);
    expect(has(lines, 'meta', '---')).toBe(true);
    expect(has(lines, 'meta', 'title: Demo')).toBe(true);
    expect(has(lines, 'meta', '%%{init: {"theme": "dark"}}%%')).toBe(true);
    expect(has(lines, 'string', '"100%%"')).toBe(true);
    expect(has(lines, 'keyword', 'LR')).toBe(true);
  });

  it('keeps quoted strings and escaped quotes on one line', () => {
    const code = 'flowchart TD\n  A["Say \\"hi\\""] --> B[`markdown`]';
    const lines = mermaidHighlighter.tokenize(code, 'mermaid');

    expect(text(lines)).toBe(code);
    expect(has(lines, 'string', '"Say \\"hi\\""')).toBe(true);
    expect(has(lines, 'string', '`markdown`')).toBe(true);
  });
});
