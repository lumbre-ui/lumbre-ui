import { describe, expect, it } from 'vitest';
import { getCodeLanguages } from '../language.js';
import { registerCodeHighlighter, type CodeHighlighter } from '../tokens.js';
import { allHighlighters } from './all.js';
import { jsxHighlighter, tsxHighlighter } from './jsx.js';
import {
  astroHighlighter,
  htmlHighlighter,
  scssHighlighter,
  shellHighlighter,
  typescriptHighlighter,
  vueHighlighter,
} from './languages.js';
import { markdownHighlighter } from './markdown.js';
import { mermaidHighlighter } from './mermaid.js';
import {
  cHighlighter,
  cppHighlighter,
  csharpHighlighter,
  goHighlighter,
  javaHighlighter,
  kotlinHighlighter,
  rustHighlighter,
  swiftHighlighter,
} from './systems.js';
import { luaHighlighter, phpHighlighter, pythonHighlighter, rubyHighlighter } from './scripting.js';
import { interpolationRegions } from './tokenizer.js';
import {
  dockerfileHighlighter,
  graphqlHighlighter,
  httpHighlighter,
  iniHighlighter,
  makefileHighlighter,
  tomlHighlighter,
  yamlHighlighter,
} from './structured.js';

function text(lines: ReturnType<CodeHighlighter['tokenize']>): string {
  return lines.map((line) => line.map((token) => token.value).join('')).join('\n');
}

function tokens(lines: ReturnType<CodeHighlighter['tokenize']>) {
  return lines.flat();
}

const SAMPLES: Array<[string, CodeHighlighter, string, string]> = [
  ['jsx', jsxHighlighter, 'jsx', 'const view = <div className="card">{name}</div>;'],
  ['tsx', tsxHighlighter, 'tsx', 'const view: JSX.Element = <User name={user.name} active />;'],
  ['rust', rustHighlighter, 'rust', 'fn main() {\n  let value: i32 = 1; // note\n}'],
  ['go', goHighlighter, 'go', 'package main\nfunc main() {\n  text := `a\nb`\n}'],
  ['java', javaHighlighter, 'java', '@Override\npublic class Main {\n  String text = """hi""";\n}'],
  ['c', cHighlighter, 'c', '#include <stdio.h>\nint main(void) { return 0; }'],
  ['cpp', cppHighlighter, 'cpp', 'namespace demo {\n  std::vector<int> values;\n}'],
  ['csharp', csharpHighlighter, 'csharp', 'var path = @"C:\\";\nvar raw = """text""";'],
  ['swift', swiftHighlighter, 'swift', '@MainActor\nstruct Demo {\n  let text = """hi"""\n}'],
  ['kotlin', kotlinHighlighter, 'kotlin', 'fun main() {\n  val text = """hi"""\n}'],
  [
    'python',
    pythonHighlighter,
    'python',
    '@decorator\ndef greet(name):\n    text = """hi"""\n    return True',
  ],
  ['ruby', rubyHighlighter, 'ruby', 'class Demo\n  def greet; :ok; end\nend'],
  ['php', phpHighlighter, 'php', '<?php\nfunction greet($name) {\n  return "hi $name";\n}'],
  ['lua', luaHighlighter, 'lua', 'local function greet(name)\n  return name --[[ note ]]\nend'],
  [
    'yaml',
    yamlHighlighter,
    'yaml',
    'name: demo\nitems:\n  - one\nscript: |\n  echo hi\nflag: true',
  ],
  ['toml', tomlHighlighter, 'toml', '[package]\nname = "demo"\nflag = true'],
  ['ini', iniHighlighter, 'ini', '[section]\nkey=value\n; note'],
  ['http', httpHighlighter, 'http', 'GET /api HTTP/1.1\nHost: example.com\n\n{"ok":true}'],
  ['makefile', makefileHighlighter, 'makefile', 'NAME = app\nbuild: deps\n\techo $(NAME)'],
  ['dockerfile', dockerfileHighlighter, 'dockerfile', 'FROM node:20\nRUN echo "$HOME"\n# note'],
  ['graphql', graphqlHighlighter, 'graphql', 'query User($id: ID!) {\n  user(id: $id) { name }\n}'],
  [
    'markdown',
    markdownHighlighter,
    'markdown',
    '# Title\n\nText **bold** `code` [link](https://x.test)\n\n```ts\nconst x = 1;\n```',
  ],
  [
    'mermaid',
    mermaidHighlighter,
    'mermaid',
    'flowchart TD\n  A[Start] --> B{Decision}\n  B -->|Yes| C[Done]\n  %% note\n  subgraph Group\n    D -.-> E((Circle))\n  end',
  ],
];

