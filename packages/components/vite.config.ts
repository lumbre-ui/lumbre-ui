import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import dts from 'vite-plugin-dts';

/**
 * Elements register themselves on import. Keep those side-effect edges when
 * Rollup splits shared chunks, even though package sideEffects only names
 * published dist entries.
 */
function sourceSideEffects(): Plugin {
  const sourceFile = /packages\/components\/src\//;
  return {
    name: 'lm-source-side-effects',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved || !sourceFile.test(resolved.id)) return null;
      return { ...resolved, moduleSideEffects: 'no-treeshake' };
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [
    sourceSideEffects(),
    dts({
      include: ['src'],
      exclude: ['**/*.test.ts'],
      outDir: 'dist',
      insertTypesEntry: true,
    }),
  ],
  build: {
    assetsInlineLimit: 0,
    lib: {
      entry: {
        index: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
        'accordion/index': fileURLToPath(new URL('./src/accordion/index.ts', import.meta.url)),
        'alert/index': fileURLToPath(new URL('./src/alert/index.ts', import.meta.url)),
        'badge/index': fileURLToPath(new URL('./src/badge/index.ts', import.meta.url)),
        'bitmap-editor/index': fileURLToPath(
          new URL('./src/bitmap-editor/index.ts', import.meta.url),
        ),
        'breadcrumb/index': fileURLToPath(new URL('./src/breadcrumb/index.ts', import.meta.url)),
        'button/index': fileURLToPath(new URL('./src/button/index.ts', import.meta.url)),
        'calendar/index': fileURLToPath(new URL('./src/calendar/index.ts', import.meta.url)),
        'card/index': fileURLToPath(new URL('./src/card/index.ts', import.meta.url)),
        'chart/index': fileURLToPath(new URL('./src/chart/index.ts', import.meta.url)),
        'chart/renderers/xy/index': fileURLToPath(
          new URL('./src/chart/renderers/xy/index.ts', import.meta.url),
        ),
        'chart/renderers/polar/index': fileURLToPath(
          new URL('./src/chart/renderers/polar/index.ts', import.meta.url),
        ),
        'chart/renderers/heatmap/index': fileURLToPath(
          new URL('./src/chart/renderers/heatmap/index.ts', import.meta.url),
        ),
        'chart/renderers/choropleth/index': fileURLToPath(
          new URL('./src/chart/renderers/choropleth/index.ts', import.meta.url),
        ),
        'chart/renderers/finance/index': fileURLToPath(
          new URL('./src/chart/renderers/finance/index.ts', import.meta.url),
        ),
        'chart/renderers/bento/index': fileURLToPath(
          new URL('./src/chart/renderers/bento/index.ts', import.meta.url),
        ),
        'chart/renderers/radar/index': fileURLToPath(
          new URL('./src/chart/renderers/radar/index.ts', import.meta.url),
        ),
        'chart/projections/index': fileURLToPath(
          new URL('./src/chart/projections/index.ts', import.meta.url),
        ),
        'chart/renderers/all/index': fileURLToPath(
          new URL('./src/chart/renderers/all/index.ts', import.meta.url),
        ),
        'checkbox/index': fileURLToPath(new URL('./src/checkbox/index.ts', import.meta.url)),
        'code/index': fileURLToPath(new URL('./src/code/index.ts', import.meta.url)),
        'code/highlighters/index': fileURLToPath(
          new URL('./src/code/highlighters/index.ts', import.meta.url),
        ),
        'code/highlighters/systems/index': fileURLToPath(
          new URL('./src/code/highlighters/systems/index.ts', import.meta.url),
        ),
        'code/highlighters/scripting/index': fileURLToPath(
          new URL('./src/code/highlighters/scripting/index.ts', import.meta.url),
        ),
        'code/highlighters/structured/index': fileURLToPath(
          new URL('./src/code/highlighters/structured/index.ts', import.meta.url),
        ),
        'code/highlighters/all/index': fileURLToPath(
          new URL('./src/code/highlighters/all/index.ts', import.meta.url),
        ),
        'code/highlighters/jsx/index': fileURLToPath(
          new URL('./src/code/highlighters/jsx/index.ts', import.meta.url),
        ),
        'code/highlighters/mermaid/index': fileURLToPath(
          new URL('./src/code/highlighters/mermaid/index.ts', import.meta.url),
        ),
        'code/tree-sitter/index': fileURLToPath(
          new URL('./src/code/tree-sitter/index.ts', import.meta.url),
        ),
        'code-editor/index': fileURLToPath(new URL('./src/code-editor/index.ts', import.meta.url)),
        'code-editor/diagnostics/index': fileURLToPath(
          new URL('./src/code-editor/diagnostics/index.ts', import.meta.url),
        ),
        'code-editor/diagnostics/tree-sitter/index': fileURLToPath(
          new URL('./src/code-editor/diagnostics/tree-sitter/index.ts', import.meta.url),
        ),
        'code-editor/symbols/index': fileURLToPath(
          new URL('./src/code-editor/symbols/index.ts', import.meta.url),
        ),
        'code-editor/symbols/tree-sitter/index': fileURLToPath(
          new URL('./src/code-editor/symbols/tree-sitter/index.ts', import.meta.url),
        ),
        'color-picker/index': fileURLToPath(
          new URL('./src/color-picker/index.ts', import.meta.url),
        ),
        'color-swatch/index': fileURLToPath(
          new URL('./src/color-swatch/index.ts', import.meta.url),
        ),
        'column/index': fileURLToPath(new URL('./src/column/index.ts', import.meta.url)),
        'console/index': fileURLToPath(new URL('./src/console/index.ts', import.meta.url)),
        'date-picker/index': fileURLToPath(new URL('./src/date-picker/index.ts', import.meta.url)),
        'date-range-picker/index': fileURLToPath(
          new URL('./src/date-range-picker/index.ts', import.meta.url),
        ),
        'details/index': fileURLToPath(new URL('./src/details/index.ts', import.meta.url)),
        'dialog/index': fileURLToPath(new URL('./src/dialog/index.ts', import.meta.url)),
        'divider/index': fileURLToPath(new URL('./src/divider/index.ts', import.meta.url)),
        'drawer/index': fileURLToPath(new URL('./src/drawer/index.ts', import.meta.url)),
        'dropzone/index': fileURLToPath(new URL('./src/dropzone/index.ts', import.meta.url)),
        'empty-state/index': fileURLToPath(new URL('./src/empty-state/index.ts', import.meta.url)),
        'editor/index': fileURLToPath(new URL('./src/editor/index.ts', import.meta.url)),
        'field/index': fileURLToPath(new URL('./src/field/index.ts', import.meta.url)),
        'financial-chart/index': fileURLToPath(
          new URL('./src/financial-chart/index.ts', import.meta.url),
        ),
        'file-icon/index': fileURLToPath(new URL('./src/file-icon/index.ts', import.meta.url)),
        'file-picker/index': fileURLToPath(new URL('./src/file-picker/index.ts', import.meta.url)),
        'file-preview/index': fileURLToPath(
          new URL('./src/file-preview/index.ts', import.meta.url),
        ),
        'flag/index': fileURLToPath(new URL('./src/flag/index.ts', import.meta.url)),
        'form/index': fileURLToPath(new URL('./src/form/index.ts', import.meta.url)),
        'format-bytes/index': fileURLToPath(
          new URL('./src/format-bytes/index.ts', import.meta.url),
        ),
        'format-date/index': fileURLToPath(new URL('./src/format-date/index.ts', import.meta.url)),
        'format-number/index': fileURLToPath(
          new URL('./src/format-number/index.ts', import.meta.url),
        ),
        'format-phone/index': fileURLToPath(
          new URL('./src/format-phone/index.ts', import.meta.url),
        ),
        'grid/index': fileURLToPath(new URL('./src/grid/index.ts', import.meta.url)),
        'icon/index': fileURLToPath(new URL('./src/icon/index.ts', import.meta.url)),
        'image-editor/index': fileURLToPath(
          new URL('./src/image-editor/index.ts', import.meta.url),
        ),
        'image-preview/index': fileURLToPath(
          new URL('./src/image-preview/index.ts', import.meta.url),
        ),
        'input/index': fileURLToPath(new URL('./src/input/index.ts', import.meta.url)),
        'kanban/index': fileURLToPath(new URL('./src/kanban/index.ts', import.meta.url)),
        'keyboard/index': fileURLToPath(new URL('./src/keyboard/index.ts', import.meta.url)),
        'list/index': fileURLToPath(new URL('./src/list/index.ts', import.meta.url)),
        'markdown/index': fileURLToPath(new URL('./src/markdown/index.ts', import.meta.url)),
        'markdown/mermaid/index': fileURLToPath(
          new URL('./src/markdown/mermaid/index.ts', import.meta.url),
        ),
        'media-player/index': fileURLToPath(
          new URL('./src/media-player/index.ts', import.meta.url),
        ),
        'media-player/hls': fileURLToPath(new URL('./src/media-player/hls.ts', import.meta.url)),
        'media-player/dash': fileURLToPath(new URL('./src/media-player/dash.ts', import.meta.url)),
        'map/index': fileURLToPath(new URL('./src/map/index.ts', import.meta.url)),
        'map/maplibre': fileURLToPath(new URL('./src/map/maplibre.ts', import.meta.url)),
        'map/geocoding': fileURLToPath(new URL('./src/map/geocoding.ts', import.meta.url)),
        'menu/index': fileURLToPath(new URL('./src/menu/index.ts', import.meta.url)),
        'option/index': fileURLToPath(new URL('./src/option/index.ts', import.meta.url)),
        'phone-input/index': fileURLToPath(new URL('./src/phone-input/index.ts', import.meta.url)),
        'page-grid/index': fileURLToPath(new URL('./src/page-grid/index.ts', import.meta.url)),
        'pagination/index': fileURLToPath(new URL('./src/pagination/index.ts', import.meta.url)),
        'panel/index': fileURLToPath(new URL('./src/panel/index.ts', import.meta.url)),
        'panel-zone/index': fileURLToPath(new URL('./src/panel-zone/index.ts', import.meta.url)),
        'panel-group/index': fileURLToPath(new URL('./src/panel-group/index.ts', import.meta.url)),
        'popover/index': fileURLToPath(new URL('./src/popover/index.ts', import.meta.url)),
        'progress/index': fileURLToPath(new URL('./src/progress/index.ts', import.meta.url)),
        'prompt/index': fileURLToPath(new URL('./src/prompt/index.ts', import.meta.url)),
        'radio/index': fileURLToPath(new URL('./src/radio/index.ts', import.meta.url)),
        'radio-group/index': fileURLToPath(new URL('./src/radio-group/index.ts', import.meta.url)),
        'relative-time/index': fileURLToPath(
          new URL('./src/relative-time/index.ts', import.meta.url),
        ),
        'roadmap/index': fileURLToPath(new URL('./src/roadmap/index.ts', import.meta.url)),
        'row/index': fileURLToPath(new URL('./src/row/index.ts', import.meta.url)),
        'scheduler/index': fileURLToPath(new URL('./src/scheduler/index.ts', import.meta.url)),
        'scheduler-event/index': fileURLToPath(
          new URL('./src/scheduler-event/index.ts', import.meta.url),
        ),
        'scheduler-resource/index': fileURLToPath(
          new URL('./src/scheduler-resource/index.ts', import.meta.url),
        ),
        'scheduler-slot/index': fileURLToPath(
          new URL('./src/scheduler-slot/index.ts', import.meta.url),
        ),
        'scrollbar/index': fileURLToPath(new URL('./src/scrollbar/index.ts', import.meta.url)),
        'select/index': fileURLToPath(new URL('./src/select/index.ts', import.meta.url)),
        'skeleton/index': fileURLToPath(new URL('./src/skeleton/index.ts', import.meta.url)),
        'slider/index': fileURLToPath(new URL('./src/slider/index.ts', import.meta.url)),
        'sparkline/index': fileURLToPath(new URL('./src/sparkline/index.ts', import.meta.url)),
        'spinner/index': fileURLToPath(new URL('./src/spinner/index.ts', import.meta.url)),
        'svg-editor/index': fileURLToPath(new URL('./src/svg-editor/index.ts', import.meta.url)),
        'vector-editor/index': fileURLToPath(
          new URL('./src/vector-editor/index.ts', import.meta.url),
        ),
        'switch/index': fileURLToPath(new URL('./src/switch/index.ts', import.meta.url)),
        'table/index': fileURLToPath(new URL('./src/table/index.ts', import.meta.url)),
        'tabs/index': fileURLToPath(new URL('./src/tabs/index.ts', import.meta.url)),
        'terminal/index': fileURLToPath(new URL('./src/terminal/index.ts', import.meta.url)),
        'terminal/xterm': fileURLToPath(new URL('./src/terminal/xterm.ts', import.meta.url)),
        'textarea/index': fileURLToPath(new URL('./src/textarea/index.ts', import.meta.url)),
        'time-list/index': fileURLToPath(new URL('./src/time-list/index.ts', import.meta.url)),
        'time-picker/index': fileURLToPath(new URL('./src/time-picker/index.ts', import.meta.url)),
        'timezone-list/index': fileURLToPath(
          new URL('./src/timezone-list/index.ts', import.meta.url),
        ),
        'timezone-picker/index': fileURLToPath(
          new URL('./src/timezone-picker/index.ts', import.meta.url),
        ),
        'toast/index': fileURLToPath(new URL('./src/toast/index.ts', import.meta.url)),
        'tooltip/index': fileURLToPath(new URL('./src/tooltip/index.ts', import.meta.url)),
        'tree/index': fileURLToPath(new URL('./src/tree/index.ts', import.meta.url)),
        'window/index': fileURLToPath(new URL('./src/window/index.ts', import.meta.url)),
      },
      formats: ['es'],
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    rollupOptions: {
      treeshake: {
        moduleSideEffects: [
          // Source modules register their elements on import; keep those edges
          // when Rollup moves the define call into a shared chunk.
          { test: /packages\/components\/src\//, sideEffects: true },
        ],
      },
      external: [
        'lit',
        /^lit\//,
        '@lumbre-ui/core',
        /^@lumbre-ui\/core\//,
        '@xterm/xterm',
        '@xterm/addon-fit',
        'hls.js',
        'dashjs',
        'maplibre-gl',
        'web-tree-sitter',
      ],
    },
    sourcemap: true,
    emptyOutDir: true,
    target: 'es2022',
  },
});
