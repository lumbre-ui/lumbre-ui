import { execSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const MANIFEST = 'packages/components/custom-elements.json';
const SORTED_ARRAYS = new Set([
  'modules',
  'declarations',
  'exports',
  'members',
  'attributes',
  'cssProperties',
  'cssParts',
  'slots',
  'events',
]);

function keyOf(value) {
  if (!value || typeof value !== 'object') return String(value);
  if (value.path) return value.path;
  if (value.kind && value.name) {
    const declaration = value.declaration
      ? `${value.declaration.module ?? ''}:${value.declaration.name ?? ''}`
      : '';
    return `${value.kind}:${value.name}:${declaration}`;
  }
  return value.name ?? JSON.stringify(value);
}

function normalize(value, parentKey) {
  if (Array.isArray(value)) {
    const items = value.map((item) => normalize(item, parentKey));
    if (SORTED_ARRAYS.has(parentKey)) {
      items.sort((a, b) => keyOf(a).localeCompare(keyOf(b)));
    }
    return items;
  }

  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      value[key] = normalize(value[key], key);
    }
  }

  return value;
}

const committed = JSON.parse(
  execSync(`git show HEAD:${MANIFEST}`, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: 16 * 1024 * 1024,
  }),
);
const generated = JSON.parse(await readFile(MANIFEST, 'utf8'));

const expected = JSON.stringify(normalize(committed));
const actual = JSON.stringify(normalize(generated));

if (expected !== actual) {
  let index = 0;
  while (index < expected.length && expected[index] === actual[index]) index += 1;
  globalThis.console.error(`expected: ${expected.slice(Math.max(0, index - 300), index + 500)}`);
  globalThis.console.error(`actual:   ${actual.slice(Math.max(0, index - 300), index + 500)}`);
  globalThis.console.error(
    `${MANIFEST} is out of date. Run "bun run build:cem" and commit the regenerated manifest.`,
  );
  globalThis.process.exit(1);
}

globalThis.console.log(`${MANIFEST} is up to date.`);
