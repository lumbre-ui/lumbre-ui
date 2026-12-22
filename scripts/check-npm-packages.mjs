#!/usr/bin/env node
/**
 * Verifies the published package boundary from a clean npm consumer project:
 * tarball contents, exports, ESM-only metadata, runtime imports, React/Vue SSR
 * wrappers, CSS/token resolution and strict TypeScript declarations.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const PACKAGES = ['tokens', 'core', 'router', 'components', 'react', 'vue'];

/** Optional engine adapters require peers that are intentionally not installed. */
const OPTIONAL_PEER_SUBPATHS = new Set([
  '@lumbre-ui/components/terminal/xterm',
  '@lumbre-ui/components/media-player/hls',
  '@lumbre-ui/components/media-player/dash',
  '@lumbre-ui/components/map/maplibre',
]);

const temp = mkdtempSync(join(tmpdir(), 'lumbre-npm-check-'));

/** Metadata problems are collected and reported together; never drop them on a hard failure. */
const failures = [];

function fail(message) {
  const accumulated = failures.length
    ? `\nAccumulated metadata failures:\n${failures.join('\n')}`
    : '';
  throw new Error(`${message}${accumulated}`);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? root,
    encoding: 'utf8',
    env: process.env,
    stdio: options.stdio ?? 'pipe',
  });
  if (result.status !== 0) {
    const stdout = result.stdout ? `\nstdout:\n${result.stdout}` : '';
    const stderr = result.stderr ? `\nstderr:\n${result.stderr}` : '';
    fail(`${command} ${args.join(' ')} failed (exit ${result.status}).${stdout}${stderr}`);
  }
  return result.stdout ?? '';
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function exportConditions(entry) {
  if (typeof entry === 'string') return [entry];
  if (entry && typeof entry === 'object') {
    return Object.values(entry).flatMap((value) => exportConditions(value));
  }
  return [];
}

function publicSubpath(pkg, subpath) {
  return subpath === '.' ? `@lumbre-ui/${pkg}` : `@lumbre-ui/${pkg}/${subpath.slice(2)}`;
}

