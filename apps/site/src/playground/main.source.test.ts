import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SECTION_LOADERS } from './loaders.js';
import { schedulerEditorMarkup } from './scheduler-demo.js';

const root = resolve(process.cwd(), 'apps/site/src/playground');
const sectionsDirectory = resolve(root, 'sections');
const sectionFiles = readdirSync(sectionsDirectory).filter(
  (file) => file.endsWith('.ts') && !['samples.ts', 'shared.ts'].includes(file),
);
const sectionSources = new Map(
  sectionFiles.map((file) => [file, readFileSync(resolve(sectionsDirectory, file), 'utf8')]),
);
const loadersSource = readFileSync(resolve(root, 'loaders.ts'), 'utf8');
const siteMainSource = readFileSync(resolve(process.cwd(), 'apps/site/src/main.ts'), 'utf8');

function markupOf(source: string): string {
  const start = source.indexOf('const markup = `');
  const end = source.indexOf('\n`;', start);
  if (start < 0 || end < 0) throw new Error('Could not locate the section markup');
  return source
    .slice(start, end)
    .replace(/\$\{schedulerEditorMarkup\('([^']+)'\)\}/g, (_match, prefix: string) =>
      schedulerEditorMarkup(prefix),
    );
}

function idsOf(markup: string): string[] {
  return [...markup.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]!);
}

describe('playground sections', () => {
  it('gives every docs section module a lazy loader and keeps no orphaned standalone demos', () => {
    const modules = new Set(sectionFiles.map((file) => file.replace(/\.ts$/, '')));
    const loaderIds = Object.keys(SECTION_LOADERS);
    const missing = loaderIds.filter((id) => !modules.has(id));
    const orphaned = [...modules].filter((id) => !(id in SECTION_LOADERS));
    expect(missing).toEqual([]);
    expect(orphaned).toEqual([]);
    for (const id of loaderIds) {
      expect(loadersSource).toContain(`import('./sections/${id}.js')`);
    }
  });

  it('keeps component imports out of the loader', () => {
    expect(loadersSource).not.toContain('@lumbre-ui/components');
  });

  it('does not expose the retired standalone /playground route', () => {
    expect(siteMainSource).not.toContain('/playground');
    expect(siteMainSource).not.toContain('playground-app');
  });

  it('uses unique element ids inside each section', () => {
    for (const [file, source] of sectionSources) {
      const ids = idsOf(markupOf(source));
      const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
      expect({ file, duplicates }).toEqual({ file, duplicates: [] });
    }
  });

  it('queries only ids that exist in the same section', () => {
    for (const [file, source] of sectionSources) {
      const ids = new Set(idsOf(markupOf(source)));
      const queried = [...source.matchAll(/querySelector(?:<[^>]*>)?\('#([^']+)'\)/g)].map(
        (match) => match[1]!,
      );
      const missing = [...new Set(queried)].filter(
        (id) => !ids.has(id) && !['app', 'theme', 'viewport'].includes(id),
      );
      expect({ file, missing }).toEqual({ file, missing: [] });
    }
  });

  it('uses lm-select queries for lm-select elements', () => {
    for (const [file, source] of sectionSources) {
      const elements = new Map<string, string>();
      for (const match of markupOf(source).matchAll(/<([a-z][\w-]*)\b[^>]*\sid="([^"]+)"[^>]*>/g)) {
        elements.set(match[2]!, match[1]!);
      }
      const mismatches = [...source.matchAll(/querySelector<LmSelect>\('#([^']+)'\)/g)].flatMap(
        (match) => {
          const tag = elements.get(match[1]!);
          return tag && tag !== 'lm-select' ? [{ file, id: match[1], tag }] : [];
        },
      );
      expect(mismatches).toEqual([]);
    }
  });
});
