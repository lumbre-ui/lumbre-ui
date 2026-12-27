import { describe, expect, it } from 'vitest';
import { getCodeLanguageLabel, getCodeLanguages, resolveCodeLanguage } from './language.js';

function file(name: string, type = ''): File {
  return new File([''], name, { type });
}

describe('resolveCodeLanguage', () => {
  it.each([
    ['ts', 'typescript'],
    ['TSX', 'tsx'],
    ['jsx', 'jsx'],
    ['javascript', 'javascript'],
    ['js', 'javascript'],
    ['sh', 'shell'],
    ['bash', 'shell'],
    ['yml', 'yaml'],
    ['c++', 'cpp'],
    ['c#', 'csharp'],
    ['patch', 'diff'],
    ['mmd', 'mermaid'],
    ['mermaid', 'mermaid'],
    ['plaintext', 'plaintext'],
  ])('resolves the explicit alias %s as %s', (language, expected) => {
    expect(resolveCodeLanguage({ language })).toBe(expected);
  });

  it('keeps an explicit unknown language so a custom highlighter can use it', () => {
    expect(resolveCodeLanguage({ language: 'Lumbre' })).toBe('lumbre');
  });

  it('gives the explicit language precedence over the file name', () => {
    expect(resolveCodeLanguage({ language: 'json', name: 'main.ts' })).toBe('json');
  });

  it.each([
    ['main.ts', 'typescript'],
    ['main.tsx', 'tsx'],
    ['main.jsx', 'jsx'],
    ['app.js', 'javascript'],
    ['package.json', 'json'],
    ['index.html', 'html'],
    ['App.vue', 'vue'],
    ['Page.astro', 'astro'],
    ['widget.lit', 'lit'],
    ['styles.scss', 'scss'],
    ['theme.css', 'css'],
    ['feed.xml', 'xml'],
    ['icon.svg', 'xml'],
    ['README.md', 'markdown'],
    ['flow.mmd', 'mermaid'],
    ['flow.mermaid', 'mermaid'],
    ['deploy.sh', 'shell'],
    ['schema.sql', 'sql'],
    ['Cargo.toml', 'toml'],
    ['notes.yaml', 'yaml'],
    ['fix.patch', 'diff'],
    ['Dockerfile', 'dockerfile'],
    ['Makefile', 'makefile'],
    ['.env', 'ini'],
    ['.gitignore', 'plaintext'],
    ['archive.tar.gz', 'plaintext'],
    ['README', 'plaintext'],
  ])('detects %s as %s from the name', (name, expected) => {
    expect(resolveCodeLanguage({ name })).toBe(expected);
  });

  it('uses the file metadata without reading the file', () => {
    expect(resolveCodeLanguage({ file: file('src/main.ts', 'text/plain') })).toBe('typescript');
  });

  it('prefers a known extension over a generic text/plain MIME type', () => {
    expect(resolveCodeLanguage({ name: 'main.ts', mimeType: 'text/plain' })).toBe('typescript');
  });

  it.each([
    ['text/typescript', 'typescript'],
    ['text/javascript; charset=utf-8', 'javascript'],
    ['application/ld+json', 'json'],
    ['application/vnd.api+json', 'json'],
    ['application/xhtml+xml', 'html'],
    ['image/svg+xml', 'xml'],
    ['text/x-sh', 'shell'],
    ['application/sql', 'sql'],
    ['application/yaml', 'yaml'],
    ['text/mermaid', 'mermaid'],
    ['text/x-mermaid', 'mermaid'],
    ['text/vnd.mermaid', 'mermaid'],
  ])('detects %s as %s from the MIME type', (mimeType, expected) => {
    expect(resolveCodeLanguage({ mimeType })).toBe(expected);
  });

  it('falls back to plaintext', () => {
    expect(resolveCodeLanguage()).toBe('plaintext');
    expect(resolveCodeLanguage({ name: 'unknown.zzz' })).toBe('plaintext');
  });
});

describe('code language labels', () => {
  it('labels canonical ids and aliases', () => {
    expect(getCodeLanguageLabel('typescript')).toBe('TypeScript');
    expect(getCodeLanguageLabel('ts')).toBe('TypeScript');
    expect(getCodeLanguageLabel('vue')).toBe('Vue');
    expect(getCodeLanguageLabel('astro')).toBe('Astro');
    expect(getCodeLanguageLabel('lit')).toBe('Lit');
    expect(getCodeLanguageLabel('mermaid')).toBe('Mermaid');
    expect(getCodeLanguageLabel('mmd')).toBe('Mermaid');
    expect(getCodeLanguageLabel('plaintext')).toBe('Plain text');
    expect(getCodeLanguageLabel('lumbre')).toBe('lumbre');
  });

  it('lists the known languages', () => {
    expect(getCodeLanguages()).toContain('typescript');
    expect(getCodeLanguages()).toContain('mermaid');
    expect(getCodeLanguages()).toContain('plaintext');
  });
});
