import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Language, Tree } from 'web-tree-sitter';
import { resetViewport } from '@test-utils/viewport';
import { getCodeEditorAdapters } from '../code-editor/adapters.js';
import { getCodeHighlighters } from './tokens.js';
import {
  createTreeSitterParser,
  type TreeSitterRuntimeModule,
} from './tree-sitter.js';

function createBrowserRuntime() {
  const init = vi.fn(async (_options?: Record<string, unknown>) => {
    void _options;
    return undefined;
  });
  const load = vi.fn(async (_input: string | URL | Uint8Array) => {
    void _input;
    return {} as Language;
  });

  class FakeParser {
    static init = init;
    language: Language | null = null;

    setLanguage(language: Language | null): this {
      this.language = language;
      return this;
    }

    parse(source: string): Tree {
      return { source, delete: vi.fn() } as unknown as Tree;
    }

    delete(): void {
      // No-op fake.
    }
  }

  const module = {
    Parser: FakeParser,
    Language: { load },
  } as unknown as TreeSitterRuntimeModule;

  return { module, init, load };
}

afterEach(() => {
  document.body.replaceChildren();
  resetViewport();
});

describe('tree-sitter runtime in the browser', () => {
  it('parses from a shadow root without touching the DOM or registries', async () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.append(host);

    const highlighterIds = getCodeHighlighters().map((entry) => entry.id);
    const adapterIds = getCodeEditorAdapters().map((entry) => entry.id);
    const runtime = createBrowserRuntime();
    const bytes = new Uint8Array([9, 8, 7]);
    const parser = createTreeSitterParser({
      runtime: {
        load: async () => runtime.module,
        wasm: { url: new URL('https://assets.example.test/web-tree-sitter.wasm') },
      },
      grammars: {
        typescript: { load: async () => ({ bytes }) },
      },
    });

    const tree = await new Promise<Tree>((resolve, reject) => {
      shadow.addEventListener(
        'run',
        () => {
          parser.parse('typescript', 'const answer = 42;').then(resolve, reject);
        },
        { once: true },
      );
      shadow.dispatchEvent(new Event('run'));
    });

    expect(tree).toBeDefined();
    expect(shadow.childNodes).toHaveLength(0);
    const options = runtime.init.mock.calls[0]?.[0] as Record<string, unknown>;
    const locateFile = options.locateFile as (path: string, directory: string) => string;
    expect(locateFile('web-tree-sitter.wasm', 'https://assets.example.test/')).toBe(
      'https://assets.example.test/web-tree-sitter.wasm',
    );
    expect(runtime.load).toHaveBeenCalledWith(bytes);
    expect(getCodeHighlighters().map((entry) => entry.id)).toEqual(highlighterIds);
    expect(getCodeEditorAdapters().map((entry) => entry.id)).toEqual(adapterIds);
  });

  it('surfaces an unavailable WASM runtime so callers can keep the fallback', async () => {
    const parser = createTreeSitterParser({
      runtime: {
        load: async () => {
          throw new Error('CSP blocked WebAssembly');
        },
      },
      grammars: { typescript: { bytes: new Uint8Array([1]) } },
    });

    await expect(parser.parse('typescript', 'const answer = 42;')).rejects.toThrow(
      'CSP blocked WebAssembly',
    );
  });
});
