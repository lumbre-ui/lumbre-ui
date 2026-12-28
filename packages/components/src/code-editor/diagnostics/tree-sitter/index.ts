import { msg } from '@lumbre-ui/core/i18n';
import type { Node, Tree } from 'web-tree-sitter';
import type { TreeSitterParser } from '../../../code/tree-sitter.js';
import type { CodeDiagnostic, CodeDiagnosticProvider } from '../../../code/diagnostic.js';
import { createByteOffsetMapper } from '../../tree-sitter-offsets.js';
import { createSyntaxDiagnostics } from '../syntax.js';

/** Options for {@link createTreeSitterDiagnostics}. */
export interface TreeSitterDiagnosticsOptions {
  /** Pins the parser language; defaults to the language from the editor context. */
  language?: string;
  /** Maximum diagnostics returned by the parser; defaults to 200. */
  limit?: number;
  /**
   * Provider used when the parser or grammar is unavailable; defaults to
   * lexical syntax diagnostics.
   */
  fallback?: CodeDiagnosticProvider;
}

interface DiagnosticRange {
  start: number;
  end: number;
}

const DEFAULT_LIMIT = 200;

function normalizeLimit(value: number | undefined): number {
  if (!Number.isFinite(value)) return DEFAULT_LIMIT;
  return Math.max(1, Math.floor(value as number));
}

function nodeRange(
  node: Node,
  length: number,
  toOffset: (byteOffset: number) => number,
): DiagnosticRange | undefined {
  if (length <= 0) return undefined;
  if (!Number.isFinite(node.startIndex) || !Number.isFinite(node.endIndex)) return undefined;

  const start = Math.max(0, Math.min(toOffset(node.startIndex), length));
  const end = Math.max(start, Math.min(toOffset(node.endIndex), length));
  if (end > start) return { start, end };

  const fallbackStart = start >= length ? length - 1 : start;
  return { start: fallbackStart, end: fallbackStart + 1 };
}

function collectDiagnostics(root: Node, source: string, limit: number): CodeDiagnostic[] {
  if (!root.hasError) return [];

  const length = source.length;
  const toOffset = createByteOffsetMapper(source);
  const diagnostics: CodeDiagnostic[] = [];
  const seen = new Set<string>();
  const stack: Node[] = [root];

  while (stack.length > 0 && diagnostics.length < limit) {
    const node = stack.pop();
    if (!node) continue;

    if (node.isMissing || node.isError) {
      const range = nodeRange(node, length, toOffset);
      if (range) {
        const message = node.isMissing
          ? msg('Missing syntax', { id: 'codeEditor.treeSitter.missingSyntax' })
          : msg('Syntax error', { id: 'codeEditor.treeSitter.syntaxError' });
        const key = `${message}\u0000${range.start}\u0000${range.end}`;
        if (!seen.has(key)) {
          seen.add(key);
          diagnostics.push({ message, severity: 'error', ...range });
        }
      }
      continue;
    }

    const children = node.children;
    if (!children) continue;
    for (let index = children.length - 1; index >= 0; index -= 1) {
      const child = children[index];
      if (child) stack.push(child);
    }
  }

  diagnostics.sort((a, b) => a.start - b.start || a.end - b.end);
  return diagnostics.slice(0, limit);
}

/**
 * Creates an opt-in diagnostic provider backed by a web-tree-sitter parser.
 *
 * The provider adapts syntax `ERROR` and `MISSING` nodes to the existing
 * `CodeDiagnosticProvider` contract without changing the editor. It uses the
 * parser language pinned in `options.language`, or the editor's language
 * otherwise, deletes the returned tree after reading it, and falls back to the
 * lexical provider when the parser, grammar or tree traversal is unavailable.
 *
 * @example
 * ```ts
 * import { createTreeSitterParser } from '@lumbre-ui/components/code/tree-sitter';
 * import {
 *   createTreeSitterDiagnostics,
 * } from '@lumbre-ui/components/code-editor/diagnostics/tree-sitter';
 *
 * const parser = createTreeSitterParser({ grammars });
 * editor.diagnostics = createTreeSitterDiagnostics(parser);
 * ```
 */
export function createTreeSitterDiagnostics(
  parser: TreeSitterParser,
  options: TreeSitterDiagnosticsOptions = {},
): CodeDiagnosticProvider {
  const fallback = options.fallback ?? createSyntaxDiagnostics(options.language);
  const limit = normalizeLimit(options.limit);

  return async ({ value, language }) => {
    const parseLanguage = options.language ?? language;
    let tree: Tree;

    try {
      tree = await parser.parse(parseLanguage, value);
    } catch {
      return fallback({ value, language });
    }

    try {
      return collectDiagnostics(tree.rootNode, value, limit);
    } catch {
      return fallback({ value, language });
    } finally {
      tree.delete();
    }
  };
}
