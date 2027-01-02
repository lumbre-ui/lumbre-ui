# Testing

Status: **normative**. Unit tests run in happy-dom; browser tests run in
Chromium, Firefox and WebKit through Vitest Browser Mode and Playwright.

## Test utilities

Shared helpers live in `test-utils/` and are imported through the `@test-utils/*`
alias. They are not published with the packages.

### axe

```ts
import { expectAxeClean } from '@test-utils/axe';

await expectAxeClean();
```

Runs axe against `document.body` (or a container) and fails with the formatted
violations.

### Viewport

```ts
import { resetViewport, setViewport } from '@test-utils/viewport';

setViewport('mobile'); // pins the documented data-viewport contract
// ...
resetViewport();
```

`setViewport(null)` is equivalent to `resetViewport()`. Browser tests must reset
the mode in `afterEach` so the inherited viewport contract does not leak between
tests.

## Conventions

- Unit tests cover controllers, geometry and pure helpers; browser tests cover
  layout, focus, keyboard, axe and adaptive presentation.
- Install the Playwright engines once with
  `bun x playwright install chromium firefox webkit`; CI installs them with
  `--with-deps`.
- Reset `document.body`, the color theme and the forced viewport after each test.
  `resetViewport()` clears both `data-viewport` and `data-viewport-mode`.
- Prefer the documented `data-viewport` contract over resizing the window.
- Cover the three viewport modes when a component changes layout or
  presentation; use a narrow container when testing container queries.
- Do not assert on screenshots or implementation DOM unless the test is about
  that contract.

## Commands

```bash
bun run test            # unit
bun run test:coverage   # unit + V8 coverage report and thresholds
bun run coverage:components # per-component coverage and unit test counts
bun run test:browser    # Chromium + Firefox + WebKit + axe
bun run size          # build + per-entry size budget
bun run typecheck
bun run lint
```

## Code coverage

Unit tests collect V8 coverage with `bun run test:coverage` (also run in CI).
Generated sources (`*.generated.ts`, `generated/`, icon and flag data) and test
files are excluded; all other TypeScript sources in `packages/*/src` and
`apps/site/src` are included. Reports are written to `coverage/unit/`
(`text-summary`, `json-summary`, `lcov` and `html`, all gitignored).

Global thresholds for statements, branches, functions and lines are enforced by
`vitest.config.ts` so a PR cannot lower the measured baseline (current baseline:
68.05% statements, 61.1% branches, 68.45% functions, 71.02% lines; floors set
1–2 points below at 67/60/67/70). `bun run coverage:components` reads `coverage/unit/coverage-summary.json` and
prints per-component coverage plus unit test counts for non-experimental
components (`Keep`/`Review` in `docs/component-catalog.md`); pass `--all` to
include experimental components. `node scripts/coverage-by-component.mjs --check`
fails while any non-experimental component is below 100% coverage or fewer than
5 unit tests. Browser tests provide behavioral, layout, keyboard, viewport and
axe coverage across Chromium, Firefox and WebKit; they do not publish an
instrumented coverage report.

## Viewport matrix

`VIEWPORTS` and `setViewport()`/`resetViewport()` drive the three modes without
resizing the window. `responsive.browser.test.ts` runs the matrix for adaptive
behaviour:

- select presentation (`popover` on desktop/tablet, `sheet` on mobile);
- page-grid columns (12/8/4);
- reflected `data-viewport`.

Add a row to that file when a component gains viewport-dependent behavior.

## SSR smoke test

`packages/components/src/ssr.test.ts` runs in a Node environment and renders
every public component with `@lit-labs/ssr`. It checks:

- declarative shadow DOM output for each tag;
- deterministic output when the same fixture is rendered twice;
- the select trigger renders on the server while the listbox surface stays
  client-only;
- the inherited `data-viewport` attributes survive the initial response;
- no render path touches `window` or `document`.

The smoke test catches browser globals in constructors, module scope and the
render path.

## Hydration tests

`packages/components/src/ssr-hydration.browser.test.ts` hydrates markup produced
by `@lit-labs/ssr`. Fixtures live in `test-utils/ssr-fixtures.ts`; their metadata
lives in `test-utils/ssr-fixture-manifest.ts` so the browser does not load the
SSR renderer. The Vite Node process renders them at `/__ssr-fixture` and the
browser only receives finished declarative-shadow-DOM HTML.

Every fixture is hydrated and checked for server-node identity and a stable
shadow-root child count. Component-specific tests cover initial form values,
focus preservation, client-only overlay surfaces, `lm-table` properties that a
framework must replay before hydration, and nested tree discovery after
hydration. The test runs when the browser supports `setHTMLUnsafe` and is
skipped otherwise.

## Pseudo-locale

`test-utils/pseudo-locale.ts` configures an `en-XA` test locale whose templates
wrap the Spanish catalog in expansion markers. The browser test in
`packages/components/src/pseudo-locale.browser.test.ts` renders representative
pickers, the dropzone and the spinner at mobile width and fails on horizontal
overflow.

## Size budget

`.size-limit.json` defines a brotli budget per published entry. Entries are
measured from `dist` with esbuild, with `lit` and `@lumbre-ui/core` external, so
the number reflects the component code that ships.

- `bun run size` builds the packages and runs the budget locally.
- CI runs `bun x size-limit` after the build and fails when an entry exceeds its
  limit.
- Budgets are even integer kilobytes (`2 kB`, `4 kB`, `8 kB`…), never
  fractional values, to leave headroom for routine changes.
- Raise a limit only with a justification in the PR; do not add entries without
  a budget.

## Package consumer check

`bun run test:packages` verifies the published package boundary rather than the
source aliases used by the rest of the suite. It packs all six packages, checks
tarball metadata and export targets, installs the tarballs in an isolated npm
project outside the workspace, imports every public non-optional subpath,
renders the React and Vue wrappers on the server, resolves the CSS token
exports, and typechecks every public declaration with both `NodeNext` and
`Bundler` resolution, `strict: true` and `skipLibCheck: false`.

The check also enforces the ESM-only contract: every package declares
`"type": "module"` and its `exports` provide `types` and `import` conditions
without a CommonJS `require` condition. CI and the Release workflow run this
check after the build and before publishing.
