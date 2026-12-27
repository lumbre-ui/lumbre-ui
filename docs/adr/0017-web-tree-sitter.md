# ADR 0017 — Parser WASM opt-in con web-tree-sitter

- Fecha: 2026-12-27
- Estado: aceptado
- Decisores: equipo de Lumbre

## Contexto

`lm-code` y `lm-code-editor` funcionan sin parser: los resaltadores, diagnóstico
sintáctico y símbolos de documento son léxicos, opt-in y se conectan mediante
los contratos `CodeHighlighter`, `CodeEditorAdapter`, `CodeDiagnosticProvider` y
los helpers de símbolos. El requisito #306 pide evaluar `web-tree-sitter` como
motor de parsing sin romper esos contratos, el SSR determinista, el shadow DOM,
la CSP del consumidor ni los presupuestos de tamaño.

La decisión debía cubrir ubicación como subpath opt-in, carga diferida de
gramáticas WASM, uso para diagnóstico/símbolos/resaltado/plegado, fallback y
evidencia reproducible de tamaño y rendimiento.

## Evidencia del spike

El banco reproducible es `scripts/bench-code-parser.mjs` y se ejecuta con
`bun run bench:code-parser` (o
`node --experimental-vm-modules scripts/bench-code-parser.mjs`). Descarga en
memoria artefactos fijados por URL y SHA-256 —sin crear `node_modules` ni
archivos—, mide tamaño, evaluación/init del runtime, carga de gramáticas,
parseo frío e incremental, escaneo CSP/DOM y el fallback léxico actual.

Versiones evaluadas, todas MIT:

- `web-tree-sitter@0.27.3`
- `tree-sitter-typescript@0.23.2`
- `tree-sitter-javascript@0.25.0`

Mediciones del 2026-12-27 con Node v26.15.1 en un único host (los tiempos son
orientativos y deben repetirse con el banco; los tamaños son deterministas):

| Artefacto | Bytes sin comprimir | Bytes gzip −9 |
| --- | ---: | ---: |
| `web-tree-sitter.js` | 155 405 | 31 790 |
| `web-tree-sitter.wasm` | 212 756 | 83 486 |
| `tree-sitter-typescript.wasm` | 1 413 849 | 132 954 |
| `tree-sitter-javascript.wasm` | 411 770 | 49 397 |
| `tree-sitter-tsx.wasm` | 1 445 638 | 135 863 |

Los presupuestos actuales en `.size-limit.json` son 6 kB para `lm-code`, 8 kB
para `lm-code/highlighters`, 14 kB para `lm-code-editor`, 10 kB para
`lm-code-editor/diagnostics` y 4 kB para `lm-code-editor/symbols` (brotli). El
solo runtime JS supera cualquier entrada base y la gramática TypeScript añade
~133 kB gzip. Por tanto, nada de esto puede entrar en el agregado ni en los
entries actuales.

- **Carga inicial y diferida:** antes del primer parseo solo se descargaron
  runtime JS + runtime WASM + gramática TypeScript (1 782 010 bytes). Cargar
  además JavaScript y TSX eleva el total a 3 639 418 bytes. En el host medido,
  evaluar el módulo tardó ~0,7 ms, `Parser.init()` ~11,8 ms y cargar la
  gramática TypeScript ~12,6 ms; JavaScript ~2,7 ms y TSX ~6,5 ms.
- **Parseo (mediana de 15 iteraciones):** 89 bytes → 0,28 ms; 4 425 bytes →
  5,27 ms; 44 250 bytes → 17,52 ms. Un edit incremental sobre 4 425 bytes tardó
  0,14 ms. El resaltador léxico TypeScript actual tardó 0,47 / 7,29 / 32,84 ms
  en los mismos tres tamaños y conservó el round-trip del texto. El parser gana
  en documentos medianos/grandes, pero un archivo pequeño no amortiza la carga
  inicial ni el peso descargado.
- **Diagnóstico:** el árbol marcó `hasError` en el ejemplo inválido y no lo
  marcó en los válidos.
- **CSP:** el runtime usa `WebAssembly.compileStreaming`,
  `WebAssembly.instantiateStreaming`, `WebAssembly.instantiate`,
  `WebAssembly.Module`, `WebAssembly.Instance`, `WebAssembly.Memory`,
  `WebAssembly.Table`, `WebAssembly.Global` y `WebAssembly.RuntimeError`. Requiere
  `script-src 'wasm-unsafe-eval'` (o `'unsafe-eval'` en navegadores antiguos sin
  soporte para `wasm-unsafe-eval`). Si runtime o gramáticas se cargan por URL,
  esa URL también debe estar permitida por `connect-src`; pasar bytes evita la
  petición de red. El código contiene dos llamadas a `eval` en la ruta de
  enlazado dinámico de Emscripten, pero el banco instrumentó **0 ejecuciones**
  durante evaluación, init, carga de gramática, parseo e incremental.
