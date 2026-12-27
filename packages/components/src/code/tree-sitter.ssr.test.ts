// @vitest-environment node

import { describe, expect, it, vi } from 'vitest';
import type { Language, Tree } from 'web-tree-sitter';
import {
  createTreeSitterParser,
  type TreeSitterRuntimeModule,
} from './tree-sitter.js';

function createDomlessRuntime() {
  const init = vi.fn(async (_options?: Record<string, unknown>) => {
    void _options;
    return undefined;
  });
  const load = vi.fn(async (_input: string | URL | Uint8Array) => {
    void _input;
    return {} as Language;
  });
  const trees: Tree[] = [];

  class FakeParser {
    static init = init;
    language: Language | null = null;

    setLanguage(language: Language | null): this {
      this.language = language;
      return this;
    }

    parse(source: string): Tree {
      const tree = {
        source,
        delete: vi.fn(),
      } as unknown as Tree;
      trees.push(tree);
      return tree;
    }

    delete(): void {
      // No-op fake.
    }
  }

  const module = {
    Parser: FakeParser,
    Language: { load },
  } as unknown as TreeSitterRuntimeModule;

  return { module, init, load, trees };
}

describe('tree-sitter runtime in Node SSR', () => {
  it('imports and parses without window, document or shadow DOM globals', async () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');

    const runtime = createDomlessRuntime();
    const parser = createTreeSitterParser({
      runtime: { load: async () => runtime.module, wasm: { bytes: new Uint8Array([1]) } },
      grammars: { typescript: { bytes: new Uint8Array([2]) } },
    });

    const tree = await parser.parse('typescript', 'const answer = 42;');

    expect(tree).toBeDefined();
    expect(runtime.init).toHaveBeenCalledTimes(1);
    expect(runtime.init.mock.calls[0]?.[0]).toMatchObject({
      wasmBinary: new Uint8Array([1]),
    });
    expect(runtime.load).toHaveBeenCalledWith(new Uint8Array([2]));
    expect(runtime.trees).toHaveLength(1);
  });

  it('stays inert at module scope and defers the default runtime import', async () => {
    const runtime = createDomlessRuntime();
    const loadRuntime = vi.fn(async () => runtime.module);
    const parser = createTreeSitterParser({
      runtime: { load: loadRuntime },
      grammars: { typescript: { url: 'https://example.test/tree-sitter-typescript.wasm' } },
    });

    expect(parser).toBeDefined();
    expect(loadRuntime).not.toHaveBeenCalled();
    expect(runtime.init).not.toHaveBeenCalled();
    expect(runtime.load).not.toHaveBeenCalled();
  });
});
