/** A source of code language metadata. Files are read for name and MIME only. */
export interface CodeLanguageSource {
  /** Optional file whose name and MIME type are used for detection. */
  file?: File | null;
  /** File or document name. */
  name?: string;
  /** MIME type. */
  mimeType?: string;
  /** Explicit language id or alias. It always wins over the other sources. */
  language?: string;
}

interface CodeLanguageDefinition {
  id: string;
  label: string;
  aliases: readonly string[];
  extensions: readonly string[];
  mimeTypes: readonly string[];
}

const LANGUAGE_DEFINITIONS: readonly CodeLanguageDefinition[] = [
  {
    id: 'plaintext',
    label: 'Plain text',
    aliases: ['text', 'txt', 'plain'],
    extensions: ['txt', 'text', 'log'],
    mimeTypes: ['text/plain'],
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    aliases: ['js', 'mjs', 'cjs'],
    extensions: ['js', 'mjs', 'cjs'],
    mimeTypes: [
      'text/javascript',
      'application/javascript',
      'application/x-javascript',
      'text/ecmascript',
      'application/ecmascript',
    ],
  },
  {
    id: 'jsx',
    label: 'JSX',
    aliases: ['jsx'],
    extensions: ['jsx'],
    mimeTypes: [],
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    aliases: ['ts', 'mts', 'cts'],
    extensions: ['ts', 'mts', 'cts'],
    mimeTypes: ['text/typescript', 'application/typescript', 'text/x-typescript'],
  },
  {
    id: 'tsx',
    label: 'TSX',
    aliases: ['tsx'],
    extensions: ['tsx'],
    mimeTypes: [],
  },
  {
    id: 'lit',
    label: 'Lit',
    aliases: ['lit-html', 'lit-element'],
    extensions: ['lit'],
    mimeTypes: [],
  },
  {
    id: 'json',
    label: 'JSON',
    aliases: ['jsonc', 'json5', 'geojson'],
    extensions: ['json', 'jsonc', 'json5', 'geojson'],
    mimeTypes: ['application/json', 'application/ld+json', 'application/manifest+json'],
  },
  {
    id: 'html',
    label: 'HTML',
    aliases: ['htm', 'xhtml'],
    extensions: ['html', 'htm', 'xhtml'],
    mimeTypes: ['text/html', 'application/xhtml+xml'],
  },
  {
    id: 'vue',
    label: 'Vue',
    aliases: ['vue'],
    extensions: ['vue'],
    mimeTypes: [],
  },
  {
    id: 'astro',
    label: 'Astro',
    aliases: ['astro'],
    extensions: ['astro'],
    mimeTypes: [],
  },
  {
    id: 'css',
    label: 'CSS',
    aliases: [],
    extensions: ['css'],
    mimeTypes: ['text/css'],
  },
  {
    id: 'scss',
    label: 'SCSS',
    aliases: ['sass'],
    extensions: ['scss', 'sass'],
    mimeTypes: ['text/x-scss', 'text/scss', 'text/x-sass'],
  },
  {
    id: 'xml',
    label: 'XML',
    aliases: ['svg'],
    extensions: ['xml', 'svg', 'xsl', 'xslt'],
    mimeTypes: ['text/xml', 'application/xml', 'image/svg+xml'],
  },
  {
    id: 'markdown',
    label: 'Markdown',
    aliases: ['md', 'mdx'],
    extensions: ['md', 'markdown', 'mdx'],
    mimeTypes: ['text/markdown', 'text/x-markdown'],
  },
  {
    id: 'mermaid',
    label: 'Mermaid',
    aliases: ['mmd'],
    extensions: ['mmd', 'mermaid'],
    mimeTypes: ['text/mermaid', 'text/x-mermaid', 'text/vnd.mermaid'],
  },
  {
    id: 'shell',
    label: 'Shell',
    aliases: ['sh', 'bash', 'zsh', 'fish', 'shellscript'],
    extensions: ['sh', 'bash', 'zsh', 'fish'],
    mimeTypes: ['text/x-sh', 'text/x-shellscript', 'application/x-sh', 'application/x-shellscript'],
  },
  {
    id: 'sql',
    label: 'SQL',
    aliases: [],
    extensions: ['sql'],
    mimeTypes: ['text/x-sql', 'application/sql'],
  },
  {
    id: 'yaml',
    label: 'YAML',
    aliases: ['yml'],
    extensions: ['yaml', 'yml'],
    mimeTypes: ['application/yaml', 'application/x-yaml', 'text/yaml'],
  },
  {
    id: 'toml',
    label: 'TOML',
    aliases: [],
    extensions: ['toml'],
    mimeTypes: ['application/toml', 'text/x-toml'],
  },
  {
    id: 'diff',
    label: 'Diff',
    aliases: ['patch'],
    extensions: ['diff', 'patch'],
    mimeTypes: ['text/x-diff', 'text/x-patch'],
  },
  {
    id: 'python',
    label: 'Python',
    aliases: ['py'],
    extensions: ['py', 'pyw'],
    mimeTypes: ['text/x-python', 'application/x-python'],
  },
  {
    id: 'rust',
    label: 'Rust',
    aliases: ['rs'],
    extensions: ['rs'],
    mimeTypes: ['text/x-rust', 'text/rust'],
  },
  {
    id: 'go',
    label: 'Go',
    aliases: ['golang'],
    extensions: ['go'],
    mimeTypes: ['text/x-go', 'text/go'],
  },
  {
    id: 'java',
    label: 'Java',
    aliases: [],
    extensions: ['java'],
    mimeTypes: ['text/x-java', 'text/java'],
  },
  {
    id: 'c',
    label: 'C',
    aliases: [],
    extensions: ['c', 'h'],
    mimeTypes: ['text/x-c'],
  },
  {
    id: 'cpp',
    label: 'C++',
    aliases: ['c++', 'cc', 'cxx', 'hpp'],
    extensions: ['cpp', 'cc', 'cxx', 'hpp', 'hh', 'hxx'],
    mimeTypes: ['text/x-c++', 'text/x-cpp'],
  },
  {
    id: 'php',
    label: 'PHP',
    aliases: [],
    extensions: ['php'],
    mimeTypes: ['application/x-httpd-php', 'text/x-php'],
  },
  {
    id: 'ruby',
    label: 'Ruby',
    aliases: ['rb'],
    extensions: ['rb'],
    mimeTypes: ['text/x-ruby', 'application/x-ruby'],
  },
  {
    id: 'swift',
    label: 'Swift',
    aliases: [],
    extensions: ['swift'],
    mimeTypes: ['text/x-swift'],
  },
  {
    id: 'kotlin',
    label: 'Kotlin',
    aliases: ['kt', 'kts'],
    extensions: ['kt', 'kts'],
    mimeTypes: ['text/x-kotlin'],
  },
  {
    id: 'csharp',
    label: 'C#',
    aliases: ['cs', 'c#'],
    extensions: ['cs'],
    mimeTypes: ['text/x-csharp'],
  },
  {
    id: 'lua',
    label: 'Lua',
    aliases: [],
    extensions: ['lua'],
    mimeTypes: ['text/x-lua'],
  },
  {
    id: 'graphql',
    label: 'GraphQL',
    aliases: ['gql'],
    extensions: ['graphql', 'gql'],
    mimeTypes: ['application/graphql'],
  },
  {
    id: 'dockerfile',
    label: 'Dockerfile',
    aliases: ['docker'],
    extensions: ['dockerfile'],
    mimeTypes: [],
  },
  {
    id: 'ini',
    label: 'INI',
    aliases: ['cfg', 'conf', 'env'],
    extensions: ['ini', 'cfg', 'conf', 'env'],
    mimeTypes: ['text/x-ini'],
  },
  {
    id: 'http',
    label: 'HTTP',
    aliases: [],
    extensions: ['http'],
    mimeTypes: ['message/http'],
  },
  {
    id: 'makefile',
    label: 'Makefile',
    aliases: ['make'],
    extensions: ['mk'],
    mimeTypes: [],
  },
];

