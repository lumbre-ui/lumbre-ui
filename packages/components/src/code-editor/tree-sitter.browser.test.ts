import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectAxeClean } from '@test-utils/axe';
import { resetViewport } from '@test-utils/viewport';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import type { Node, Tree } from 'web-tree-sitter';
import type { TreeSitterParser } from '../code/tree-sitter.js';
import './code-editor.js';
import type { LmCodeEditor } from './code-editor.js';
import { createTreeSitterDiagnostics } from './diagnostics/tree-sitter/index.js';
import { createTreeSitterDocumentSymbols } from './symbols/tree-sitter/index.js';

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
    endIndex: options.endIndex ?? options.startIndex ?? 0,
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

function fakeTree(rootNode: Node): Tree {
  return { rootNode, delete: vi.fn() } as unknown as Tree;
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

function createEditor(options: Partial<LmCodeEditor> = {}): LmCodeEditor {
  const main = document.createElement('main');
  main.style.inlineSize = '420px';
  const editor = document.createElement('lm-code-editor') as LmCodeEditor;
  editor.style.blockSize = '260px';
  Object.assign(editor, options);
  main.append(editor);
  document.body.append(main);
  return editor;
}

function textareaOf(editor: LmCodeEditor): HTMLTextAreaElement {
  const textarea = editor.shadowRoot?.querySelector<HTMLTextAreaElement>('textarea');
  if (!textarea) throw new Error('Missing textarea');
  return textarea;
}

function optionsOf(editor: LmCodeEditor): HTMLElement[] {
  return [...(editor.shadowRoot?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
}

async function wait(ms = 110): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function typeInto(editor: LmCodeEditor, value: string): Promise<void> {
  const textarea = textareaOf(editor);
  textarea.value = value;
  textarea.selectionStart = value.length;
  textarea.selectionEnd = value.length;
  textarea.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  await editor.updateComplete;
  await wait();
  await editor.updateComplete;
}

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-lm-theme');
  resetViewport();
  vi.restoreAllMocks();
});

describe('lm-code-editor tree-sitter providers in the browser', () => {
  it('renders parser diagnostics and symbols with axe in light and dark themes', async () => {
    const error = fakeNode({
      type: 'ERROR',
      text: ';',
      startIndex: 15,
      endIndex: 16,
      isError: true,
      hasError: true,
    });
    const answer = fakeNode({
      type: 'identifier',
      text: 'answer',
      startIndex: 6,
      endIndex: 12,
    });
    const tree = fakeTree(fakeNode({ hasError: true, children: [error, answer] }));
    const { parser } = fakeParser(async () => tree);
    const editor = createEditor({
      value: 'const answer = ;',
      language: 'javascript',
      lineNumbers: true,
      label: 'Parser editor',
      diagnostics: createTreeSitterDiagnostics(parser),
      completions: createTreeSitterDocumentSymbols(parser),
    });
    await editor.updateComplete;
    await vi.waitFor(() =>
      expect(editor.shadowRoot?.querySelector('.diagnostic-error')).not.toBeNull(),
    );

    const textarea = textareaOf(editor);
    textarea.focus();
    textarea.selectionStart = textarea.value.length;
    textarea.selectionEnd = textarea.value.length;
    textarea.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: ' ',
        ctrlKey: true,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    await vi.waitFor(() => expect(optionsOf(editor)).toHaveLength(1));
    expect(optionsOf(editor)[0]?.textContent).toContain('answer');

    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await editor.updateComplete;
      await expectAxeClean();
    }
  });

  it('discards stale parser diagnostics after the value changes', async () => {
    const pending: Array<(tree: Tree) => void> = [];
    const { parser } = fakeParser(
      () =>
        new Promise<Tree>((resolve) => {
          pending.push(resolve);
        }),
    );
    const editor = createEditor({
      value: 'first',
      language: 'javascript',
      diagnostics: createTreeSitterDiagnostics(parser),
    });
    await editor.updateComplete;
    editor.refreshDiagnostics();
    await vi.waitFor(() => expect(pending).toHaveLength(1));

    editor.value = 'second';
    await editor.updateComplete;
    editor.refreshDiagnostics();
    await vi.waitFor(() => expect(pending).toHaveLength(2));

    pending[1]!(fakeTree(fakeNode({ hasError: false })));
    pending[0]!(
      fakeTree(
        fakeNode({
          hasError: true,
          children: [
            fakeNode({
              type: 'ERROR',
              startIndex: 0,
              endIndex: 1,
              isError: true,
              hasError: true,
            }),
          ],
        }),
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    await editor.updateComplete;

    expect(editor.shadowRoot?.querySelector('[part~="diagnostic-count"]')).toBeNull();
  });

  it('discards stale parser completion responses', async () => {
    const pending: Array<{ resolve: (tree: Tree) => void }> = [];
    const { parser } = fakeParser(
      () =>
        new Promise<Tree>((resolve) => {
          pending.push({ resolve });
        }),
    );
    const editor = createEditor({
      language: 'javascript',
      completions: createTreeSitterDocumentSymbols(parser),
    });
    await editor.updateComplete;

    await typeInto(editor, 'a');
    await typeInto(editor, 'ab');
    expect(pending).toHaveLength(2);

    pending[1]!.resolve(
      fakeTree(
        fakeNode({
          children: [
            fakeNode({
              type: 'identifier',
              text: 'abstract',
              startIndex: 0,
              endIndex: 8,
            }),
          ],
        }),
      ),
    );
    await vi.waitFor(() => expect(optionsOf(editor)).toHaveLength(1));
    pending[0]!.resolve(
      fakeTree(
        fakeNode({
          children: [
            fakeNode({
              type: 'identifier',
              text: 'alpha',
              startIndex: 0,
              endIndex: 5,
            }),
          ],
        }),
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    await editor.updateComplete;

    expect(optionsOf(editor).map((option) => option.textContent?.trim())).toEqual(['abstract']);
  });
});