- **SSR y shadow DOM:** el módulo se evaluó, inicializó y parseó en un contexto
  `node:vm` sin `window`, `document` ni `shadowRoot`, y no se detectaron APIs de
  shadow DOM. El parser es independiente del DOM; no necesita que el componente
  esté conectado ni accede a su shadow root.
- **Fallback:** el modo léxico actual sigue disponible y hace round-trip sin
  depender del parser. Un fallo de red, CSP, ABI o gramática puede devolver el
  proveedor al modo actual sin afectar al render.

## Decisión

Se acepta `web-tree-sitter` **solo como motor opt-in separado** y se descarta
integrarlo en el agregado o en la carga base de `lm-code` y `lm-code-editor`.

- La entrada pública prevista es `@lumbre-ui/components/code/tree-sitter`,
  fuera de `src/index.ts` y de los entries `code`, `code-editor`,
  `code-editor/diagnostics` y `code-editor/symbols`. Tendrá su propia entrada
  Vite, export en `package.json` y presupuesto propio en `.size-limit.json`
  (inicialmente 8 kB brotli para el adaptador); `web-tree-sitter`, su WASM y las
  gramáticas quedan como peer opcional/assets del host, fuera del tarball y del
  bundle base.
- Importar la entrada no inicializa el parser ni registra nada. El host importa
  el subpath y llama explícitamente a la fábrica o registra el proveedor. No hay
  self-registration, CDN por defecto ni descarga automática de gramáticas.
- `web-tree-sitter` se declara como peer dependency opcional y se externaliza en
  el build, siguiendo el patrón de `@xterm/xterm`, `hls.js` y `maplibre-gl`.
  El host aporta el runtime y las gramáticas como URL o bytes; la carga es
  perezosa por idioma, memoizada por runtime/gramática y acepta `wasmBinary` y
  `locateFile` para controlar CSP y red.
- **Usos aprobados:** diagnóstico sintáctico y símbolos de documento como
  proveedores opt-in que adaptan el árbol a `CodeDiagnostic` y a la API actual
  de símbolos/completions. No se sustituyen `CodeDiagnosticProvider`,
  `CodeHighlighter` ni `CodeEditorAdapter`: los adaptadores conviven con ellos y
  el host decide cuál conectar.
- **Resaltado y plegado:** no se adopta el parser para reemplazar los
  resaltadores actuales. Un adaptador de resaltado solo tendría sentido como
  opt-in adicional si conserva el round-trip exacto del contrato actual y
  justifica su coste; el plegado no tiene contrato de UI en estos componentes y
  queda fuera de alcance.
- **SSR y shadow DOM:** el import es DOM-free y no ejecuta `Parser.init()` en
  top-level. La inicialización es explícita y diferida; el componente no la
  provoca al renderizar ni en SSR.
- **Fallback obligatorio:** si el runtime no está instalado, la CSP bloquea
  WASM, falla la carga de una gramática o la ABI no es compatible, el proveedor
  debe quedar no disponible y el consumidor conserva el flujo léxico actual.
  Ningún error de parser puede romper el render ni la edición.
- **Compatibilidad de gramáticas:** con `web-tree-sitter` 0.27.x se admiten
  ABIs de parser 13–15; las gramáticas deben fijarse por versión y probarse con
  ese runtime.

## Alternativas consideradas

- **Incluir el parser en `lm-code`/`lm-code-editor`:** rompe los presupuestos
  actuales, penaliza a quien no parsea y complica CSP/SSR para todos.
- **Sustituir diagnóstico, símbolos o resaltado léxicos:** cambia contratos ya
  publicados, vuelve obligatorio un runtime WASM y pierde el fallback barato.
- **Empaquetar todas las gramáticas o cargarlas al importar:** multiplica el
  peso (cada gramática ronda 0,4–1,4 MB sin comprimir), impide elegir idiomas y
  contradice la carga bajo demanda.
- **Cargar runtime/gramáticas desde un CDN fijo:** añade dependencia de red,
  privacidad y una CSP más amplia; el host debe controlar URLs y bytes.
- **Usar bindings nativos de Tree-sitter:** no son portables al navegador ni al
  shadow DOM de los componentes.
- **Mantener solo el modo léxico:** es seguro y barato, pero no cubre sintaxis
  exacta ni símbolos estructurales; se conserva como fallback y no como única
  opción cuando el host quiera parsing.

## Consecuencias

- La siguiente fase puede publicar el subpath opt-in, el peer opcional, la carga
  diferida y su presupuesto sin tocar el comportamiento base.
- Los proveedores deberán convertir índices del parser a offsets UTF-16 del
  documento (incluidos CRLF y caracteres no BMP) y limitar/deduplicar resultados
  igual que el diagnóstico léxico; se cubrirán con tests unitarios y de
  navegador.
- Las pruebas deben cubrir import sin DOM, shadow DOM, CSP bloqueada, gramática
  ausente/ABI incompatible, respuestas asíncronas obsoletas y fallback léxico.
- La documentación de consumo incluirá la directiva CSP, el ejemplo de carga de
  assets por el host y las licencias MIT de runtime y gramáticas; no se
  publicarán WASM en el tarball.
