import { msg } from '@lumbre-ui/core/i18n';
import type { Language, Parser, Tree } from 'web-tree-sitter';

/** A Tree-sitter runtime module exposing `Parser` and `Language`. */
export interface TreeSitterRuntimeModule {
  Parser: typeof Parser;
  Language: typeof Language;
}

/** A runtime WASM asset resolved from a URL, preloaded bytes or a host loader. */
export type TreeSitterAsset =
  | { url: string | URL }
  | { bytes: Uint8Array }
  | { load: () => TreeSitterAsset | Promise<TreeSitterAsset> };

/** Options for lazily loading the web-tree-sitter runtime. */
export interface TreeSitterRuntimeOptions {
  /** Custom runtime module loader; defaults to a lazy `web-tree-sitter` import. */
  load?: () => Promise<TreeSitterRuntimeModule>;
  /** Runtime WASM asset; accepts a URL, bytes or a host loader. */
  wasm?: TreeSitterAsset;
  /** Custom Emscripten `locateFile` callback for the WASM asset. */
  locateFile?: (path: string, scriptDirectory: string) => string;
  /** Extra options passed to `Parser.init`. */
  moduleOptions?: Record<string, unknown>;
}

/** Options for {@link createTreeSitterParser}. */
export interface TreeSitterParserOptions {
  /** Runtime loading and WASM configuration. */
  runtime?: TreeSitterRuntimeOptions;
  /** Grammar WASM assets keyed by canonical language id. */
  grammars: Readonly<Record<string, TreeSitterAsset>>;
}

/** Lazy, DOM-free web-tree-sitter runtime and grammar loader. */
export interface TreeSitterParser {
  /** Initializes the runtime once without loading a grammar. */
  init(): Promise<void>;
  /** Loads and caches the configured grammar for one language. */
  loadLanguage(language: string): Promise<Language>;
  /** Parses source with a lazily loaded runtime and grammar. */
  parse(language: string, source: string): Promise<Tree>;
  /** Deletes cached parser instances and clears grammar caches. */
  dispose(): void;
}

type ResolvedAsset = { url: string | URL } | { bytes: Uint8Array };
type RuntimeModuleWithDefault = TreeSitterRuntimeModule & {
  default?: TreeSitterRuntimeModule;
};

function invalidAsset(): Error {
  return new Error(
    msg('The configured Tree-sitter asset is invalid.', { id: 'code.treeSitter.asset' }),
  );
}

async function resolveAsset(asset: TreeSitterAsset, depth = 0): Promise<ResolvedAsset> {
  if (depth > 4) throw invalidAsset();
  if (asset && typeof asset === 'object') {
    if ('url' in asset && (typeof asset.url === 'string' || asset.url instanceof URL)) {
      return { url: asset.url };
    }
    if ('bytes' in asset && asset.bytes instanceof Uint8Array) {
      return { bytes: asset.bytes };
    }
    if ('load' in asset && typeof asset.load === 'function') {
      return resolveAsset(await asset.load(), depth + 1);
    }
  }
  throw invalidAsset();
}

function normalizeRuntime(
  module: TreeSitterRuntimeModule | RuntimeModuleWithDefault | undefined,
): TreeSitterRuntimeModule | undefined {
  if (!module) return undefined;
  const candidate =
    module.Parser && module.Language ? module : (module as RuntimeModuleWithDefault).default;
  if (!candidate?.Parser || !candidate.Language) return undefined;
  return { Parser: candidate.Parser, Language: candidate.Language };
}

async function resolveRuntimeModule(
  options: TreeSitterRuntimeOptions,
): Promise<TreeSitterRuntimeModule> {
  let module: TreeSitterRuntimeModule | RuntimeModuleWithDefault | undefined;
  if (options.load) {
    module = await options.load();
  } else {
    try {
      module = (await import('web-tree-sitter')) as TreeSitterRuntimeModule;
    } catch {
      throw new Error(
        msg('Install web-tree-sitter to use the Tree-sitter parser.', {
          id: 'code.treeSitter.missing',
        }),
      );
    }
  }
  const runtime = normalizeRuntime(module);
  if (!runtime) {
    throw new Error(
      msg('The configured Tree-sitter runtime is invalid.', { id: 'code.treeSitter.invalid' }),
    );
  }
  return runtime;
}

