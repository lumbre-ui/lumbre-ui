import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

export default defineConfig({
  plugins: [
    dts({
      include: ['src'],
      exclude: ['**/*.test.ts'],
      outDir: 'dist',
      insertTypesEntry: true,
    }),
  ],
  build: {
    lib: {
      entry: {
        index: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
        i18n: fileURLToPath(new URL('./src/i18n.ts', import.meta.url)),
        modal: fileURLToPath(new URL('./src/modal.ts', import.meta.url)),
        phone: fileURLToPath(new URL('./src/phone.ts', import.meta.url)),
        history: fileURLToPath(new URL('./src/history.ts', import.meta.url)),
        repl: fileURLToPath(new URL('./src/repl.ts', import.meta.url)),
        dnd: fileURLToPath(new URL('./src/dnd.ts', import.meta.url)),
        kanban: fileURLToPath(new URL('./src/kanban.ts', import.meta.url)),
      },
      formats: ['es'],
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    rollupOptions: {
      external: ['lit', /^lit\//, '@lit/localize'],
    },
    sourcemap: true,
    emptyOutDir: true,
    target: 'es2022',
  },
});
