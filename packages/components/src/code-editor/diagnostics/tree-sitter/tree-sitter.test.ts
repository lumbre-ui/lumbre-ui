import { describe, expect, it, vi } from 'vitest';
import type { Node, Tree } from 'web-tree-sitter';
import type { TreeSitterParser } from '../../../code/tree-sitter.js';
import type { CodeDiagnosticProvider } from '../../../code/diagnostic.js';
import { createTreeSitterDiagnostics } from './index.js';

interface FakeNodeOptions {
  type?: string;
  text?: string;
  startIndex?: number;
  endIndex?: number;
  isError?: boolean;
  isMissing?: boolean;
  hasError?: boolean;
  children?: Node[];
}

function fakeNode(options: FakeNodeOptions = {}): Node {
  const children = options.children ?? [];
  const node = {
    type: options.type ?? 'program',
    text: options.text ?? '',
    startIndex: options.startIndex ?? 0,
    endIndex: options.endIndex ?? 0,
    startPosition: { row: 0, column: 0 },
    endPosition: { row: 0, column: 0 },
    isNamed: true,
    isError: options.isError ?? false,
    isMissing: options.isMissing ?? false,
    hasError: options.hasError ?? false,
    children,
    namedChildren: children,
    childForFieldName: () => null,
  };
  return node as unknown as Node;
}

function fakeTree(rootNode: Node): { tree: Tree; destroy: ReturnType<typeof vi.fn> } {
  const destroy = vi.fn();
  return {
    tree: { rootNode, delete: destroy } as unknown as Tree,
    destroy,
  };
}

function fakeParser(
  parse: (language: string, source: string) => Tree | Promise<Tree>,
): { parser: TreeSitterParser; parseMock: ReturnType<typeof vi.fn> } {
  const parseMock = vi.fn(parse);
  const parser = {
    init: vi.fn(async () => undefined),
    loadLanguage: vi.fn(async () => ({})),
    parse: parseMock,
    dispose: vi.fn(),
  } as unknown as TreeSitterParser;
  return { parser, parseMock };
}

describe('createTreeSitterDiagnostics', () => {
  it('maps parser error and missing nodes to diagnostics and deletes the tree', async () => {
    const child = fakeNode({ type: 'identifier', startIndex: 4, endIndex: 5 });
    const error = fakeNode({
      type: 'ERROR',
      text: '=',
      startIndex: 4,
      endIndex: 7,
      isError: true,
      hasError: true,
      children: [child],
    });
    const missing = fakeNode({
      type: 'identifier',
      startIndex: 7,
      endIndex: 7,
      isMissing: true,
    });
    const root = fakeNode({ hasError: true, children: [missing, error] });
    const { tree, destroy } = fakeTree(root);
    const { parser } = fakeParser(async () => tree);
    const provider = createTreeSitterDiagnostics(parser);

    const diagnostics = await provider({ value: 'const x =', language: 'typescript' });

    expect(diagnostics).toEqual([
      { message: 'Syntax error', severity: 'error', start: 4, end: 7 },
      { message: 'Missing syntax', severity: 'error', start: 7, end: 8 },
    ]);
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it('maps UTF-8 byte offsets to UTF-16 string offsets', async () => {
    const missing = fakeNode({
      type: 'ERROR',
      text: ';',
      startIndex: 14,
      endIndex: 15,
      isError: true,
      hasError: true,
    });
    const { tree } = fakeTree(fakeNode({ hasError: true, children: [missing] }));
    const { parser } = fakeParser(() => tree);
    const provider = createTreeSitterDiagnostics(parser);

    const diagnostics = await provider({ value: 'const café = ;', language: 'typescript' });

    expect(diagnostics).toEqual([
      { message: 'Syntax error', severity: 'error', start: 13, end: 14 },
    ]);
  });

  it('returns no diagnostics for a valid tree without calling the fallback', async () => {
    const { tree } = fakeTree(fakeNode({ hasError: false }));
    const { parser } = fakeParser(() => tree);
    const fallback = vi.fn<CodeDiagnosticProvider>(() => [
      { message: 'lexical', start: 0, end: 1 },
    ]);
    const provider = createTreeSitterDiagnostics(parser, { fallback });

    expect(await provider({ value: 'const x = 1;', language: 'typescript' })).toEqual([]);
    expect(fallback).not.toHaveBeenCalled();
  });

  it('falls back to the lexical provider when parser or grammar is unavailable', async () => {
    const { parser } = fakeParser(async () => {
      throw new Error('missing grammar');
    });
    const provider = createTreeSitterDiagnostics(parser);

    const diagnostics = await provider({ value: 'const value = (1;', language: 'typescript' });

    expect(
      diagnostics.some((diagnostic) => diagnostic.message.includes('Unclosed delimiter')),
    ).toBe(true);
  });

  it('falls back when reading the tree fails and still deletes the tree', async () => {
    const destroy = vi.fn();
    const tree = {
      get rootNode(): Node {
        throw new Error('broken tree');
      },
      delete: destroy,
    } as unknown as Tree;
    const { parser } = fakeParser(() => tree);
    const fallback = vi.fn<CodeDiagnosticProvider>(() => [
      { message: 'lexical', start: 1, end: 2 },
    ]);
    const provider = createTreeSitterDiagnostics(parser, { fallback });

    expect(await provider({ value: 'broken', language: 'typescript' })).toEqual([
      { message: 'lexical', start: 1, end: 2 },
    ]);
    expect(fallback).toHaveBeenCalledWith({ value: 'broken', language: 'typescript' });
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it('honors the pinned language, context fallback and limit', async () => {
    const errors = Array.from({ length: 4 }, (_, index) =>
      fakeNode({
        type: 'ERROR',
        startIndex: index * 2,
        endIndex: index * 2 + 1,
        isError: true,
        hasError: true,
      }),
    );
    const { tree } = fakeTree(fakeNode({ hasError: true, children: errors }));
    const { parser, parseMock } = fakeParser(() => tree);
    const fallback = vi.fn<CodeDiagnosticProvider>(() => [
      { message: 'lexical', start: 0, end: 1 },
    ]);
    const provider = createTreeSitterDiagnostics(parser, {
      language: 'javascript',
      limit: 2,
      fallback,
    });

    const diagnostics = await provider({ value: 'const value =', language: 'typescript' });

    expect(parseMock).toHaveBeenCalledWith('javascript', 'const value =');
    expect(diagnostics).toHaveLength(2);
    expect(fallback).not.toHaveBeenCalled();
  });

  it('skips empty documents and clamps out-of-range nodes', async () => {
    const error = fakeNode({
      type: 'ERROR',
      startIndex: 99,
      endIndex: 120,
      isError: true,
      hasError: true,
    });
    const makeProvider = () => {
      const { tree, destroy } = fakeTree(fakeNode({ hasError: true, children: [error] }));
      const { parser } = fakeParser(() => tree);
      return { provider: createTreeSitterDiagnostics(parser), destroy };
    };

    const empty = makeProvider();
    expect(await empty.provider({ value: '', language: 'typescript' })).toEqual([]);
    expect(empty.destroy).toHaveBeenCalledTimes(1);

    const clamped = makeProvider();
    expect(await clamped.provider({ value: 'abc', language: 'typescript' })).toEqual([
      { message: 'Syntax error', severity: 'error', start: 2, end: 3 },
    ]);
  });
});