try {
  const packDir = join(temp, 'pack');
  mkdirSync(packDir, { recursive: true });

  const workspaceVersions = new Map();
  for (const pkg of PACKAGES) {
    const manifest = readJson(join(root, 'packages', pkg, 'package.json'));
    workspaceVersions.set(pkg, manifest.version);
    run('bun', ['pm', 'pack', '--destination', packDir], {
      cwd: join(root, 'packages', pkg),
    });
  }

  const versions = new Set(workspaceVersions.values());
  if (versions.size !== 1) {
    failures.push(`Packages are not in lockstep: ${[...versions].join(', ')}`);
  }
  // A non-lockstep workspace has no single version to build tarball paths from,
  // so stop here and surface the real cause instead of a later `Missing tarball`.
  if (failures.length) fail('Package version checks failed.');
  const version = [...versions][0];

  const tarballs = [];
  const extracted = new Map();
  for (const pkg of PACKAGES) {
    const tgz = join(packDir, `lumbre-ui-${pkg}-${version}.tgz`);
    if (!existsSync(tgz)) fail(`Missing tarball ${tgz}`);
    tarballs.push(tgz);

    const destination = join(temp, 'extracted', pkg);
    mkdirSync(destination, { recursive: true });
    run('tar', ['-xzf', tgz, '-C', destination]);
    const packageDir = join(destination, 'package');
    const manifest = readJson(join(packageDir, 'package.json'));

    if (manifest.name !== `@lumbre-ui/${pkg}`) {
      failures.push(`${pkg}: unexpected package name ${manifest.name}`);
    }
    if (manifest.version !== version) {
      failures.push(`${pkg}: version ${manifest.version}, expected ${version}`);
    }
    if (manifest.type !== 'module') {
      failures.push(`${pkg}: package must be ESM-only (type: module)`);
    }

    for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
      for (const [dependency, range] of Object.entries(manifest[field] ?? {})) {
        if (String(range).startsWith('workspace:')) {
          failures.push(`${pkg}: ${field}.${dependency} leaks ${range}`);
        }
      }
    }

    if (pkg === 'react' || pkg === 'vue') {
      const peer = manifest.peerDependencies?.['@lumbre-ui/components'];
      if (peer !== version) {
        failures.push(`${pkg}: @lumbre-ui/components peer is ${peer}, expected ${version}`);
      }
    }

    for (const [subpath, entry] of Object.entries(manifest.exports ?? {})) {
      if (typeof entry === 'object' && entry !== null) {
        if ('require' in entry) {
          failures.push(`${pkg}: export ${subpath} exposes a CommonJS require condition`);
        }
        if (typeof entry.import !== 'string') {
          failures.push(`${pkg}: export ${subpath} is missing an ESM import condition`);
        }
        if (typeof entry.types !== 'string') {
          failures.push(`${pkg}: export ${subpath} is missing a types condition`);
        }
      }
      if (subpath.includes('*')) continue;
      for (const target of exportConditions(entry)) {
        if (target.includes('*')) continue;
        const relative = target.replace(/^\.\//, '');
        if (!existsSync(join(packageDir, relative))) {
          failures.push(`${pkg}: export ${subpath} targets missing file ${target}`);
        }
      }
    }
    extracted.set(pkg, { manifest, packageDir });
  }

  // Install the tarballs into an isolated npm project outside the workspace.
  const consumerDir = join(temp, 'consumer');
  mkdirSync(consumerDir, { recursive: true });
  writeFileSync(
    join(consumerDir, 'package.json'),
    `${JSON.stringify({ name: 'lumbre-npm-consumer-check', private: true, type: 'module' }, null, 2)}\n`,
  );

  // Pin to the exact versions resolved by the workspace lockfile. Floating
  // ranges would let an upstream release turn this CI gate red without any
  // change in the repo, and the failure would be hard to attribute.
  const consumerDependencies = [
    'lit',
    'react',
    'react-dom',
    'vue',
    'happy-dom',
    '@types/react',
    '@types/react-dom',
  ].map((name) => {
    const installed = readJson(join(root, 'node_modules', name, 'package.json'));
    return `${name}@${installed.version}`;
  });

  run(
    'npm',
    [
      'install',
      '--no-audit',
      '--no-fund',
      '--ignore-scripts',
      '--no-package-lock',
      ...tarballs,
      ...consumerDependencies,
    ],
    { cwd: consumerDir },
  );

  const runtimeScript = `
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';

const WINDOW = new Window({ url: 'https://example.test/' });
for (const key of [
  'window', 'document', 'Document', 'customElements', 'HTMLElement', 'Element',
  'Node', 'ShadowRoot', 'DocumentFragment', 'Event', 'CustomEvent', 'CSSStyleSheet',
  'getComputedStyle', 'MutationObserver', 'ResizeObserver', 'requestAnimationFrame',
  'cancelAnimationFrame', 'Image', 'HTMLCanvasElement', 'HTMLMediaElement',
  'MediaQueryList', 'CSS',
]) {
  if (WINDOW[key] !== undefined) globalThis[key] = WINDOW[key];
}
globalThis.window = WINDOW;

const packages = ${JSON.stringify(PACKAGES)};
const optional = new Set(${JSON.stringify([...OPTIONAL_PEER_SUBPATHS])});
const problems = [];
let imported = 0;

for (const pkg of packages) {
  const manifest = JSON.parse(
    readFileSync(new URL('./node_modules/@lumbre-ui/' + pkg + '/package.json', import.meta.url), 'utf8'),
  );
  for (const [subpath, entry] of Object.entries(manifest.exports ?? {})) {
    if (subpath === './package.json' || subpath.includes('*')) continue;
    if (typeof entry === 'string' && entry.endsWith('.css')) continue;
    const specifier = subpath === '.' ? '@lumbre-ui/' + pkg : '@lumbre-ui/' + pkg + '/' + subpath.slice(2);
    if (optional.has(specifier)) continue;
    try {
      await import(specifier);
      imported++;
    } catch (error) {
      problems.push(specifier + ': ' + String(error?.message ?? error).split('\\n')[0]);
    }
  }
}

if (!customElements.get('lm-button')) problems.push('lm-button was not registered');
const tokensCss = fileURLToPath(import.meta.resolve('@lumbre-ui/tokens/tokens.css'));
const baseCss = fileURLToPath(import.meta.resolve('@lumbre-ui/tokens/base.css'));
if (!existsSync(tokensCss) || !readFileSync(tokensCss, 'utf8').includes('--lm-color-bg')) {
  problems.push('tokens.css export is missing or incomplete');
}
if (!existsSync(baseCss)) problems.push('base.css export is missing');

const React = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const { Button: ReactButton } = await import('@lumbre-ui/react/button');
const reactMarkup = renderToStaticMarkup(React.createElement(ReactButton, null, 'Save'));
if (!reactMarkup.includes('<lm-button')) problems.push('React wrapper SSR markup is missing');

const { createSSRApp, h } = await import('vue');
const { renderToString } = await import('vue/server-renderer');
const { Button: VueButton } = await import('@lumbre-ui/vue/button');
const vueMarkup = await renderToString(
  createSSRApp({ render: () => h(VueButton, null, { default: () => 'Save' }) }),
);
if (!vueMarkup.includes('<lm-button')) problems.push('Vue wrapper SSR markup is missing');

if (problems.length) {
  globalThis.console.error(problems.join('\\n'));
  process.exit(1);
}
globalThis.console.log('Consumer runtime check passed (' + imported + ' exports imported).');
`;
  writeFileSync(join(consumerDir, 'runtime.mjs'), runtimeScript);
  const runtime = spawnSync(process.execPath, [join(consumerDir, 'runtime.mjs')], {
    cwd: consumerDir,
    encoding: 'utf8',
  });
  if (runtime.status !== 0) {
    fail(`Consumer runtime check failed.\n${runtime.stdout ?? ''}${runtime.stderr ?? ''}`);
  }
  process.stdout.write(runtime.stdout ?? '');

  const typeImports = [];
  let importIndex = 0;
  for (const pkg of PACKAGES) {
    const { manifest } = extracted.get(pkg);
    for (const [subpath, entry] of Object.entries(manifest.exports ?? {})) {
      if (subpath === './package.json' || subpath.includes('*')) continue;
      const specifier = publicSubpath(pkg, subpath);
      if (OPTIONAL_PEER_SUBPATHS.has(specifier)) continue;
      if (typeof entry === 'string') continue; // CSS-only exports are covered at runtime.
      const name = `module${importIndex++}`;
      typeImports.push(`import * as ${name} from '${specifier}';`, `export { ${name} };`);
    }
  }
  writeFileSync(join(consumerDir, 'types.ts'), `${typeImports.join('\n')}\n`);

  const typeConfigs = [
    ['tsconfig.nodenext.json', { module: 'NodeNext', moduleResolution: 'NodeNext' }],
    ['tsconfig.bundler.json', { module: 'ESNext', moduleResolution: 'Bundler' }],
  ];
  for (const [file, moduleOptions] of typeConfigs) {
    writeFileSync(
      join(consumerDir, file),
      `${JSON.stringify(
        {
          compilerOptions: {
            target: 'ES2022',
            ...moduleOptions,
            strict: true,
            skipLibCheck: false,
            noEmit: true,
            lib: ['ES2022', 'DOM', 'DOM.Iterable'],
          },
          include: ['types.ts'],
        },
        null,
        2,
      )}\n`,
    );
    const compiled = spawnSync(
      process.execPath,
      [join(root, 'node_modules/typescript/bin/tsc'), '-p', join(consumerDir, file)],
      { cwd: consumerDir, encoding: 'utf8' },
    );
    if (compiled.status !== 0) {
      fail(
        `TypeScript consumer check failed (${file}).\n${compiled.stdout ?? ''}${compiled.stderr ?? ''}`,
      );
    }
  }
  globalThis.console.log(`Consumer TypeScript checks passed (${importIndex} export subpaths).`);

  if (failures.length) fail('Package metadata checks failed.');
  globalThis.console.log(`Package metadata checks passed for ${PACKAGES.join(', ')} (${version}).`);
} finally {
  if (process.env.LUMBRE_KEEP_TEMP === '1') {
    globalThis.console.log(`Kept temporary consumer at ${temp}`);
  } else {
    rmSync(temp, { recursive: true, force: true });
  }
}
