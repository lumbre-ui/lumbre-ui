import type { Node, Tree } from 'web-tree-sitter';
import type { TreeSitterParser } from '../../../code/tree-sitter.js';
import type {
  CodeCompletionContext,
  CodeCompletionItem,
  CodeCompletionKind,
  CodeCompletionProvider,
} from '../../completion.js';
import { createDocumentSymbols, type DocumentSymbolOptions } from '../../document-symbols.js';
import { createByteOffsetMapper } from '../../tree-sitter-offsets.js';

/** Options for {@link createTreeSitterDocumentSymbols}. */
export interface TreeSitterSymbolsOptions extends DocumentSymbolOptions {
  /**
   * Provider used when the parser or grammar is unavailable; defaults to
   * lexical document symbols.
   */
  fallback?: CodeCompletionProvider;
}

interface ParsedSymbol {
  label: string;
  kind: CodeCompletionKind;
  index: number;
}

const DEFAULT_LIMIT = 50;
const IDENTIFIER_TYPES = new Set([
  'identifier',
  'shorthand_property_identifier',
  'shorthand_property_identifier_pattern',
  'namespace_identifier',
]);
const PROPERTY_TYPES = new Set([
  'property_identifier',
  'field_identifier',
  'attribute_name',
  'property_name',
]);
const TYPE_TYPES = new Set(['type_identifier', 'tag_name']);
const SELECTOR_TYPES = new Set(['class_selector', 'id_selector']);

function normalizeLimit(value: number | undefined): number {
  if (!Number.isFinite(value)) return DEFAULT_LIMIT;
  return Math.max(1, Math.floor(value as number));
}

function normalizeLabel(text: string | undefined): string | undefined {
  const label = text?.trim();
  if (!label || /\s/.test(label)) return undefined;
  return label;
}

function declarationKind(nodeType: string): CodeCompletionKind {
  const type = nodeType.toLowerCase();
  if (/(function|method|constructor)/.test(type)) return 'function';
  if (
    /(class|interface|enum|struct|type_|trait|protocol|namespace|module|record|union)/.test(type)
  ) {
    return 'type';
  }
  if (/(property|field|pair|key|member|attribute)/.test(type)) return 'property';
  if (/(constant|const_)/.test(type)) return 'constant';
  return 'variable';
}

function leafKind(nodeType: string): CodeCompletionKind | undefined {
  const type = nodeType.toLowerCase();
  if (PROPERTY_TYPES.has(type)) return 'property';
  if (TYPE_TYPES.has(type)) return 'type';
  if (SELECTOR_TYPES.has(type)) return 'type';
  if (IDENTIFIER_TYPES.has(type)) return 'variable';
  return undefined;
}

function leafLabel(node: Node, kind: CodeCompletionKind): string | undefined {
  const type = node.type.toLowerCase();
  const text = normalizeLabel(node.text);
  if (!text) return undefined;
  if (kind === 'type' && SELECTOR_TYPES.has(type)) return text.replace(/^[.#]+/, '') || undefined;
  return text;
}

function declarationName(node: Node): Node | null {
  const name = node.childForFieldName('name');
  if (name) return name;
  return node.childForFieldName('key');
}

function collectSymbols(root: Node, toOffset: (byteOffset: number) => number): ParsedSymbol[] {
  const symbols: ParsedSymbol[] = [];
  const stack: Node[] = [root];

  while (stack.length > 0) {
    const node = stack.pop();
    if (!node || node.isMissing || node.isError) continue;

    const declared = declarationName(node);
    if (declared && !declared.isMissing && !declared.isError) {
      const label = normalizeLabel(declared.text);
      if (label) {
        symbols.push({
          label,
          kind: declarationKind(node.type),
          index: toOffset(declared.startIndex),
        });
      }
    }

    const kind = leafKind(node.type);
    if (kind) {
      const label = leafLabel(node, kind);
      if (label) symbols.push({ label, kind, index: toOffset(node.startIndex) });
    }

    const children = node.namedChildren;
    if (!children) continue;
    for (let index = children.length - 1; index >= 0; index -= 1) {
      const child = children[index];
      if (child) stack.push(child);
    }
  }

  return symbols;
}

function rankSymbols(
  symbols: readonly ParsedSymbol[],
  context: CodeCompletionContext,
  limit: number,
): CodeCompletionItem[] {
  const prefix = context.prefix.toLowerCase();
  const candidates = new Map<
    string,
    { label: string; kind: CodeCompletionKind; count: number; distance: number }
  >();

  for (const symbol of symbols) {
    if (!symbol.label || symbol.label === context.prefix) continue;
    if (prefix && !symbol.label.toLowerCase().startsWith(prefix)) continue;

    const distance = Math.abs(symbol.index - context.position);
    const existing = candidates.get(symbol.label);
    if (existing) {
      existing.count += 1;
      existing.distance = Math.min(existing.distance, distance);
    } else {
      candidates.set(symbol.label, {
        label: symbol.label,
        kind: symbol.kind,
        count: 1,
        distance,
      });
    }
  }

  return [...candidates.values()]
    .sort((a, b) => a.distance - b.distance || b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, limit)
    .map((candidate) => ({ label: candidate.label, kind: candidate.kind }));
}

/**
 * Creates an opt-in document-symbol completion provider backed by
 * web-tree-sitter and the existing completion contract.
 *
 * The provider walks named AST nodes, avoids comments and strings by
 * construction, filters by the current prefix and ranks symbols closest to the
 * caret first. It falls back to the lexical document-symbol provider when the
 * parser, grammar or tree traversal is unavailable. Existing keyword or
 * completion providers can still wrap or merge its output.
 *
 * @example
 * ```ts
 * import { createTreeSitterParser } from '@lumbre-ui/components/code/tree-sitter';
 * import {
 *   createTreeSitterDocumentSymbols,
 * } from '@lumbre-ui/components/code-editor/symbols/tree-sitter';
 *
 * const parser = createTreeSitterParser({ grammars });
 * editor.completions = createTreeSitterDocumentSymbols(parser);
 * ```
 */
export function createTreeSitterDocumentSymbols(
  parser: TreeSitterParser,
  options: TreeSitterSymbolsOptions = {},
): CodeCompletionProvider {
  const fallback = options.fallback ?? createDocumentSymbols(options);
  const limit = normalizeLimit(options.limit);

  return async (context) => {
    const language = options.language ?? context.language;
    let tree: Tree;

    try {
      tree = await parser.parse(language, context.value);
    } catch {
      return fallback(context);
    }

    try {
      const toOffset = createByteOffsetMapper(context.value);
      return rankSymbols(collectSymbols(tree.rootNode, toOffset), context, limit);
    } catch {
      return fallback(context);
    } finally {
      tree.delete();
    }
  };
}
