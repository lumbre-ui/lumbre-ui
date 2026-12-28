// Shared sample payloads for the code, editors and markdown demos.
export const CODE_SAMPLES = {
  typescript: {
    name: 'main.ts',
    code: [
      'interface User {',
      '  name: string;',
      '  active?: boolean;',
      '}',
      '',
      'export function greet(user: User): string {',
      '  return `Hello ${user.name}`;',
      '}',
    ].join('\n'),
  },
  javascript: {
    name: 'app.js',
    code: [
      'const items = [1, 2, 3];',
      'const doubled = items.map((value) => value * 2);',
      '// Log the result',
      'console.log(doubled);',
    ].join('\n'),
  },
  jsx: {
    name: 'App.jsx',
    code: [
      'export function App({ items }) {',
      '  return (',
      '    <ul className="list">',
      '      {items.map((item) => <li key={item}>{item}</li>)}',
      '    </ul>',
      '  );',
      '}',
    ].join('\n'),
  },
  tsx: {
    name: 'App.tsx',
    code: [
      'interface Props {',
      '  name: string;',
      '}',
      '',
      'export function App({ name }: Props) {',
      '  return <h1 className="title">Hello {name}</h1>;',
      '}',
    ].join('\n'),
  },
  json: {
    name: 'package.json',
    code: ['{', '  "name": "lumbre-ui",', '  "private": true,', '  "version": "0.1.1"', '}'].join(
      '\n',
    ),
  },
  css: {
    name: 'styles.css',
    code: [
      ':root {',
      '  --accent: #4666e0;',
      '}',
      '',
      '.button:hover {',
      '  color: var(--accent);',
      '  padding: 0.5rem;',
      '}',
    ].join('\n'),
  },
  completion: {
    name: 'suggestions.ts',
    code: [
      '// Type "co" or press Ctrl/Cmd+Space to open suggestions.',
      '// Document symbols are listed before provider keywords.',
      'const counter = 0;',
      'const count = counter + 1;',
      '',
      'co',
    ].join('\n'),
  },
  broken: {
    name: 'broken.ts',
    code: [
      '// Diagnostics demo: the array and object are not closed.',
      'const settings = {',
      '  name: "Lumbre",',
      '  items: [1, 2, 3,',
    ].join('\n'),
  },
  treeSitter: {
    name: 'parser.js',
    code: [
      '// Tree-sitter demo: diagnostics and document symbols come from the opt-in parser.',
      'const settings = {',
      '  name: "Lumbre",',
      '  items: [1, 2, 3,',
    ].join('\n'),
  },
  embedded: {
    name: 'embedded.html',
    code: [
      '<main>',
      '  <style>a { color: red;</style>',
      '  <script>const value = (1;</script>',
      '</main>',
    ].join('\n'),
  },
  jsxBroken: {
    name: 'broken.jsx',
    code: ['export function View({ name }) {', '  return <div><span>{name}</div>;', '}'].join('\n'),
  },
  html: {
    name: 'index.html',
    code: [
      '<main class="page">',
      '  <h1>Lumbre UI</h1>',
      '  <p>Web components for the panel.</p>',
      '</main>',
    ].join('\n'),
  },
  lit: {
    name: 'greeting.lit',
    code: [
      'class Greeting extends LitElement {',
      '  static styles = css`',
      '    :host { display: block; }',
      '  `;',
      '',
      '  render() {',
      '    return html`<p>Hello ${this.name}</p>`;',
      '  }',
      '}',
    ].join('\n'),
  },
  shell: {
    name: 'deploy.sh',
    code: ['#!/bin/sh', 'NAME="lumbre"', 'if [ -n "$NAME" ]; then', '  echo $NAME', 'fi'].join(
      '\n',
    ),
  },
  sql: {
    name: 'query.sql',
    code: ['SELECT name, age', 'FROM users', 'WHERE active = true AND age > 21;'].join('\n'),
  },
  diff: {
    name: 'change.diff',
    code: ['@@ -1 +1 @@', '-const answer = 41;', '+const answer = 42;'].join('\n'),
  },
  python: {
    name: 'main.py',
    code: [
      '@dataclass',
      'class User:',
      '    name: str',
      '',
      '    def greet(self) -> str:',
      '        return f"Hello {self.name}"',
    ].join('\n'),
  },
  rust: {
    name: 'main.rs',
    code: [
      'fn main() {',
      '    let value: i32 = 42;',
      '    let text = r#"raw { value }"#;',
      '    println!("{text}: {value}");',
      '}',
    ].join('\n'),
  },
  yaml: {
    name: 'config.yaml',
    code: [
      'name: lumbre',
      'items:',
      '  - one',
      '  - two',
      'script: |',
      '  echo "hello"',
      'enabled: true',
    ].join('\n'),
  },
  markdown: {
    name: 'README.md',
    code: [
      '# Lumbre UI',
      '',
      'A **small** component library with `lm-code`.',
      '',
      '```ts',
      'const answer = 42;',
      '```',
    ].join('\n'),
  },
  graphql: {
    name: 'schema.graphql',
    code: ['query User($id: ID!) {', '  user(id: $id) {', '    name', '  }', '}'].join('\n'),
  },
  dockerfile: {
    name: 'Dockerfile',
    code: ['FROM node:20', 'WORKDIR /app', 'RUN echo $HOME', 'CMD ["node", "index.js"]'].join('\n'),
  },
  plaintext: {
    name: 'notes.txt',
    code: ['No highlighter is registered for this sample.', 'It stays readable as text.'].join(
      '\n',
    ),
  },
} as const;

export const MARKDOWN_SAMPLES = {
  readme: [
    '# Lumbre UI',
    '',
    'A **safe** Markdown preview with *semantic* output.',
    '',
    '> The parser is built in and DOM-free.',
    '',
    '- Headings',
    '- Lists',
    '- Links and images',
    '',
    '3. Ordered lists',
    '4. Keep their start number',
    '',
    '[Documentation](https://example.com "Lumbre")',
  ].join('\n'),
  code: [
    '## Fenced code',
    '',
    '```ts',
    'export function greet(name: string): string {',
    '  return `Hello ${name}`;',
    '}',
    '```',
    '',
    'Inline `code` and a [link](https://example.com).',
  ].join('\n'),
  safety: [
    '## Safety',
    '',
    'Raw HTML stays text: <script>alert(1)</script>.',
    '',
    '[Unsafe link](javascript:alert(1))',
    '',
    '![Unsafe image](data:image/png;base64,aaaa)',
  ].join('\n'),
  mermaid: [
    '## Mermaid flowchart',
    '',
    '```mermaid',
    'flowchart TD',
    '  A[Write] --> B{Review}',
    '  B -->|Approve| C[Publish]',
    '  B -->|Changes| A',
    '```',
  ].join('\n'),
} as const;