async function initializeRuntime(
  options: TreeSitterRuntimeOptions,
): Promise<TreeSitterRuntimeModule> {
  const runtime = await resolveRuntimeModule(options);
  const initOptions: Record<string, unknown> = { ...(options.moduleOptions ?? {}) };

  if (options.wasm) {
    const asset = await resolveAsset(options.wasm);
    if ('bytes' in asset) {
      initOptions.wasmBinary = asset.bytes;
    } else {
      const url = String(asset.url);
      const locateFile = options.locateFile;
      initOptions.locateFile = (path: string, scriptDirectory: string): string =>
        path === 'web-tree-sitter.wasm'
          ? url
          : (locateFile?.(path, scriptDirectory) ?? `${scriptDirectory}${path}`);
    }
  } else if (options.locateFile) {
    initOptions.locateFile = options.locateFile;
  }

  await runtime.Parser.init(initOptions);
  return runtime;
}

/**
 * Creates a lazy web-tree-sitter loader for the opt-in
 * `@lumbre-ui/components/code/tree-sitter` entry.
 *
 * Importing the module has no side effects: it does not initialize WASM,
 * register highlighters or adapters, access the DOM or fetch assets. The
 * runtime is imported and initialized on the first `init()`, `loadLanguage()`
 * or `parse()` call. Grammars are loaded only for the requested language, then
 * cached; failed loads are cleared so a transient failure can be retried.
 *
 * Apps using a strict CSP need `script-src 'wasm-unsafe-eval'` (or the legacy
 * `'unsafe-eval'`). Prefer passing WASM bytes via a `load` asset to avoid
 * `connect-src` requirements and keep asset URLs under host control.
 *
 * @example
 * ```ts
 * import { createTreeSitterParser } from '@lumbre-ui/components/code/tree-sitter';
 *
 * const bytesFrom = async (url: string): Promise<Uint8Array> =>
 *   new Uint8Array(await (await fetch(url)).arrayBuffer());
 *
 * const parser = createTreeSitterParser({
 *   runtime: {
 *     wasm: { load: () => bytesFrom('/assets/web-tree-sitter.wasm').then((bytes) => ({ bytes })) },
 *   },
 *   grammars: {
 *     typescript: {
 *       load: () =>
 *         bytesFrom('/assets/tree-sitter-typescript.wasm').then((bytes) => ({ bytes })),
 *     },
 *   },
 * });
 *
 * const tree = await parser.parse('typescript', 'const answer = 42;');
 * tree.delete();
 * ```
 */
export function createTreeSitterParser(options: TreeSitterParserOptions): TreeSitterParser {
  let runtimePromise: Promise<TreeSitterRuntimeModule> | undefined;
  const languagePromises = new Map<string, Promise<Language>>();
  const parsers = new Map<string, Parser>();

  const initRuntime = (): Promise<TreeSitterRuntimeModule> => {
    if (!runtimePromise) {
      runtimePromise = initializeRuntime(options.runtime ?? {}).catch((error: unknown) => {
        runtimePromise = undefined;
        throw error;
      });
    }
    return runtimePromise;
  };

  const init = async (): Promise<void> => {
    await initRuntime();
  };

  const loadLanguage = async (language: string): Promise<Language> => {
    const asset = Object.hasOwn(options.grammars, language)
      ? options.grammars[language]
      : undefined;
    if (!asset) {
      throw new Error(
        msg('No Tree-sitter grammar is configured for this language.', {
          id: 'code.treeSitter.missingGrammar',
        }),
      );
    }

    const existing = languagePromises.get(language);
    if (existing) return existing;

    const pending = (async () => {
      const runtime = await initRuntime();
      const resolved = await resolveAsset(asset);
      return 'bytes' in resolved
        ? runtime.Language.load(resolved.bytes)
        : runtime.Language.load(resolved.url);
    })().catch((error: unknown) => {
      languagePromises.delete(language);
      throw error;
    });

    languagePromises.set(language, pending);
    return pending;
  };

  const parse = async (language: string, source: string): Promise<Tree> => {
    const runtime = await initRuntime();
    const languageHandle = await loadLanguage(language);
    let parser = parsers.get(language);
    if (!parser) {
      parser = new runtime.Parser();
      parser.setLanguage(languageHandle);
      parsers.set(language, parser);
    }
    const tree = parser.parse(source);
    if (!tree) {
      throw new Error(
        msg('Tree-sitter could not parse this document.', { id: 'code.treeSitter.parseFailed' }),
      );
    }
    return tree;
  };

  const dispose = (): void => {
    for (const parser of parsers.values()) parser.delete();
    parsers.clear();
    languagePromises.clear();
  };

  return { init, loadLanguage, parse, dispose };
}
