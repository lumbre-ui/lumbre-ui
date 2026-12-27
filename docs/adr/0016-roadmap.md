# ADR 0016 — Familia `lm-roadmap` y contrato v1

- Fecha: 2026-12-21
- Estado: aceptado
- Decisores: equipo de Lumbre

## Contexto

Las hojas de ruta de producto repiten cabeceras de horizonte, carriles o
swimlanes, tarjetas de iniciativa con estado y progreso, marcador de fecha
actual, filtros, ordenación, acciones por tarjeta y una vista apilada en móvil.
Lumbre UI ya tiene las primitivas de tarjeta, badge, progreso, layouts y
overlays, pero no un contrato de roadmap. El RFC #375 lo separa explícitamente
del Gantt (#350), que planifica tareas con fechas exactas, dependencias y
redimensionado; del Kanban (#349), cuyas columnas representan estado operativo
y no horizonte temporal; y del Scheduler (#359), orientado a eventos con hora y
recurso.

## Decisión

- El contrato v1 se publica con los tipos y la documentación; los elementos
  `lm-roadmap` y `lm-roadmap-item` se implementarán y publicarán en fases
  posteriores. El contenedor compondrá las tarjetas y estas también podrán
  usarse en composiciones propias con el mismo contrato.
- El modelo es JSON controlado por propiedades del host: `horizons`, `lanes` e
  `items`. El roadmap no muta ni persiste esos datos y no decide reglas de
  negocio. `lm-roadmap-item` recibe un objeto `item` de solo lectura.
- Las horizontes son columnas o bandas declarativas en el orden del modelo, con
  `id`, `label` y fechas opcionales `start`/`end` inclusivas en formato
  `YYYY-MM-DD`. No existe una escala temporal continua ni parseo de calendario:
  el rango de fechas solo sirve para posicionar visualmente el marcador de hoy.
  El host aporta `today` como fecha `YYYY-MM-DD`; el componente no lee el reloj
  del sistema y mantiene SSR determinista. Un horizonte con rango inválido o
  incompleto sigue siendo una columna válida sin marcador.
- Los carriles son opcionales y mantienen el orden del modelo. Sin carriles, las
  tarjetas se agrupan solo por horizonte. Con carriles, un item con `laneId`
  ausente o desconocido se agrupa en un carril sin asignar en lugar de
  descartarse. Un item con `horizonId` ausente o desconocido se omite de la
  cuadrícula; el host conserva el dato y los helpers puros lo tratan de forma
  determinista.
- Cada item usa `id`, `title`, `horizonId`, `laneId` opcional, `progress`
  opcional de `0` a `100`, `status`, `tags`, `href`, `owner` y `metadata`
  opaca. El estado se expresa con texto y tratamiento no dependiente solo del
  color; el progreso usa la semántica de `lm-progress`; el enlace se renderiza
  en el título para no anidar controles interactivos dentro de la tarjeta.
  `owner` admite `id`, `name`, `href` y `avatar`; `metadata` queda reservado
  para datos del host.
- `filter` y `sort` son propiedades controladas de presentación. `filter`
  combina consulta de texto, etiquetas, estados, responsables, carriles y
  horizontes sin mutar `items`; `sort` admite `manual`, `title`, `status`,
  `progress` y `owner` con dirección `asc`/`desc` y empates estables según el
  orden manual. La barra de filtros vive en el slot `toolbar` y su estado es
  propiedad del host; el componente no añade backend ni persiste filtros.
- Las interacciones son opt-in con `interactive` y cancelables:
  `lm-roadmap-move` (cambiar de horizonte o carril), `lm-roadmap-reorder`
  (reordenar dentro de una celda) y `lm-roadmap-activate` (abrir detalle o
  seguir el enlace). Llamar a `preventDefault()` revierte la vista previa,
  conserva el foco y suprime la navegación por defecto; sin prevención el host
  valida, actualiza su modelo y reasigna `items`. El roadmap nunca persiste ni
  mueve datos por su cuenta. Habrá alternativa por teclado y menú, anuncios en
  región viva y retención de foco; los helpers de cálculo de índices y
  ordenación se añadirán como módulos puros sin estado.
- El layout adaptable usa el contrato `data-viewport`, container queries y
  tokens, sin propiedad `mobile`. En escritorio y tablet la cuadrícula usa
  scroll horizontal con cabeceras de horizonte sticky; en `mobile` o contenedor
  estrecho las secciones se apilan por horizonte manteniendo los mismos
  filtros, acciones y eventos.
- `lm-roadmap-item` define una superficie de tarjeta propia con partes y slots
  documentados, coherente con la anatomía y tokens de `lm-card`, y reutiliza la
  semántica de `lm-badge` y `lm-progress` para estado y progreso. Las acciones
  por tarjeta se añaden mediante el slot `actions` con botones reales. El
  detalle y la edición se componen con `lm-dialog`, `lm-drawer` o `lm-popover`
  desde el host al recibir `lm-roadmap-activate`; la receta está en
  `docs/recipes/roadmap-detail.md`.
- Quedan diferidos como mejora posterior: hitos (`milestones` o pieza
  `lm-roadmap-milestone`), colapso de carriles, API específica de votos o
  feedback (se cubre con el slot `actions`), animaciones de reordenación y
  cualquier edición de fechas al minuto o dependencias propias de un Gantt.
- El contrato v1 se documenta en `docs/components/roadmap.md` y
  `docs/components/roadmap-item.md`, y se tipa en
  `packages/components/src/roadmap/roadmap-types.ts`, sin dependencias de
  calendario, arrastre ni acceso a DOM.

## Alternativas consideradas

- **Receta solo con `lm-grid`, `lm-card`, `lm-badge` y `lm-progress`**:
  duplicaría cabeceras, carriles, marcador de hoy, filtros, foco y vista móvil
  en cada aplicación.
- **Reutilizar el Gantt (#350)**: añade escala temporal continua, dependencias
  y edición de fechas que un roadmap estratégico no necesita.
- **Reutilizar el Kanban (#349)**: sus columnas son estado operativo y no
  horizonte temporal; tampoco cubre carriles por equipo ni marcador de fecha.
- **Integrar una herramienta SaaS de roadmaps**: dependencia externa, theming
  ajeno y peor integración SSR y accesible.
- **Componente monolítico con filtros, backend de votos y persistencia**:
  acopla el roadmap al backend y pierde la composición con overlays y
  formularios.
- **Modelo declarativo por hijos como único contrato**: dificulta actualizar
  muchos horizontes, carriles e items de forma atómica; se mantiene el JSON
  controlado y las piezas presentacionales para composición.

## Consecuencias

- El host asume validación, filtros activos, ordenación, votos y persistencia;
  el roadmap permanece presentacional, SSR-safe y determinista.
- Horizontes, carriles, celdas y la vista móvil comparten el mismo modelo y las
  utilidades puras se podrán testear sin DOM en fases posteriores.
- El marcador de hoy solo aparece cuando el host aporta `today`, por lo que las
  capturas y el SSR no dependen de la fecha del servidor.
- Cada elemento público requerirá su presupuesto de tamaño, entrada de paquete,
  demo, traducciones, wrappers y pruebas en las fases de implementación.
