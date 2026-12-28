// @vitest-environment node

import { describe, expect, it, vi } from 'vitest';
import type { Node, Tree } from 'web-tree-sitter';
import type { TreeSitterParser } from '../code/tree-sitter.js';
import { createTreeSitterDiagnostics } from './diagnostics/tree-sitter/index.js';
import { createTreeSitterDocumentSymbols } from './symbols/tree-sitter/index.js';

function node(type: string, text: string, startIndex: number, endIndex: number): Node {
  return {
    type,
    text,
    startIndex,
    endIndex,
    startPosition: { row: 0, column: 0 },
    endPosition: { row: 0, column: 0 },
    isNamed: true,
    isError: false,
    isMissing: false,
    hasError: false,
    children: [],
    namedChildren: [],
    childForFieldName: () => null,
  } as unknown as Node;
}

function parserReturning(rootNode: Node): TreeSitterParser {
  const tree = { rootNode, delete: vi.fn() } as unknown as Tree;
  return {
    init: vi.fn(async () => undefined),
    loadLanguage: vi.fn(async () => ({})),
    parse: vi.fn(async () => tree),
    dispose: vi.fn(),
  } as unknown as TreeSitterParser;
}

describe('tree-sitter editor providers in Node SSR', () => {
  it('imports and runs without window or document globals', async () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');

    const error = {
      ...node('ERROR', ';', 4, 5),
      isError: true,
      hasError: true,
    } as Node;
    const identifier = node('identifier', 'answer', 0, 6);
    const root = {
      ...node('program', 'answer;', 0, 7),
      hasError: true,
      children: [identifier, error],
      namedChildren: [identifier, error],
    } as Node;
    const parser = parserReturning(root);

    const diagnostics = await createTreeSitterDiagnostics(parser)({
      value: 'answer;',
      language: 'javascript',
    });
    const symbols = await createTreeSitterDocumentSymbols(parser)({
      value: 'answer;',
      position: 7,
      prefix: '',
      language: 'javascript',
    });

    expect(diagnostics).toEqual([
      { message: 'Syntax error', severity: 'error', start: 4, end: 5 },
    ]);
    expect(symbols).toEqual(expect.arrayContaining([{ label: 'answer', kind: 'variable' }]));
  });
});
