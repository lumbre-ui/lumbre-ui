# Lumbre UI

[![CI](https://github.com/lumbre-ui/lumbre-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/lumbre-ui/lumbre-ui/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@lumbre-ui/components?label=npm)](https://www.npmjs.com/package/@lumbre-ui/components)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![GitHub Sponsors](https://img.shields.io/badge/Sponsor-GitHub%20Sponsors-ea4aaa?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/janitochvvll2311)

Conjunto propio de Web Components basados en [Lit](https://lit.dev).

**Estado:** `0.2.0` publicado en npm con OIDC y provenance y repositorio público. Los 86 componentes tienen el DoD manual cerrado y la documentación integrada en `/docs`; antes de `1.0.0` quedan la validación con apps piloto, la revisión nativa del catálogo español y la congelación de API. `lm-combobox` se descartó a favor de `lm-select` o de la composición `lm-input` + `lm-popover` + `lm-list`. `main` está protegida y CI, Dependabot, secret scanning y CodeQL están activos.

- Paquetes previstos: `@lumbre-ui/*`
- Homepage: [lumbre-ui.github.io/lumbre-ui](https://lumbre-ui.github.io/lumbre-ui/)
- Etiquetas: `<lm-*>`
- Toolchain: Bun + Lit + TypeScript
- Plan completo: [PLAN.md](./PLAN.md)
- Decisiones: [PLAN.md §15](./PLAN.md#15-decisiones-de-diseño-y-proceso)
- Contratos y ADRs: [docs](./docs/README.md)
- Dirección visual: [docs/visual-direction.md](./docs/visual-direction.md)
- Contribución: [CONTRIBUTING.md](./CONTRIBUTING.md)
- Seguridad: [SECURITY.md](./SECURITY.md)

## Instalación

Con Bun:

```bash
bun add @lumbre-ui/components @lumbre-ui/tokens
```

Con npm:

```bash
npm install @lumbre-ui/components @lumbre-ui/tokens
```

```ts
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/components/button';
```

Cada componente tiene su propio entry point (`@lumbre-ui/components/button`,
`@lumbre-ui/components/dialog`, …) para mantener el bundle pequeño. Los
paquetes se publican en lockstep bajo `@lumbre-ui/*`.

## Desarrollo

```bash
bun install
bun run dev          # unified site on 0.0.0.0:5179
bun run test         # unit tests
bun run test:browser # Chromium + Firefox + WebKit + axe
bun run build
```

El proceso de release está en [docs/release.md](./docs/release.md).

The site is served at `http://0.0.0.0:5179`. It exposes `/` as the landing index and `/docs` for guides, component pages, recipes, ADRs and the generated API reference. Each component page includes its live default example and embedded configuration playground. The standalone `/playground` route has been retired; the playground lives inside the documentation pages.

Site HMR is disabled by default: mobile browsers suspend the page while the native file picker is open, and reconnecting HMR can reload it when the user returns. Use `bun run --cwd apps/site dev:hmr` when hot reload is needed on desktop.

## Paquetes

- `@lumbre-ui/tokens` — tokens DTCG, `tokens.css`, `base.css`, `tokens.js` y `tokens.d.ts`.
- `@lumbre-ui/core` — `LumbreElement`, `defineElement`, `emit` y `ViewportController`.
- `@lumbre-ui/router` — `RouterController` sobre `URLPattern`, con polyfill condicional y navegación SPA.
- `@lumbre-ui/components` — componentes publicados; incluye `lm-accordion`, `lm-alert`, `lm-badge`, `lm-bitmap-editor`, `lm-breadcrumb`, `lm-breadcrumb-item`, `lm-button`, `lm-calendar`, `lm-card`, `lm-chart`, `lm-checkbox`, `lm-code`, `lm-code-editor`, `lm-color-picker`, `lm-color-swatch`, `lm-column`, `lm-console`, `lm-date-picker`, `lm-date-range-picker`, `lm-details`, `lm-dialog`, `lm-divider`, `lm-drawer`, `lm-dropzone`, `lm-editor`, `lm-empty-state`, `lm-field`, `lm-file-icon`, `lm-file-picker`, `lm-file-preview`, `lm-flag`, `lm-form`, `lm-format-bytes`, `lm-format-date`, `lm-format-number`, `lm-format-phone`, `lm-grid`, `lm-icon`, `lm-image-editor`, `lm-image-preview`, `lm-input`, `lm-keyboard`, `lm-keyboard-key`, `lm-list`, `lm-map`, `lm-markdown`, `lm-media-player`, `lm-menu`, `lm-menu-item`, `lm-option`, `lm-page-grid`, `lm-pagination`, `lm-panel`, `lm-panel-group`, `lm-panel-zone`, `lm-phone-input`, `lm-popover`, `lm-progress`, `lm-prompt`, `lm-radio`, `lm-radio-group`, `lm-relative-time`, `lm-row`, `lm-scrollbar`, `lm-select`, `lm-skeleton`, `lm-slider`, `lm-sparkline`, `lm-spinner`, `lm-svg-editor`, `lm-switch`, `lm-tab`, `lm-table`, `lm-tabs`, `lm-terminal`, `lm-textarea`, `lm-time-list`, `lm-time-picker`, `lm-timezone-list`, `lm-timezone-picker`, `lm-toast`, `lm-tooltip`, `lm-tree`, `lm-tree-item`, `lm-vector-editor`, `lm-window`.
- `@lumbre-ui/react` — wrappers React generados desde el Custom Elements Manifest, con props tipadas y eventos `onLm*`.
- `@lumbre-ui/vue` — wrappers Vue generados desde el Custom Elements Manifest, con slots nativos y eventos `@lm-*`.

## Patrocinio

Lumbre UI se desarrolla en abierto y se mantiene con una gate de CI completo,
pruebas de accesibilidad y releases en lockstep. Si tu equipo lo usa en
producción o quieres apoyar el mantenimiento continuo, la accesibilidad y las
próximas releases, puedes patrocinar el proyecto en
[GitHub Sponsors](https://github.com/sponsors/janitochvvll2311).

[![Patrocinar Lumbre UI](https://img.shields.io/badge/Patrocinar-GitHub%20Sponsors-ea4aaa?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/janitochvvll2311)

## Licencia

MIT. Ver [LICENSE](./LICENSE).
