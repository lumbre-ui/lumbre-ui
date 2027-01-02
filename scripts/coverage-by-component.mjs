#!/usr/bin/env node
/**
 * Reports per-component unit coverage and unit test counts.
 *
 * Run `bun run test:coverage` first so coverage/unit/coverage-summary.json exists.
 * With --check, exits non-zero while any public component is below 100%
 * coverage or has fewer than 5 unit tests.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';

const root = process.cwd();
const summaryPath = join(root, 'coverage/unit/coverage-summary.json');
const cemPath = join(root, 'packages/components/custom-elements.json');
const catalogPath = join(root, 'docs/component-catalog.md');
const allComponents = process.argv.includes('--all');
const check = process.argv.includes('--check');

if (!existsSync(summaryPath)) {
  globalThis.console.error(
    'Missing coverage/unit/coverage-summary.json; run bun run test:coverage first.',
  );
  process.exit(1);
}

const summary = JSON.parse(readFileSync(summaryPath, 'utf8'));
const cem = JSON.parse(readFileSync(cemPath, 'utf8'));
const catalog = readFileSync(catalogPath, 'utf8');
const tagDirs = new Map();
for (const module of cem.modules ?? []) {
  const match = /packages\/components\/src\/([^/]+)\//.exec(module.path ?? '');
  if (!match) continue;
  for (const declaration of module.declarations ?? []) {
    if (declaration.tagName) tagDirs.set(declaration.tagName, match[1]);
  }
}

const metrics = ['statements', 'branches', 'functions', 'lines'];
const components = new Map();
if (allComponents) {
  for (const dir of new Set(tagDirs.values())) {
    components.set(dir, {
      dir,
      covered: Object.fromEntries(metrics.map((metric) => [metric, 0])),
      total: Object.fromEntries(metrics.map((metric) => [metric, 0])),
      tests: 0,
    });
  }
} else {
  for (const line of catalog.split('\n')) {
    if (!line.startsWith('| `lm-')) continue;
    const columns = line
      .trim()
      .replace(/^\||\|$/g, '')
      .split('|')
      .map((cell) => cell.trim());
    if (columns.length < 4 || !['Keep', 'Review'].includes(columns[3])) continue;
    const tag = columns[0].replace(/`/g, '');
    const dir = tagDirs.get(tag) ?? tag.slice(3);
    components.set(dir, {
      dir,
      covered: Object.fromEntries(metrics.map((metric) => [metric, 0])),
      total: Object.fromEntries(metrics.map((metric) => [metric, 0])),
      tests: 0,
    });
  }
}

for (const [filePath, entry] of Object.entries(summary)) {
  if (filePath === 'total') continue;
  const rel = filePath.startsWith(root) ? filePath.slice(root.length + 1) : filePath;
  const match = /packages\/components\/src\/([^/]+)\//.exec(rel);
  if (!match) continue;
  const component = components.get(match[1]);
  if (!component) continue;
  for (const metric of metrics) {
    component.covered[metric] += entry[metric]?.covered ?? 0;
    component.total[metric] += entry[metric]?.total ?? 0;
  }
}

for (const component of components.values()) {
  const dir = join(root, 'packages/components/src', component.dir);
  if (!existsSync(dir)) continue;
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.test.ts') || file.endsWith('.browser.test.ts')) continue;
    const source = readFileSync(join(dir, file), 'utf8');
    component.tests += (source.match(/\bit(?:\.each|\.fails)?\(/g) ?? []).length;
  }
}

const rows = [...components.values()]
  .map((component) => ({
    dir: component.dir,
    tests: component.tests,
    ...Object.fromEntries(
      metrics.map((metric) => [
        metric,
        component.total[metric] > 0
          ? (component.covered[metric] / component.total[metric]) * 100
          : 100,
      ]),
    ),
  }))
  .sort((a, b) => a.statements - b.statements || a.dir.localeCompare(b.dir));

const pad = (value, width) => String(value).padEnd(width);
const pct = (value) => `${value.toFixed(1)}%`;
globalThis.console.log(
  `${pad('Component', 24)} ${pad('Tests', 6)} ${pad('Stmts', 8)} ${pad('Branch', 8)} ${pad('Funcs', 8)} ${pad('Lines', 8)}`,
);
for (const row of rows) {
  globalThis.console.log(
    `${pad(row.dir, 24)} ${pad(row.tests, 6)} ${pad(pct(row.statements), 8)} ${pad(pct(row.branches), 8)} ${pad(pct(row.functions), 8)} ${pad(pct(row.lines), 8)}`,
  );
}

const failing = rows.filter((row) => row.tests < 5 || metrics.some((metric) => row[metric] < 100));
globalThis.console.log(
  `\n${rows.length} ${allComponents ? 'public' : 'non-experimental'} components; ${failing.length} below target (>=5 unit tests and 100% coverage).`,
);

if (check && failing.length > 0) {
  globalThis.console.error(`Target not met: ${failing.map((row) => row.dir).join(', ')}`);
  process.exit(1);
}
