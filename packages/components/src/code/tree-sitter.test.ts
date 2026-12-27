import { describe, expect, it, vi } from 'vitest';
import type { Language, Tree } from 'web-tree-sitter';
import { getCodeEditorAdapters } from '../code-editor/adapters.js';
import { getCodeHighlighters } from './tokens.js';
import {
  createTreeSitterParser,
  type TreeSitterAsset,
  type TreeSitterRuntimeModule,
} from './tree-sitter.js';

interface FakeRuntimeOptions {
  init?: (options?: Record<string, unknown>) => Promise<void>;
  load?: (input: string | URL | Uint8Array) => Promise<Language>;
  parse?: (source: string) => Tree | null;
}

function createFakeRuntime(overrides: FakeRuntimeOptions = {}) {
  const init = vi.fn(async (options?: Record<string, unknown>) => {
    if (overrides.init) await overrides.init(options);
  });
  const load = vi.fn(async (input: string | URL | Uint8Array) => {
    if (overrides.load) return overrides.load(input);
    return {} as Language;
  });
  const parse = vi.fn((source: string) => {
    if (overrides.parse) return overrides.parse(source);
    return {
      source,
      delete: vi.fn(),
    } as unknown as Tree;
  });
  const parsers: Array<{
    language: Language | null;
    delete: ReturnType<typeof vi.fn>;
  }> = [];

  class FakeParser {
    static init = init;
    language: Language | null = null;
    delete = vi.fn();

    constructor() {
      parsers.push(this);
    }

    setLanguage(language: Language | null): this {
      this.language = language;
      return this;
    }

    parse(source: string, _oldTree?: Tree | null): Tree | null {
      void _oldTree;
      return parse(source);
    }
  }

  const module = {
    Parser: FakeParser,
    Language: { load },
  } as unknown as TreeSitterRuntimeModule;

  return { module, init, load, parse, parsers };
}

