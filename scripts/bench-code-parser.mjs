#!/usr/bin/env node
/**
 * Reproducible evaluation harness for web-tree-sitter as an opt-in parser for
 * lm-code and lm-code-editor.
 *
 * It downloads pinned artifacts into memory only (no node_modules, no files),
 * verifies their SHA-256, measures runtime/grammar load and cold/incremental
 * parse times, checks DOM-less/SSR initialization, records the CSP surface and
 * compares the current lexical highlighter fallback from source.
 *
 * Run with:
 *   bun run bench:code-parser
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import process from 'node:process';
import { TextDecoder, TextEncoder } from 'node:util';
import { URL } from 'node:url';
import vm from 'node:vm';
import { gzipSync } from 'node:zlib';

const ITERATIONS_FLAG = '--iterations';
const DEFAULT_ITERATIONS = 15;

const RUNTIME = {
  name: 'web-tree-sitter',
  version: '0.27.3',
  license: 'MIT',
  js: {
    url: 'https://unpkg.com/web-tree-sitter@0.27.3/web-tree-sitter.js',
    sha256: '033651f5f3b57e7690cdb9202b0b5dd8869f2d1defb3a8a81c4664ac04f08daf',
  },
  wasm: {
    url: 'https://unpkg.com/web-tree-sitter@0.27.3/web-tree-sitter.wasm',
    sha256: 'b64cf74c14a04c90fd4fc8a343632fd25a29ef9d91ae0ada0fe3eaf80cdcd658',
  },
};

const GRAMMARS = [
  {
    language: 'typescript',
    package: 'tree-sitter-typescript@0.23.2',
    license: 'MIT',
    url: 'https://unpkg.com/tree-sitter-typescript@0.23.2/tree-sitter-typescript.wasm',
    sha256: '778025db5a8be0e70f8ccc3671e486dfeddd048c25d9e8a70c26de2e1bf6f97d',
  },
  {
    language: 'javascript',
    package: 'tree-sitter-javascript@0.25.0',
    license: 'MIT',
    url: 'https://unpkg.com/tree-sitter-javascript@0.25.0/tree-sitter-javascript.wasm',
    sha256: '5fb488d0cabb4775a594bab85682de5ad6ce83c0d6ac997a9f82dd084d571240',
  },
  {
    language: 'tsx',
    package: 'tree-sitter-typescript@0.23.2',
    license: 'MIT',
    url: 'https://unpkg.com/tree-sitter-typescript@0.23.2/tree-sitter-tsx.wasm',
    sha256: '79e5da75ea62855a0cd67177685f0164eac87d5f630b3cbe1e0a099751ad30f8',
  },
];

const utf8Encoder = new TextEncoder();

const CURRENT_BUDGETS = [
  'lm-code',
  'lm-code/highlighters',
  'lm-code-editor',
  'lm-code-editor/diagnostics',
  'lm-code-editor/symbols',
];

const TYPESCRIPT_UNIT = `export interface User {
  id: string;
  name: string;
}

export function greet(user: User): string {
  const label = user.name.trim() || 'guest';
  return \`Hello, \${label}!\`;
}
`;

const SAMPLES = [
  {
    name: 'small',
    valid: true,
    code:
      'const answer = 42;\n' +
      'export function add(a: number, b: number): number {\n' +
      '  return a + b;\n' +
      '}\n',
  },
  { name: 'medium', valid: true, code: TYPESCRIPT_UNIT.repeat(25) },
  { name: 'large', valid: true, code: TYPESCRIPT_UNIT.repeat(250) },
  {
    name: 'invalid',
    valid: false,
    code: 'export function broken(value: number {\n  return value + ;\n}\n',
  },
];

function parseIterations() {
  const index = process.argv.indexOf(ITERATIONS_FLAG);
  if (index === -1) return DEFAULT_ITERATIONS;
  const value = Number.parseInt(process.argv[index + 1] ?? '', 10);
  if (!Number.isFinite(value) || value < 1 || value > 500) {
    throw new Error(`${ITERATIONS_FLAG} expects an integer between 1 and 500.`);
  }
  return value;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function indexToByteOffset(source, index) {
  return utf8Encoder.encode(source.slice(0, index)).byteLength;
}

function indexToPoint(source, index) {
  let row = 0;
  let column = 0;
  for (const character of source.slice(0, index)) {
    if (character === '\n') {
      row += 1;
      column = 0;
    } else {
      column += utf8Encoder.encode(character).byteLength;
    }
  }
  return { row, column };
}

function artifactInfo(asset, bytes) {
  return {
    url: asset.url,
    sha256: asset.sha256,
    rawBytes: bytes.byteLength,
    gzipBytes: gzipSync(bytes, { level: 9 }).byteLength,
  };
}

async function fetchVerified(asset) {
  const response = await globalThis.fetch(asset.url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${asset.url}: HTTP ${response.status}`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== asset.sha256) {
    throw new Error(`SHA-256 mismatch for ${asset.url}: expected ${asset.sha256}, got ${digest}`);
  }
  return bytes;
}

function createRuntimeContext(counters) {
  const globals = {
    console: globalThis.console,
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    queueMicrotask: globalThis.queueMicrotask,
    URL: globalThis.URL,
    TextDecoder: globalThis.TextDecoder,
    TextEncoder: globalThis.TextEncoder,
    WebAssembly: globalThis.WebAssembly,
    performance,
    crypto: globalThis.crypto,
    atob: globalThis.atob,
    btoa: globalThis.btoa,
    Buffer: globalThis.Buffer,
    Uint8Array: globalThis.Uint8Array,
    Int8Array: globalThis.Int8Array,
    Uint16Array: globalThis.Uint16Array,
    Int16Array: globalThis.Int16Array,
    Uint32Array: globalThis.Uint32Array,
    Int32Array: globalThis.Int32Array,
    Float32Array: globalThis.Float32Array,
    Float64Array: globalThis.Float64Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    DataView: globalThis.DataView,
    SharedArrayBuffer: globalThis.SharedArrayBuffer,
    Math: globalThis.Math,
    Date: globalThis.Date,
    Promise: globalThis.Promise,
    Error: globalThis.Error,
    TypeError: globalThis.TypeError,
    RangeError: globalThis.RangeError,
    Map: globalThis.Map,
    Set: globalThis.Set,
    WeakMap: globalThis.WeakMap,
    WeakSet: globalThis.WeakSet,
    Symbol: globalThis.Symbol,
    Object: globalThis.Object,
    Array: globalThis.Array,
    String: globalThis.String,
    Number: globalThis.Number,
    Boolean: globalThis.Boolean,
    RegExp: globalThis.RegExp,
    JSON: globalThis.JSON,
    Reflect: globalThis.Reflect,
    Proxy: globalThis.Proxy,
    BigInt: globalThis.BigInt,
    FinalizationRegistry: globalThis.FinalizationRegistry,
  };
  const context = vm.createContext(globals);
  const contextEval = vm.runInContext('eval', context);
  context.eval = (...args) => {
    counters.evalCalls += 1;
    return Reflect.apply(contextEval, undefined, args);
  };
  return context;
}

async function loadRuntime(runtimeJs, runtimeWasm, counters) {
  if (typeof vm.SourceTextModule !== 'function') {
    throw new Error('This benchmark requires Node with --experimental-vm-modules.');
  }
  const context = createRuntimeContext(counters);
  const module = new vm.SourceTextModule(runtimeJs, {
    context,
    identifier: 'file:///lumbre-bench/web-tree-sitter.js',
  });
  await module.link(() => {
    throw new Error('web-tree-sitter must not have static module imports for this benchmark.');
  });
  const evaluateStart = performance.now();
  await module.evaluate();
  const evaluateMs = performance.now() - evaluateStart;

  const { Parser, Language } = module.namespace;
  const initStart = performance.now();
  await Parser.init({
    wasmBinary: runtimeWasm,
    locateFile: () => 'web-tree-sitter.wasm',
  });
  const initMs = performance.now() - initStart;
  return { Parser, Language, evaluateMs, initMs };
}

async function loadGrammar(Language, bytes) {
  const start = performance.now();
  const language = await Language.load(bytes);
  return { language, loadMs: performance.now() - start };
}

function measureParse(parser, sample, iterations) {
  const times = [];
  let lastTree;
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const start = performance.now();
    lastTree = parser.parse(sample.code);
    times.push(performance.now() - start);
    if (!lastTree) throw new Error(`Parser returned no tree for ${sample.name}.`);
    if (iteration < iterations - 1) lastTree.delete?.();
  }
  const result = {
    name: sample.name,
    bytes: indexToByteOffset(sample.code, sample.code.length),
    medianMs: round(median(times)),
    minMs: round(Math.min(...times)),
    maxMs: round(Math.max(...times)),
    hasError: lastTree.rootNode.hasError,
    descendants: lastTree.rootNode.descendantCount,
  };
  lastTree.delete?.();
  return result;
}

function measureIncrementalParse(parser, source, iterations) {
  const edited = source.replace('function greet', 'function hello');
  const startIndex = source.indexOf('greet');
  const changedLength = 'greet'.length;
  if (edited === source || startIndex === -1 || 'hello'.length !== changedLength) {
    throw new Error(
      'Incremental benchmark edit changed offsets; pick an equal-length replacement.',
    );
  }
  const startPoint = indexToPoint(source, startIndex);
  const oldEndPoint = indexToPoint(source, startIndex + changedLength);
  const newEndPoint = indexToPoint(edited, startIndex + changedLength);
  const startByteIndex = indexToByteOffset(source, startIndex);
  const oldEndByteIndex = indexToByteOffset(source, startIndex + changedLength);
  const newEndByteIndex = indexToByteOffset(edited, startIndex + changedLength);
  const times = [];
  let hasError = false;
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const tree = parser.parse(source);
    tree.edit({
      startIndex: startByteIndex,
      oldEndIndex: oldEndByteIndex,
      newEndIndex: newEndByteIndex,
      startPosition: startPoint,
      oldEndPosition: oldEndPoint,
      newEndPosition: newEndPoint,
    });
    const start = performance.now();
    const updated = parser.parse(edited, tree);
    times.push(performance.now() - start);
    hasError = Boolean(updated?.rootNode.hasError);
    updated?.delete?.();
    tree.delete?.();
  }
  return {
    bytes: indexToByteOffset(edited, edited.length),
    medianMs: round(median(times)),
    minMs: round(Math.min(...times)),
    maxMs: round(Math.max(...times)),
    hasError,
  };
}

function scanRuntime(runtimeJs) {
  const wasmApis = [
    ...new Set(
      [
        ...runtimeJs.matchAll(
          /WebAssembly\.(instantiateStreaming|compileStreaming|instantiate|compile|Module|Instance|Memory|Table|Global|RuntimeError)\b/g,
        ),
      ].map((match) => match[1]),
    ),
  ].sort();
  const evalCallsInSource = (runtimeJs.match(/\beval\s*\(/g) ?? []).length;
  const shadowDomApis = ['shadowRoot', 'attachShadow', 'querySelector', 'getElementById'].filter(
    (name) => new RegExp(`\\b${name}\\b`).test(runtimeJs),
  );
  return { wasmApis, evalCallsInSource, shadowDomApis };
}

function measureLexicalFallback(iterations) {
  const highlighterUrl = new URL(
    '../packages/components/src/code/highlighters/js-ts.ts',
    import.meta.url,
  ).href;
  const child = `
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

const input = JSON.parse(readFileSync(0, 'utf8'));
const { typescriptHighlighter } = await import(input.highlighterUrl);
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
};
const samples = [];
let roundTrip = true;
for (const sample of input.samples) {
  const lines = typescriptHighlighter.tokenize(sample.code, 'typescript');
  const rebuilt = lines.map((line) => line.map((token) => token.value).join('')).join('\\n');
  if (lines.length !== sample.code.split('\\n').length || rebuilt !== sample.code) {
    roundTrip = false;
  }
  typescriptHighlighter.tokenize(sample.code, 'typescript');
  const times = [];
  for (let iteration = 0; iteration < input.iterations; iteration += 1) {
    const start = performance.now();
    typescriptHighlighter.tokenize(sample.code, 'typescript');
    times.push(performance.now() - start);
  }
  samples.push({
    name: sample.name,
    bytes: new TextEncoder().encode(sample.code).byteLength,
    medianMs: Math.round(median(times) * 100) / 100,
    minMs: Math.round(Math.min(...times) * 100) / 100,
    maxMs: Math.round(Math.max(...times) * 100) / 100,
    lines: lines.length,
  });
}
console.log(JSON.stringify({ roundTrip, samples }));
`;
  const result = spawnSync('bun', ['--eval', child], {
    input: JSON.stringify({ highlighterUrl, iterations, samples: SAMPLES }),
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    return {
      available: false,
      error: (result.stderr || result.stdout || `bun exited with ${result.status}`).trim(),
    };
  }
  const parsed = JSON.parse(result.stdout);
  return {
    available: true,
    implementation: 'typescriptHighlighter.tokenize (current lexical fallback)',
    roundTrip: parsed.roundTrip,
    samples: parsed.samples,
  };
}

function readCurrentBudgets() {
  const sizeLimit = JSON.parse(
    readFileSync(new URL('../.size-limit.json', import.meta.url), 'utf8'),
  );
  const wanted = new Set(CURRENT_BUDGETS);
  return Object.fromEntries(
    sizeLimit.filter((entry) => wanted.has(entry.name)).map((entry) => [entry.name, entry.limit]),
  );
}

async function main() {
  const iterations = parseIterations();
  const counters = { evalCalls: 0 };
  const startedAt = performance.now();

  const [runtimeJsBytes, runtimeWasmBytes] = await Promise.all([
    fetchVerified(RUNTIME.js),
    fetchVerified(RUNTIME.wasm),
  ]);
  const runtimeJs = new TextDecoder().decode(runtimeJsBytes);
  const runtimeScan = scanRuntime(runtimeJs);

  const runtime = await loadRuntime(runtimeJs, runtimeWasmBytes, counters);
  const evalCallsAfterInit = counters.evalCalls;

  // Fetch only the first grammar before parsing: this models lazy, per-language loading.
  const typescriptBytes = await fetchVerified(GRAMMARS[0]);
  const typescript = await loadGrammar(runtime.Language, typescriptBytes);
  const evalCallsAfterLanguage = counters.evalCalls;
  const bytesBeforeFirstParse =
    runtimeJsBytes.byteLength + runtimeWasmBytes.byteLength + typescriptBytes.byteLength;

  const parser = new runtime.Parser();
  parser.setLanguage(typescript.language);
  const parseResults = SAMPLES.map((sample) => measureParse(parser, sample, iterations));
  const evalCallsAfterParse = counters.evalCalls;
  const incremental = measureIncrementalParse(parser, SAMPLES[1].code, iterations);
  const evalCallsAfterIncremental = counters.evalCalls;
  parser.delete?.();

  const secondaryGrammars = [];
  for (const grammar of GRAMMARS.slice(1)) {
    const bytes = await fetchVerified(grammar);
    const loaded = await loadGrammar(runtime.Language, bytes);
    secondaryGrammars.push({
      language: grammar.language,
      package: grammar.package,
      license: grammar.license,
      ...artifactInfo(grammar, bytes),
      loadMs: round(loaded.loadMs),
    });
  }

  const lexicalFallback = measureLexicalFallback(iterations);
  const validResults = parseResults.filter((result) => result.name !== 'invalid');
  const invalidResult = parseResults.find((result) => result.name === 'invalid');
  const allArtifacts = [
    { name: 'web-tree-sitter.js', ...artifactInfo(RUNTIME.js, runtimeJsBytes) },
    { name: 'web-tree-sitter.wasm', ...artifactInfo(RUNTIME.wasm, runtimeWasmBytes) },
    { name: 'typescript.wasm', ...artifactInfo(GRAMMARS[0], typescriptBytes) },
    ...secondaryGrammars.map((grammar) => ({
      name: `${grammar.language}.wasm`,
      url: grammar.url,
      sha256: grammar.sha256,
      rawBytes: grammar.rawBytes,
      gzipBytes: grammar.gzipBytes,
    })),
  ];

  const report = {
    date: new Date().toISOString().slice(0, 10),
    iterations,
    environment: {
      node: process.version,
      runtime: 'node:vm without window/document/shadowRoot',
      hasWindow: typeof globalThis.window !== 'undefined',
      hasDocument: typeof globalThis.document !== 'undefined',
    },
    runtime: {
      name: RUNTIME.name,
      version: RUNTIME.version,
      license: RUNTIME.license,
      js: artifactInfo(RUNTIME.js, runtimeJsBytes),
      wasm: artifactInfo(RUNTIME.wasm, runtimeWasmBytes),
      evaluateMs: round(runtime.evaluateMs),
      initMs: round(runtime.initMs),
    },
    grammars: [
      {
        language: GRAMMARS[0].language,
        package: GRAMMARS[0].package,
        license: GRAMMARS[0].license,
        ...artifactInfo(GRAMMARS[0], typescriptBytes),
        loadMs: round(typescript.loadMs),
      },
      ...secondaryGrammars,
    ],
    lazyLoading: {
      bytesBeforeFirstParse,
      allListedAssetsBytes: allArtifacts.reduce((total, artifact) => total + artifact.rawBytes, 0),
      grammarsFetchedBeforeFirstParse: 1,
    },
    parsing: {
      cold: parseResults,
      incremental,
    },
    csp: {
      requiredDirective: "script-src 'wasm-unsafe-eval'",
      legacyDirective: "script-src 'unsafe-eval'",
      networkNote:
        'connect-src is required only when runtime/grammar URLs are fetched; pass bytes ' +
        'to avoid network loading',
      wasmApis: runtimeScan.wasmApis,
      evalCallsInSource: runtimeScan.evalCallsInSource,
      evalCallsDuringLoad: evalCallsAfterInit,
      evalCallsDuringLanguageLoad: evalCallsAfterLanguage - evalCallsAfterInit,
      evalCallsDuringParse: evalCallsAfterParse - evalCallsAfterLanguage,
      evalCallsDuringIncremental: evalCallsAfterIncremental - evalCallsAfterParse,
    },
    shadowDom: {
      parserUsesDom: false,
      detectedApis: runtimeScan.shadowDomApis,
      note:
        'The parser initializes and parses in a DOM-less vm context; ' +
        'shadow roots are not accessed.',
    },
    fallback: {
      lexical: lexicalFallback,
    },
    currentSizeBudgets: readCurrentBudgets(),
    elapsedMs: round(performance.now() - startedAt),
  };

  globalThis.console.log(JSON.stringify(report, null, 2));

  const failures = [];
  if (report.environment.hasWindow || report.environment.hasDocument) {
    failures.push('Benchmark process unexpectedly had window/document globals.');
  }
  if (!validResults.every((result) => !result.hasError)) {
    failures.push('A valid TypeScript sample produced a tree with errors.');
  }
  if (!invalidResult?.hasError) {
    failures.push('The invalid TypeScript sample did not report a parse error.');
  }
  if (incremental.hasError) {
    failures.push('The incremental parse reported a parse error.');
  }
  if (!lexicalFallback.available || !lexicalFallback.roundTrip) {
    failures.push('The lexical fallback was unavailable or changed the source text.');
  }
  if (runtimeScan.shadowDomApis.length > 0) {
    failures.push(`Runtime referenced shadow DOM APIs: ${runtimeScan.shadowDomApis.join(', ')}`);
  }
  if (failures.length > 0) {
    throw new Error(`Benchmark checks failed:\n- ${failures.join('\n- ')}`);
  }
}

await main();