describe('opt-in highlighter catalog', () => {
  it('covers every resolved language except plaintext', () => {
    const covered = new Set(allHighlighters.flatMap((highlighter) => highlighter.languages));
    const missing = getCodeLanguages().filter(
      (language) => language !== 'plaintext' && !covered.has(language),
    );
    expect(missing).toEqual([]);
  });

  it.each(SAMPLES)(
    '%s round-trips every source character',
    (_name, highlighter, language, code) => {
      const lines = highlighter.tokenize(code, language);
      expect(text(lines)).toBe(code);
      expect(lines.length).toBe(code.split('\n').length);
    },
  );

  it('highlights JSX tags, attributes and expressions', () => {
    const lines = jsxHighlighter.tokenize(
      'const view = <div className="card">{name}</div>;',
      'jsx',
    );

    expect(text(lines)).toBe('const view = <div className="card">{name}</div>;');
    expect(tokens(lines).some((token) => token.type === 'tag' && token.value === 'div')).toBe(true);
    expect(
      tokens(lines).some((token) => token.type === 'attribute' && token.value === 'className'),
    ).toBe(true);
    expect(tokens(lines).some((token) => token.type === 'string' && token.value === '"card"')).toBe(
      true,
    );
    expect(tokens(lines).some((token) => token.type === 'keyword' && token.value === 'const')).toBe(
      true,
    );
  });

  it('routes nested JSX inside expressions', () => {
    const code = 'const view = <ul>{items.map((item) => <li>{item}</li>)}</ul>;';
    const lines = jsxHighlighter.tokenize(code, 'jsx');

    expect(text(lines)).toBe(code);
    expect(
      tokens(lines)
        .filter((token) => token.type === 'tag')
        .map((token) => token.value),
    ).toEqual(['ul', 'li', 'li', 'ul']);
    expect(tokens(lines).some((token) => token.type === 'function' && token.value === 'map')).toBe(
      true,
    );
  });

  it('highlights TSX tags and expressions', () => {
    const code = 'const view: JSX.Element = <User name={user.name} active />;';
    const lines = tsxHighlighter.tokenize(code, 'tsx');

    expect(text(lines)).toBe(code);
    expect(tokens(lines).some((token) => token.type === 'tag' && token.value === 'User')).toBe(
      true,
    );
    expect(
      tokens(lines).some((token) => token.type === 'attribute' && token.value === 'active'),
    ).toBe(true);
  });

  it('starts JSX after return and throw keywords', () => {
    const code = 'function f() { return <div>{name}</div>; }';
    const lines = tsxHighlighter.tokenize(code, 'tsx');

    expect(text(lines)).toBe(code);
    expect(
      tokens(lines)
        .filter((token) => token.type === 'tag')
        .map((token) => token.value),
    ).toEqual(['div', 'div']);
  });

  it('highlights systems keywords, types and directives', () => {
    const rust = rustHighlighter.tokenize('fn main() -> i32 { 0 }', 'rust');
    expect(tokens(rust).some((token) => token.type === 'keyword' && token.value === 'fn')).toBe(
      true,
    );
    expect(tokens(rust).some((token) => token.type === 'type' && token.value === 'i32')).toBe(true);

    const c = cHighlighter.tokenize('#include <stdio.h>\nint main(void) {}', 'c');
    expect(
      tokens(c).some((token) => token.type === 'meta' && token.value.startsWith('#include')),
    ).toBe(true);
    expect(tokens(c).some((token) => token.type === 'type' && token.value === 'int')).toBe(true);

    const java = javaHighlighter.tokenize('@Override\nclass Demo {}', 'java');
    expect(tokens(java).some((token) => token.type === 'meta' && token.value === '@Override')).toBe(
      true,
    );
  });

  it('highlights scripting keywords, decorators and variables', () => {
    const python = pythonHighlighter.tokenize('@cache\ndef greet():\n  return True', 'python');
    expect(tokens(python).some((token) => token.type === 'meta' && token.value === '@cache')).toBe(
      true,
    );
    expect(
      tokens(python).some((token) => token.type === 'constant' && token.value === 'True'),
    ).toBe(true);

    const php = phpHighlighter.tokenize('<?php function greet($name) {}', 'php');
    expect(tokens(php).some((token) => token.type === 'variable' && token.value === '$name')).toBe(
      true,
    );
  });

  it('keeps multiline Lua block comments opaque', () => {
    const lines = luaHighlighter.tokenize('--[[\nbody\n]]\nlocal value = 1', 'lua');

    expect(text(lines)).toBe('--[[\nbody\n]]\nlocal value = 1');
    expect(
      tokens(lines).some((token) => token.type === 'comment' && token.value.includes('body')),
    ).toBe(true);
    expect(tokens(lines).some((token) => token.type === 'keyword' && token.value === 'local')).toBe(
      true,
    );
  });

  it('does not treat backslashes as escapes in Kotlin raw strings', () => {
    const code = 'val s = """x\\"""\nval t = 1';
    const lines = kotlinHighlighter.tokenize(code, 'kotlin');

    expect(text(lines)).toBe(code);
    expect(tokens(lines).some((token) => token.type === 'string' && token.value === 'x\\')).toBe(
      true,
    );
    expect(
      tokens(lines).some((token) => token.type === 'punctuation' && token.value === '"""'),
    ).toBe(true);
    expect(tokens(lines).some((token) => token.type === 'keyword' && token.value === 'val')).toBe(
      true,
    );
  });

  it('highlights structured keys, sections and values', () => {
    const yaml = yamlHighlighter.tokenize('name: demo\nflag: true', 'yaml');
    expect(tokens(yaml).some((token) => token.type === 'property' && token.value === 'name')).toBe(
      true,
    );
    expect(tokens(yaml).some((token) => token.type === 'constant' && token.value === 'true')).toBe(
      true,
    );

    const toml = tomlHighlighter.tokenize('[package]\nname = "demo"', 'toml');
    expect(
      tokens(toml).some((token) => token.type === 'property' && token.value === 'package'),
    ).toBe(true);

    const ini = iniHighlighter.tokenize('[section]\nkey=value', 'ini');
    expect(tokens(ini).some((token) => token.type === 'tag' && token.value === '[section]')).toBe(
      true,
    );

    const http = httpHighlighter.tokenize('GET /api HTTP/1.1\nHost: example.com', 'http');
    expect(tokens(http).some((token) => token.type === 'keyword' && token.value === 'GET')).toBe(
      true,
    );
    expect(tokens(http).some((token) => token.type === 'property' && token.value === 'Host')).toBe(
      true,
    );
  });

  it('highlights build files and markup documents', () => {
    const makefile = makefileHighlighter.tokenize('build:\n\techo $(NAME)', 'makefile');
    expect(tokens(makefile).some((token) => token.type === 'tag' && token.value === 'build')).toBe(
      true,
    );
    expect(
      tokens(makefile).some((token) => token.type === 'variable' && token.value === '$(NAME)'),
    ).toBe(true);

    const dockerfile = dockerfileHighlighter.tokenize('FROM node:20\nRUN echo $HOME', 'dockerfile');
    expect(
      tokens(dockerfile).some((token) => token.type === 'keyword' && token.value === 'FROM'),
    ).toBe(true);
    expect(
      tokens(dockerfile).some((token) => token.type === 'variable' && token.value === '$HOME'),
    ).toBe(true);

    const markdown = markdownHighlighter.tokenize('# Title\n\n**bold** `code`', 'markdown');
    expect(tokens(markdown).some((token) => token.type === 'keyword' && token.value === '#')).toBe(
      true,
    );
    expect(
      tokens(markdown).some((token) => token.type === 'type' && token.value === '**bold**'),
    ).toBe(true);
    expect(
      tokens(markdown).some((token) => token.type === 'string' && token.value === '`code`'),
    ).toBe(true);
  });

  it('marks declared and PascalCase type names', () => {
    const lines = tsxHighlighter.tokenize(
      'interface User { name: string; }\nconst user: User = { name: "Ada" };',
      'tsx',
    );

    expect(
      tokens(lines).filter((token) => token.type === 'type' && token.value === 'User'),
    ).toHaveLength(2);
    expect(tokens(lines).some((token) => token.type === 'type' && token.value === 'string')).toBe(
      true,
    );
  });

  it('emits string and code regions for interpolated literals', () => {
    const code = 'const s = `a ${b + `${c}`} d`;';
    const regions = interpolationRegions(code, {
      language: 'custom',
      patterns: [
        {
          open: '`',
          close: '`',
          multiline: true,
          escape: true,
          interpolations: [{ open: '${', close: '}' }],
        },
      ],
    });

    expect(regions.map((region) => region.token ?? region.language)).toEqual([
      'punctuation',
      'string',
      'operator',
      'custom',
      'operator',
      'string',
      'punctuation',
    ]);
    expect(code.slice(regions[0]!.start, regions[regions.length - 1]!.end)).toBe(
      '`a ${b + `${c}`} d`',
    );
    expect(
      regions
        .filter((region) => region.language === 'custom')
        .map((region) => code.slice(region.start, region.end)),
    ).toEqual(['b + `${c}`']);
  });

  it.each([
    ['python', pythonHighlighter, 'python', 's = f"Hello {user.name}"', '{', 'user'],
    ['csharp', csharpHighlighter, 'csharp', 'var s = $"Hello {user.Name}";', '{', 'user'],
    ['kotlin', kotlinHighlighter, 'kotlin', 'val s = "Hello ${user.name}"', '${', 'user'],
    ['swift', swiftHighlighter, 'swift', 'let s = "Hello \\(user.name)"', '\\(', 'user'],
    ['ruby', rubyHighlighter, 'ruby', 's = "Hello #{user.name}"', '#{', 'user'],
    ['php', phpHighlighter, 'php', '$s = "Hello {$user->name}";', '{$', 'user'],
    ['scss', scssHighlighter, 'scss', 'a { content: "x #{$value}"; }', '#{', '$value'],
  ] as Array<[string, CodeHighlighter, string, string, string, string]>)(
    'highlights %s interpolations',
    (_name, highlighter, language, code, marker, value) => {
      const lines = highlighter.tokenize(code, language);
      const all = tokens(lines);

      expect(text(lines)).toBe(code);
      expect(all.some((token) => token.type === 'operator' && token.value === marker)).toBe(true);
      expect(all.some((token) => token.type === 'string')).toBe(true);
      expect(all.some((token) => token.value === value)).toBe(true);
    },
  );

  it('treats doubled braces and mixed-case f-string prefixes as literals', () => {
    const escaped = pythonHighlighter.tokenize('s = f"{{literal}} {x}"', 'python');
    const literal = escaped.flat().find((token) => token.value.includes('literal'));

    expect(literal?.type).toBe('string');
    expect(
      escaped.flat().filter((token) => token.type === 'operator' && token.value === '{'),
    ).toHaveLength(1);

    for (const prefix of ['Rf', 'rF', 'FR', 'Fr', 'fR']) {
      const lines = pythonHighlighter.tokenize(`s = ${prefix}"{x}"`, 'python');
      const all = lines.flat();

      expect(text(lines)).toBe(`s = ${prefix}"{x}"`);
      expect(all.some((token) => token.type === 'operator' && token.value === '{')).toBe(true);
      expect(all.some((token) => token.type === 'type' && token.value === prefix)).toBe(false);
    }
  });

  it('highlights shell string interpolation and arithmetic', () => {
    const lines = shellHighlighter.tokenize('echo "${NAME} $((1 + (2)))"', 'shell');
    const all = tokens(lines);

    expect(text(lines)).toBe('echo "${NAME} $((1 + (2)))"');
    expect(all.some((token) => token.type === 'operator' && token.value === '${')).toBe(true);
    expect(all.some((token) => token.type === 'operator' && token.value === '$((')).toBe(true);
  });

  it('highlights simple variables in shell, PHP, Kotlin and Ruby strings', () => {
    const shell = tokens(shellHighlighter.tokenize('echo "$NAME"', 'shell'));
    expect(shell.some((token) => token.type === 'variable' && token.value === '$NAME')).toBe(true);

    const php = tokens(phpHighlighter.tokenize('<?php $s = "hi $name";', 'php'));
    expect(php.some((token) => token.type === 'variable' && token.value === '$name')).toBe(true);

    const kotlin = tokens(kotlinHighlighter.tokenize('val s = "hi $name"', 'kotlin'));
    expect(kotlin.some((token) => token.type === 'variable' && token.value === '$name')).toBe(true);

    const ruby = tokens(rubyHighlighter.tokenize('s = "hi $name"', 'ruby'));
    expect(ruby.some((token) => token.type === 'variable' && token.value === '$name')).toBe(true);
  });

  it('recognizes Python F-strings, Ruby def and C# escaped braces', () => {
    const python = tokens(pythonHighlighter.tokenize('s = F"hi {name}"', 'python'));
    expect(python.some((token) => token.type === 'operator' && token.value === '{')).toBe(true);
    expect(python.some((token) => token.value === 'name')).toBe(true);

    const ruby = tokens(rubyHighlighter.tokenize('def greet; end', 'ruby'));
    expect(ruby.some((token) => token.type === 'function' && token.value === 'greet')).toBe(true);

    const csharp = csharpHighlighter.tokenize('var s = $"{{name}} {value}";', 'csharp');
    expect(text(csharp)).toBe('var s = $"{{name}} {value}";');
    expect(tokens(csharp).some((token) => token.type === 'operator' && token.value === '{')).toBe(
      true,
    );
  });

  it('delegates script and style bodies in HTML, Vue and Astro', () => {
    const html = tokens(
      htmlHighlighter.tokenize(
        '<script>const n = 1; // note</script>\n<style>.a { color: red; }</style>',
        'html',
      ),
    );
    expect(html.some((token) => token.type === 'keyword' && token.value === 'const')).toBe(true);
    expect(html.some((token) => token.type === 'comment' && token.value === '// note')).toBe(true);
    expect(html.some((token) => token.type === 'property' && token.value === 'color')).toBe(true);

    const vue = tokens(
      vueHighlighter.tokenize(
        '<script lang="ts">const n: number = 1;</script>\n<p>{{ user.name }}</p>',
        'vue',
      ),
    );
    expect(vue.some((token) => token.type === 'type' && token.value === 'number')).toBe(true);
    expect(vue.some((token) => token.type === 'property' && token.value === 'name')).toBe(true);

    const astro = tokens(
      astroHighlighter.tokenize('---\nconst n = 1;\n---\n<p>{user.name}</p>', 'astro'),
    );
    expect(astro.some((token) => token.type === 'keyword' && token.value === 'const')).toBe(true);
    expect(astro.some((token) => token.type === 'number' && token.value === '1')).toBe(true);
    expect(astro.some((token) => token.type === 'property' && token.value === 'name')).toBe(true);
  });

  it('delegates Markdown fenced code to the registered highlighter', () => {
    const dispose = registerCodeHighlighter(typescriptHighlighter);
    try {
      const lines = markdownHighlighter.tokenize(
        '# T\n\n```ts\nconst n = 1; // note\n```',
        'markdown',
      );
      const all = tokens(lines);

      expect(text(lines)).toBe('# T\n\n```ts\nconst n = 1; // note\n```');
      expect(all.some((token) => token.type === 'keyword' && token.value === 'const')).toBe(true);
      expect(all.some((token) => token.type === 'comment' && token.value === '// note')).toBe(true);
    } finally {
      dispose();
    }
  });
});