const SPECIAL_NAMES: Record<string, string> = {
  dockerfile: 'dockerfile',
  containerfile: 'dockerfile',
  makefile: 'makefile',
  gnumakefile: 'makefile',
  'cmakelists.txt': 'plaintext',
  '.gitignore': 'plaintext',
  '.gitattributes': 'plaintext',
  '.editorconfig': 'ini',
  '.env': 'ini',
};

const aliasToId = new Map<string, string>();
const extensionToId = new Map<string, string>();
const mimeToId = new Map<string, string>();

for (const definition of LANGUAGE_DEFINITIONS) {
  for (const alias of definition.aliases) aliasToId.set(alias, definition.id);
  for (const extension of definition.extensions) extensionToId.set(extension, definition.id);
  for (const mimeType of definition.mimeTypes) mimeToId.set(mimeType, definition.id);
}

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/^\./, '');
}

function extensionOf(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return '';
  return normalize(base.slice(dot + 1));
}

function languageFromName(name: string): string | undefined {
  const base = (name.split(/[\\/]/).pop() ?? '').toLowerCase();
  if (!base) return undefined;

  const special = SPECIAL_NAMES[base];
  if (special) return special;

  const extension = extensionOf(base);
  return extension ? extensionToId.get(extension) : undefined;
}

function languageFromMime(mimeType: string): string | undefined {
  const type = mimeType.toLowerCase().split(';')[0]?.trim() ?? '';
  if (!type) return undefined;

  const exact = mimeToId.get(type);
  if (exact) return exact;

  if (type.endsWith('+json')) return 'json';
  if (type.endsWith('+xml')) return 'xml';
  return undefined;
}

/**
 * Resolves the canonical language id from an explicit language, a file name and
 * a MIME type.
 *
 * Explicit values always win, including ids that are not in the catalog, so a
 * custom highlighter can use its own language id. Without an explicit value the
 * file extension is tried before the MIME type because generic `text/plain`
 * values are common. Unknown sources fall back to `plaintext`.
 *
 * @param source Explicit language, name, MIME type or file metadata.
 */
export function resolveCodeLanguage(source: CodeLanguageSource = {}): string {
  const explicit = normalize(source.language ?? '');
  if (explicit) return aliasToId.get(explicit) ?? explicit;

  const name = source.name || source.file?.name || '';
  const fromName = languageFromName(name);
  if (fromName) return fromName;

  const mimeType = source.mimeType || source.file?.type || '';
  const fromMime = languageFromMime(mimeType);
  if (fromMime) return fromMime;

  return 'plaintext';
}

/** Returns the display label for a canonical language id. */
export function getCodeLanguageLabel(language: string): string {
  const id = aliasToId.get(normalize(language)) ?? language;
  return LANGUAGE_DEFINITIONS.find((definition) => definition.id === id)?.label ?? id;
}

/** Canonical ids known to the resolver, in catalog order. */
export function getCodeLanguages(): readonly string[] {
  return LANGUAGE_DEFINITIONS.map((definition) => definition.id);
}
