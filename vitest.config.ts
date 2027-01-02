import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: [
      {
        find: '@lumbre-ui/core/i18n',
        replacement: fileURLToPath(new URL('./packages/core/src/i18n.ts', import.meta.url)),
      },
      {
        find: '@lumbre-ui/core/modal',
        replacement: fileURLToPath(new URL('./packages/core/src/modal.ts', import.meta.url)),
      },
      {
        find: '@lumbre-ui/core/phone',
        replacement: fileURLToPath(new URL('./packages/core/src/phone.ts', import.meta.url)),
      },
      {
        find: '@lumbre-ui/core/history',
        replacement: fileURLToPath(new URL('./packages/core/src/history.ts', import.meta.url)),
      },
      {
        find: '@lumbre-ui/core/repl',
        replacement: fileURLToPath(new URL('./packages/core/src/repl.ts', import.meta.url)),
      },
      {
        find: '@lumbre-ui/core/dnd',
        replacement: fileURLToPath(new URL('./packages/core/src/dnd.ts', import.meta.url)),
      },
      {
        find: '@lumbre-ui/core/kanban',
        replacement: fileURLToPath(new URL('./packages/core/src/kanban.ts', import.meta.url)),
      },
      {
        find: '@lumbre-ui/core',
        replacement: fileURLToPath(new URL('./packages/core/src/index.ts', import.meta.url)),
      },
      {
        find: '@lumbre-ui/components/terminal/xterm',
        replacement: fileURLToPath(
          new URL('./packages/components/src/terminal/xterm.ts', import.meta.url),
        ),
      },
      {
        find: '@lumbre-ui/components/media-player/hls',
        replacement: fileURLToPath(
          new URL('./packages/components/src/media-player/hls.ts', import.meta.url),
        ),
      },
      {
        find: '@lumbre-ui/components/media-player/dash',
        replacement: fileURLToPath(
          new URL('./packages/components/src/media-player/dash.ts', import.meta.url),
        ),
      },
      {
        find: '@lumbre-ui/components/map/maplibre',
        replacement: fileURLToPath(
          new URL('./packages/components/src/map/maplibre.ts', import.meta.url),
        ),
      },
      {
        find: '@lumbre-ui/components/map/geocoding',
        replacement: fileURLToPath(
          new URL('./packages/components/src/map/geocoding.ts', import.meta.url),
        ),
      },
      {
        find: /^@lumbre-ui\/components\/(.+)$/,
        replacement: fileURLToPath(
          new URL('./packages/components/src/$1/index.ts', import.meta.url),
        ),
      },
      {
        find: '@lumbre-ui/components',
        replacement: fileURLToPath(new URL('./packages/components/src/index.ts', import.meta.url)),
      },
      {
        find: '@test-utils',
        replacement: fileURLToPath(new URL('./test-utils', import.meta.url)),
      },
    ],
  },
  test: {
    environment: 'happy-dom',
    include: ['packages/**/*.test.ts', 'apps/**/*.test.ts', 'test-utils/**/*.test.ts'],
    exclude: ['**/*.browser.test.ts', '**/node_modules/**', '**/dist/**'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.ts', 'apps/site/src/**/*.ts'],
      exclude: [
        '**/*.test.ts',
        '**/*.browser.test.ts',
        '**/*.generated.ts',
        '**/generated/**',
        '**/icon/icons.generated.ts',
        '**/flag/flag-codes.generated.ts',
        '**/flag/flags/**',
      ],
      reporter: ['text', 'text-summary', 'json-summary', 'lcov', 'html'],
      reportsDirectory: './coverage/unit',
      thresholds: {
        statements: 67,
        branches: 60,
        functions: 67,
        lines: 70,
      },
    },
  },
});