describe('createTreeSitterParser', () => {
  it('does not load the runtime or grammar until explicitly requested', async () => {
    const runtime = createFakeRuntime();
    const loadRuntime = vi.fn(async () => runtime.module);
    const parser = createTreeSitterParser({
      runtime: { load: loadRuntime },
      grammars: {
        typescript: { url: '/assets/tree-sitter-typescript.wasm' },
      },
    });

    expect(loadRuntime).not.toHaveBeenCalled();
    expect(runtime.init).not.toHaveBeenCalled();
    expect(runtime.load).not.toHaveBeenCalled();

    await parser.init();

    expect(loadRuntime).toHaveBeenCalledTimes(1);
    expect(runtime.init).toHaveBeenCalledTimes(1);
    expect(runtime.load).not.toHaveBeenCalled();
  });

  it('loads only requested grammars lazily, memoizes them and reuses parsers', async () => {
    const runtime = createFakeRuntime();
    const parser = createTreeSitterParser({
      runtime: { load: async () => runtime.module },
      grammars: {
        typescript: { url: '/assets/tree-sitter-typescript.wasm' },
        javascript: { url: '/assets/tree-sitter-javascript.wasm' },
      },
    });

    const first = parser.parse('typescript', 'const a = 1;');
    const second = parser.parse('typescript', 'const b = 2;');
    const [firstTree, secondTree] = await Promise.all([first, second]);

    expect(runtime.init).toHaveBeenCalledTimes(1);
    expect(runtime.load).toHaveBeenCalledTimes(1);
    expect(runtime.load).toHaveBeenCalledWith('/assets/tree-sitter-typescript.wasm');
    expect(runtime.parsers).toHaveLength(1);
    expect(firstTree).not.toBe(secondTree);

    const language = await parser.loadLanguage('javascript');

    expect(language).toBeDefined();
    expect(runtime.load).toHaveBeenCalledTimes(2);
    expect(runtime.load).toHaveBeenLastCalledWith('/assets/tree-sitter-javascript.wasm');
  });

  it('shares in-flight grammar loads', async () => {
    const runtime = createFakeRuntime();
    const parser = createTreeSitterParser({
      runtime: { load: async () => runtime.module },
      grammars: { typescript: { url: '/ts.wasm' } },
    });

    const [first, second] = await Promise.all([
      parser.loadLanguage('typescript'),
      parser.loadLanguage('typescript'),
    ]);

    expect(first).toBe(second);
    expect(runtime.load).toHaveBeenCalledTimes(1);
  });

  it('retries runtime and grammar initialization after a failure', async () => {
    let runtimeAttempts = 0;
    const runtime = createFakeRuntime();
    const firstRuntime = createTreeSitterParser({
      runtime: {
        load: async () => {
          runtimeAttempts += 1;
          if (runtimeAttempts === 1) throw new Error('offline');
          return runtime.module;
        },
      },
      grammars: {},
    });

    await expect(firstRuntime.init()).rejects.toThrow('offline');
    await expect(firstRuntime.init()).resolves.toBeUndefined();
    expect(runtime.init).toHaveBeenCalledTimes(1);

    let grammarAttempts = 0;
    const secondRuntime = createFakeRuntime({
      load: async () => {
        grammarAttempts += 1;
        if (grammarAttempts === 1) throw new Error('blocked');
        return {} as Language;
      },
    });
    const second = createTreeSitterParser({
      runtime: { load: async () => secondRuntime.module },
      grammars: { typescript: { url: '/ts.wasm' } },
    });

    await expect(second.loadLanguage('typescript')).rejects.toThrow('blocked');
    await expect(second.loadLanguage('typescript')).resolves.toBeDefined();
    expect(secondRuntime.load).toHaveBeenCalledTimes(2);
  });

  it('configures runtime URLs, bytes and locateFile for CSP control', async () => {
    const urlRuntime = createFakeRuntime();
    const withUrl = createTreeSitterParser({
      runtime: {
        load: async () => urlRuntime.module,
        wasm: { url: 'https://cdn.example.test/web-tree-sitter.wasm' },
        locateFile: (path) => `/custom/${path}`,
        moduleOptions: { print: () => undefined },
      },
      grammars: {},
    });
    await withUrl.init();

    const urlOptions = urlRuntime.init.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(urlOptions.print).toBeTypeOf('function');
    const locateFile = urlOptions.locateFile as (path: string, directory: string) => string;
    expect(locateFile('web-tree-sitter.wasm', 'https://cdn.example.test/')).toBe(
      'https://cdn.example.test/web-tree-sitter.wasm',
    );
    expect(locateFile('other.wasm', '/assets/')).toBe('/custom/other.wasm');

    const bytes = new Uint8Array([1, 2, 3]);
    const bytesRuntime = createFakeRuntime();
    const withBytes = createTreeSitterParser({
      runtime: {
        load: async () => bytesRuntime.module,
        wasm: { bytes },
        moduleOptions: { memory: true },
      },
      grammars: {},
    });
    await withBytes.init();

    const bytesOptions = bytesRuntime.init.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(bytesOptions.wasmBinary).toBe(bytes);
    expect(bytesOptions.memory).toBe(true);
    expect(bytesOptions.locateFile).toBeUndefined();

    const locateOnlyRuntime = createFakeRuntime();
    const locateOnly = createTreeSitterParser({
      runtime: {
        load: async () => locateOnlyRuntime.module,
        locateFile: (path) => `/wasm/${path}`,
      },
      grammars: {},
    });
    await locateOnly.init();

    const locateOnlyOptions = locateOnlyRuntime.init.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(
      (locateOnlyOptions.locateFile as (path: string) => string)('web-tree-sitter.wasm'),
    ).toBe('/wasm/web-tree-sitter.wasm');
  });

  it('resolves URL, bytes and async host grammar assets', async () => {
    const runtime = createFakeRuntime();
    const bytes = new Uint8Array([4, 5, 6]);
    const loadGrammar = vi.fn(async () => ({ bytes }));
    const parser = createTreeSitterParser({
      runtime: { load: async () => runtime.module },
      grammars: {
        typescript: { load: loadGrammar },
        javascript: { bytes: new Uint8Array([7, 8]) },
        json: { url: new URL('https://cdn.example.test/json.wasm') },
      },
    });

    await parser.loadLanguage('typescript');
    await parser.loadLanguage('javascript');
    await parser.loadLanguage('json');

    expect(loadGrammar).toHaveBeenCalledTimes(1);
    expect(runtime.load.mock.calls[0]?.[0]).toBe(bytes);
    expect(runtime.load.mock.calls[1]?.[0]).toEqual(new Uint8Array([7, 8]));
    expect(runtime.load.mock.calls[2]?.[0]).toEqual(
      new URL('https://cdn.example.test/json.wasm'),
    );
  });

  it('reports missing grammars, invalid runtimes/assets and parse failures', async () => {
    const runtime = createFakeRuntime({ parse: () => null });
    const missingGrammar = createTreeSitterParser({
      runtime: { load: async () => runtime.module },
      grammars: {},
    });
    await expect(missingGrammar.loadLanguage('typescript')).rejects.toThrow(
      'No Tree-sitter grammar is configured for this language.',
    );

    const invalidRuntime = createTreeSitterParser({
      runtime: { load: async () => ({} as TreeSitterRuntimeModule) },
      grammars: {},
    });
    await expect(invalidRuntime.init()).rejects.toThrow('runtime is invalid');

    const invalidAsset = createTreeSitterParser({
      runtime: {
        load: async () => runtime.module,
        wasm: { url: 42 } as unknown as TreeSitterAsset,
      },
      grammars: {},
    });
    await expect(invalidAsset.init()).rejects.toThrow('asset is invalid');

    const parseFailure = createTreeSitterParser({
      runtime: { load: async () => runtime.module },
      grammars: { typescript: { url: '/ts.wasm' } },
    });
    await expect(parseFailure.parse('typescript', 'const broken =')).rejects.toThrow(
      'could not parse this document',
    );
  });

  it('disposes parser instances and reloads grammars on reuse without reinitializing', async () => {
    const runtime = createFakeRuntime();
    const parser = createTreeSitterParser({
      runtime: { load: async () => runtime.module },
      grammars: { typescript: { url: '/ts.wasm' } },
    });

    const firstTree = await parser.parse('typescript', 'const first = 1;');
    expect(firstTree).toBeDefined();
    const firstParser = runtime.parsers[0];
    expect(firstParser).toBeDefined();

    parser.dispose();
    expect(firstParser?.delete).toHaveBeenCalledTimes(1);

    await parser.parse('typescript', 'const second = 2;');
    expect(runtime.parsers).toHaveLength(2);
    expect(runtime.init).toHaveBeenCalledTimes(1);
    expect(runtime.load).toHaveBeenCalledTimes(2);
  });

  it('does not register highlighters, adapters or other engines', async () => {
    const highlighterIds = getCodeHighlighters().map((entry) => entry.id);
    const adapterIds = getCodeEditorAdapters().map((entry) => entry.id);
    const runtime = createFakeRuntime();
    const parser = createTreeSitterParser({
      runtime: { load: async () => runtime.module },
      grammars: { typescript: { url: '/ts.wasm' } },
    });

    await parser.parse('typescript', 'const answer = 42;');

    expect(getCodeHighlighters().map((entry) => entry.id)).toEqual(highlighterIds);
    expect(getCodeEditorAdapters().map((entry) => entry.id)).toEqual(adapterIds);
  });
});
