import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { version } from './docs/generated/version.js';

describe('documentation version badge', () => {
  it('matches the published components version', () => {
    const components = JSON.parse(
      readFileSync(resolve(process.cwd(), 'packages/components/package.json'), 'utf8'),
    ) as { version: string };
    expect(version).toBe(components.version);
  });
});
