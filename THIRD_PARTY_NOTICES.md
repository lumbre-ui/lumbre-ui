# Third-party notices

Lumbre UI does not bundle the following packages into the published `@lumbre-ui/*` tarballs. They are installed by the consumer or used as build-time dependencies. Bundled artwork and its notices live in the relevant package, including `packages/components/THIRD_PARTY_NOTICES.md`.

## Runtime dependencies

### Lit

- License: BSD-3-Clause
- Copyright: Google LLC
- Source: https://github.com/lit/lit

### @lit/localize

- License: BSD-3-Clause
- Copyright: Google LLC
- Source: https://github.com/lit/lit/tree/main/packages/localize

### @lit/react

- License: BSD-3-Clause
- Copyright: Google LLC
- Source: https://github.com/lit/react

### @lit-labs/vue-utils

- License: BSD-3-Clause
- Copyright: Google LLC
- Source: https://github.com/lit/lit/tree/main/packages/labs/vue-utils

### libphonenumber-js

- License: MIT
- Copyright: Catamphetamine and contributors
- Source: https://gitlab.com/catamphetamine/libphonenumber-js

### urlpattern-polyfill

- License: MIT
- Copyright: Kenji Yoshihiro and contributors
- Source: https://github.com/kenchris/urlpattern-polyfill

### flag-icons (country flag artwork)

- License: MIT
- Copyright: Panayiotis Lipiridis
- Source: https://github.com/lipis/flag-icons
- Notice: included in `packages/components/THIRD_PARTY_NOTICES.md`

## Bundled artwork

The icon set shipped with `@lumbre-ui/components` is original artwork authored for Lumbre UI. Its source files live in the repository under `packages/components/scripts/icons/` and are generated into the package by `bun run build:icons`.

## Optional peer dependencies

These packages are not bundled; applications install them only when using the matching opt-in subpath:

- `@xterm/xterm` and `@xterm/addon-fit` (MIT) — terminal adapter.
- `hls.js` (Apache-2.0) and `dashjs` (BSD-3-Clause) — streaming media adapters.
- `maplibre-gl` (BSD-3-Clause) — map adapter.
- `web-tree-sitter` (MIT) and its optional WASM grammars — opt-in code parser runtime under `@lumbre-ui/components/code/tree-sitter`.
