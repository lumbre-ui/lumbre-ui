import { describe, expect, it, vi } from 'vitest';
import type { Node, Tree } from 'web-tree-sitter';
import type { TreeSitterParser } from '../../../code/tree-sitter.js';
import type { CodeCompletionProvider } from '../../completion.js';
import { createTreeSitterDocumentSymbols } from './index.js';

interface FakeNodeOptions {
  type?: string;
  text?: string;
  startIndex?: number;
  endIndex?: number;
  isError?: boolean;
  isMissing?: boolean;
  children?: Node[];
  name?: Node | null;
  key?: Node | null;
}

function fakeNode(options: FakeNodeOptions = {}): Node {
  const children = options.children ?? [];
  const node = {
    type: options.type ?? 'program',
    text: options.text ?? '',
    startIndex: options.startIndex ?? 0,
    endIndex: options.endIndex ?? options.startIndex ?? 0,
    startPosition: { row: 0, column: 0 },
    endPosition: { row: 0, column: 0 },
    isNamed: true,
    isError: options.isError ?? false,
    isMissing: options.isMissing ?? false,
    hasError: options.isError ?? false,
    children,
    namedChildren: children,
    childForFieldName: (field: string) => {
      if (field === 'name') return options.name ?? null;
      if (field === 'key') return options.key ?? null;
      return null;
    },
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

function context(
  value: string,
  language: string,
  prefix = '',
  position = value.length,
): {
  value: string;
  position: number;
  prefix: string;
  language: string;
} {
  return { value, position, prefix, language };
}

describe('createTreeSitterDocumentSymbols', () => {
  it('extracts declarations and identifiers with their kinds and deletes the tree', async () => {
    const answerName = fakeNode({
      type: 'identifier',
      text: 'answer',
      startIndex: 6,
      endIndex: 12,
    });
    const answer = fakeNode({
      type: 'variable_declarator',
      startIndex: 6,
      endIndex: 20,
      name: answerName,
      children: [answerName],
    });
    const typeName = fakeNode({
      type: 'type_identifier',
      text: 'User',
      startIndex: 24,
      endIndex: 28,
    });
    const iface = fakeNode({
      type: 'interface_declaration',
      startIndex: 20,
      endIndex: 30,
      name: typeName,
      children: [typeName],
    });
    const greetName = fakeNode({ type: 'identifier', text: 'greet', startIndex: 36, endIndex: 41 });
    const greet = fakeNode({
      type: 'function_declaration',
      startIndex: 30,
      endIndex: 50,
      name: greetName,
      children: [greetName],
    });
    const property = fakeNode({
      type: 'property_identifier',
      text: 'active',
      startIndex: 52,
      endIndex: 58,
    });
    const root = fakeNode({ children: [answer, iface, greet, property] });
    const { tree, destroy } = fakeTree(root);
    const { parser } = fakeParser(() => tree);
    const provider = createTreeSitterDocumentSymbols(parser);
    const value = 'const answer = 1; interface User {} function greet() {} active';

    const items = await provider(context(value, 'typescript', '', 59));

    expect(items).toEqual(
      expect.arrayContaining([
        { label: 'answer', kind: 'variable' },
        { label: 'User', kind: 'type' },
        { label: 'greet', kind: 'function' },
        { label: 'active', kind: 'property' },
      ]),
    );
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it('filters by prefix, skips the exact word and orders by proximity', async () => {
    const first = fakeNode({
      type: 'identifier',
      text: 'alpha',
      startIndex: 0,
      endIndex: 5,
    });
    const second = fakeNode({
      type: 'identifier',
      text: 'alphabet',
      startIndex: 20,
      endIndex: 28,
    });
    const { tree } = fakeTree(fakeNode({ children: [first, second] }));
    const { parser } = fakeParser(() => tree);
    const provider = createTreeSitterDocumentSymbols(parser);

    const items = await provider(context('alpha beta alphabet', 'typescript', 'al', 10));
    expect(items.map((item) => item.label)).toEqual(['alpha', 'alphabet']);

    const exact = await provider(context('alpha beta alphabet', 'typescript', 'alpha', 10));
    expect(exact.map((item) => item.label)).toEqual(['alphabet']);
  });

  it('ranks symbols using UTF-16 offsets rather than UTF-8 byte offsets', async () => {
    const first = fakeNode({ type: 'identifier', text: 'alpha', startIndex: 8, endIndex: 13 });
    const second = fakeNode({ type: 'identifier', text: 'beta', startIndex: 14, endIndex: 18 });
    const { tree } = fakeTree(fakeNode({ children: [first, second] }));
    const { parser } = fakeParser(() => tree);
    const provider = createTreeSitterDocumentSymbols(parser);

    const items = await provider(context('😀😀alpha beta', 'typescript', '', 11));

    expect(items.map((item) => item.label)).toEqual(['beta', 'alpha']);
  });

  it('supports markup tags, attributes and CSS-like selectors', async () => {
    const tag = fakeNode({ type: 'tag_name', text: 'button', startIndex: 1, endIndex: 7 });
    const attribute = fakeNode({
      type: 'attribute_name',
      text: 'variant',
      startIndex: 8,
      endIndex: 15,
    });
    const selector = fakeNode({
      type: 'class_selector',
      text: '.active',
      startIndex: 20,
      endIndex: 27,
    });
    const { tree } = fakeTree(fakeNode({ children: [tag, attribute, selector] }));
    const { parser } = fakeParser(() => tree);
    const provider = createTreeSitterDocumentSymbols(parser);

    const items = await provider(context('button variant .active', 'html', '', 21));

    expect(items).toEqual(
      expect.arrayContaining([
        { label: 'button', kind: 'type' },
        { label: 'variant', kind: 'property' },
        { label: 'active', kind: 'type' },
      ]),
    );
  });

  it('falls back to lexical symbols when parser or grammar is unavailable', async () => {
    const { parser } = fakeParser(async () => {
      throw new Error('missing grammar');
    });
    const provider = createTreeSitterDocumentSymbols(parser);

    const items = await provider(context('const answer = 42;', 'typescript'));

    expect(items.map((item) => item.label)).toContain('answer');
  });

  it('falls back on traversal errors, deletes the tree and honors language/limit', async () => {
    const destroy = vi.fn();
    const brokenTree = {
      get rootNode(): Node {
        throw new Error('broken tree');
      },
      delete: destroy,
    } as unknown as Tree;
    const { parser, parseMock } = fakeParser(() => brokenTree);
    const fallback = vi.fn<CodeCompletionProvider>(() => [
      { label: 'lexical', kind: 'variable' },
    ]);
    const provider = createTreeSitterDocumentSymbols(parser, {
      language: 'javascript',
      fallback,
    });

    const items = await provider(context('const answer = 42;', 'typescript'));

    expect(parseMock).toHaveBeenCalledWith('javascript', 'const answer = 42;');
    expect(items).toEqual([{ label: 'lexical', kind: 'variable' }]);
    expect(fallback).toHaveBeenCalledWith(context('const answer = 42;', 'typescript'));
    expect(destroy).toHaveBeenCalledTimes(1);

    const symbols = Array.from({ length: 4 }, (_, index) =>
      fakeNode({
        type: 'identifier',
        text: `item${index}`,
        startIndex: index * 5,
        endIndex: index * 5 + 5,
      }),
    );
    const { tree } = fakeTree(fakeNode({ children: symbols }));
    const limitedParser = fakeParser(() => tree).parser;
    const limited = createTreeSitterDocumentSymbols(limitedParser, { limit: 2 });

    expect(await limited(context('item0 item1 item2 item3', 'typescript'))).toHaveLength(2);
  });
});
