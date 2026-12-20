import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const allowedHosts = ['lumbre.kolibsoftware.com', '.kolibsoftware.com'];
const hmrEnabled = process.env.LM_HMR === '1';

/** Resolves a workspace source file from the site. */
const source = (path: string): string =>
  fileURLToPath(new URL(`../../packages/${path}`, import.meta.url));

/**
 * The site consumes the packages through `package.json#exports`, which point
 * at `dist`: the production build validates the published artifacts. In dev we
 * alias to source instead, so edits are picked up without rebuilding any
 * package.
 */
function sourceAliases() {
  return [
    { find: '@lumbre-ui/core/i18n', replacement: source('core/src/i18n.ts') },
    { find: '@lumbre-ui/core/modal', replacement: source('core/src/modal.ts') },
    { find: '@lumbre-ui/core/phone', replacement: source('core/src/phone.ts') },
    { find: '@lumbre-ui/core/history', replacement: source('core/src/history.ts') },
    { find: '@lumbre-ui/core/repl', replacement: source('core/src/repl.ts') },
    { find: '@lumbre-ui/core/dnd', replacement: source('core/src/dnd.ts') },
    { find: '@lumbre-ui/core/kanban', replacement: source('core/src/kanban.ts') },
    { find: '@lumbre-ui/core', replacement: source('core/src/index.ts') },
    { find: '@lumbre-ui/router', replacement: source('router/src/index.ts') },
    {
      find: '@lumbre-ui/components/terminal/xterm',
      replacement: source('components/src/terminal/xterm.ts'),
    },
    {
      find: '@lumbre-ui/components/media-player/hls',
      replacement: source('components/src/media-player/hls.ts'),
    },
    {
      find: '@lumbre-ui/components/media-player/dash',
      replacement: source('components/src/media-player/dash.ts'),
    },
    {
      find: '@lumbre-ui/components/map/maplibre',
      replacement: source('components/src/map/maplibre.ts'),
    },
    {
      find: '@lumbre-ui/components/map/geocoding',
      replacement: source('components/src/map/geocoding.ts'),
    },
    {
      find: /^@lumbre-ui\/components\/(.+)$/,
      replacement: source('components/src/$1/index.ts'),
    },
    { find: '@lumbre-ui/components', replacement: source('components/src/index.ts') },
  ];
}

/**
 * The environment gateway fails on responses with `Cache-Control: immutable`.
 * Vite uses it for optimized dependencies, so downgrade it to `no-cache`.
 */
function noImmutableCache(): Plugin {
  return {
    name: 'lm-no-immutable-cache',
    configureServer(server) {
      server.middlewares.use((_req, res, next) => {
        const setHeader = res.setHeader.bind(res);
        res.setHeader = ((name: string, value: number | string | readonly string[]) => {
          if (
            name.toLowerCase() === 'cache-control' &&
            typeof value === 'string' &&
            value.includes('immutable')
          ) {
            return setHeader(name, 'no-cache');
          }
          return setHeader(name, value);
        }) as typeof res.setHeader;
        next();
      });
    },
  };
}

/**
 * Built component modules register their custom elements as a side effect.
 * Published package metadata can only name stable entry paths, while the
 * bundler may place the define call in hashed shared chunks; keep those
 * modules untree-shaken so lazy section chunks never drop the registration.
 */
function componentSideEffects(): Plugin {
  const component = /(?:packages\/components\/dist|node_modules\/@lumbre-ui\/components)\//;
  return {
    name: 'lm-component-side-effects',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved || !component.test(resolved.id)) return null;
      return { ...resolved, moduleSideEffects: 'no-treeshake' };
    },
  };
}

export default defineConfig(({ command }) => ({
  // GitHub Pages serves the site from /lumbre-ui/; local dev and preview use /.
  base: process.env.LM_SITE_BASE || '/',
  // The gateway also blocks /node_modules/*, so keep Vite's optimized
  // dependencies under a project-local path that the proxy allows.
  cacheDir: './vite-cache',
  plugins: [noImmutableCache(), componentSideEffects()],
  resolve: command === 'serve' ? { alias: sourceAliases() } : undefined,
  server: {
    host: '0.0.0.0',
    port: 5179,
    strictPort: true,
    allowedHosts,
    // Mobile browsers suspend the page while the native file picker is open.
    // On resume, the HMR client can trigger a full reload and discard the
    // selection. Keep HMR off by default; use `bun run dev:hmr` only on desktop.
    hmr: hmrEnabled,
  },
  preview: {
    host: '0.0.0.0',
    port: 5179,
    strictPort: true,
    allowedHosts,
  },
  build: {
    // Generated docs content and opt-in media/map vendors are lazy chunks that
    // intentionally exceed Vite's 500 kB default warning threshold.
    chunkSizeWarningLimit: 1600,
  },
}));
