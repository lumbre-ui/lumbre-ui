# ADR 0015 — Scheduler de agenda y reservas con modelo controlado por el host

- Fecha: 2026-12-20
- Estado: aceptado
- Decisores: mantenedores de Lumbre UI

## Contexto

Las vistas de agenda y reservas repiten la misma geometría y las mismas
interacciones: selector de fecha y vista, cuadrícula horaria por día/semana,
carriles de recursos, eventos con hora y minuto, eventos de todo el día y de
varios días, marcador de hora actual, creación y edición en overlays, mover,
redimensionar, solapes, límites de disponibilidad y una vista de lista para
móvil y tecnología asistiva.

Lumbre UI ya ofrece las primitivas de fecha, hora y zona horaria
(`lm-calendar`, `lm-date-picker`, `lm-date-range-picker`, `lm-time-list`,
`lm-time-picker`, `lm-timezone-list`, `lm-timezone-picker`) y los overlays y
acciones (`lm-popover`, `lm-dialog`, `lm-drawer`, `lm-select`, `lm-field`,
`lm-input`, `lm-button`, `lm-menu`), pero no un contrato de scheduler. Cada app
reconstruye la cuadrícula, el cálculo de posiciones y solapes, el arrastre con
puntero y teclado, los cambios de zona horaria y la vista alternativa
accesible.

El [RFC de Gantt (#350)](https://github.com/lumbre-ui/lumbre-ui/issues/350)
planifica tareas y proyectos con jerarquía, progreso, hitos y dependencias a
escala de días o semanas. El scheduler organiza eventos con precisión de minuto,
recursos, disponibilidad, recurrencia y reservas. Ambos pueden compartir helpers
puros de escala temporal, pero no la misma API ni los mismos elementos.

## Decisión

### Elementos y subpaths

Se añade una familia de elementos presentacionales:

- `<lm-scheduler>`: contenedor, cabecera, navegación, selector de vista,
  cuadrícula, marcador de hora actual, vista agenda y región viva.
- `<lm-scheduler-resource>`: carril/encabezado de recurso.
- `<lm-scheduler-event>`: bloque de evento en cuadrícula o fila de agenda.
- `<lm-scheduler-slot>`: bloque de disponibilidad o hueco reservable.

Los elementos y tipos públicos se exportan desde
`@lumbre-ui/components/scheduler`. Los helpers puros de fechas, geometría,
solapes y snapping viven en `@lumbre-ui/components/scheduler/model`, sin Lit ni
registro de elementos, para que el host y otros componentes puedan reutilizarlos
sin cargar los elementos. No se añade ninguna librería de calendario al
agregado.

La familia es independiente de Gantt (`lm-gantt*`, issue #350): no comparte
elementos ni propiedades de jerarquía, progreso o dependencias.

### Modelo controlado por el host

`<lm-scheduler>` recibe el modelo por propiedades, nunca por atributos JSON ni
infiriendo estado de hijos slotted:

| Propiedad | Tipo | Descripción |
| --- | --- | --- |
| `resources` | `readonly SchedulerResource[]` | Carriles de recursos en orden |
| `events` | `readonly SchedulerEvent[]` | Instancias concretas de evento |
| `slots` | `readonly SchedulerSlot[]` | Disponibilidad y huecos reservables |
| `view` | `'day' \| 'week' \| 'month' \| 'agenda'` | Vista activa; `week` por defecto |
| `date` | `string` | Fecha ancla `YYYY-MM-DD` para derivar el rango visible |
| `timeZone` | `string` | Zona IANA de visualización, propiedad del host |
| `locale` | `string` | Override BCP 47 para formatos y primer día de semana |
| `firstDayOfWeek` | `number \| undefined` | `0` domingo … `6` sábado; si falta, lo deriva el locale |
| `hourStart` / `hourEnd` | `number` | Horas visibles de la cuadrícula (0–23 / 1–24) |
| `initialScrollHour` | `number` | Hora inicial de scroll de la cuadrícula |
| `slotDuration` | `number` | Minutos de cada franja (por defecto 30) |
| `snapMinutes` | `number` | Pasos de snapping al crear, mover y redimensionar (por defecto 15) |
| `overlapMode` | `'columns' \| 'stack'` | Estrategia visual de solapes; `columns` por defecto |
| `editable` | `boolean` | Habilita crear, mover, redimensionar y eliminar; `true` por defecto |
| `size` | `'sm' \| 'md' \| 'lg'` | Densidad de controles y filas |
| `label` | `string` | Nombre accesible region |

El componente nunca muta `resources`, `events`, `slots` ni persiste cambios. El
host aplica las propuestas y vuelve a asignar las propiedades. `view`, `date`,
`hourStart`/`hourEnd` y `initialScrollHour` siguen el modelo no controlado con
eventos de la [guía de API](../api-guidelines.md): la navegación del usuario
actualiza el estado vivo y emite `lm-change`; el host puede sobrescribir la
propiedad en cualquier momento, sin flag `controlled`. `timeZone` solo lo cambia
el host.

`<lm-scheduler-resource>`, `<lm-scheduler-event>` y `<lm-scheduler-slot>` son
piezas presentacionales con propiedades `resource`, `event` y `slot`
respectivamente; el scheduler las compone internamente con el mismo contrato.
Los slots de luz de `<lm-scheduler>` se reservan para `toolbar`,
`toolbar-end` y `empty`, nunca para el modelo.

### Vistas e interacciones

V1 incluye las cuatro vistas `day`, `week`, `month` y `agenda`. `week` es la
vista inicial. La vista `agenda` es una lista/tabla semántica con los mismos
eventos, fechas, recursos y estados que la cuadrícula; es la fuente de verdad
accesible y la presentación por defecto cuando el modo de viewport es `mobile`.

Las interacciones de edición son opcionales (`editable`) y usan Pointer Events
nativos con captura de puntero, sin adaptador externo:

- Pulsar o arrastrar sobre un hueco libre inicia una selección de rango
  alineada a `snapMinutes` y emite `lm-schedule-select` para que el host abra
  su editor. Crear no inserta un evento por sí solo.
- Mover, redimensionar, cambiar de recurso y eliminar pasan primero por el
  guard cancelable `lm-before-schedule-change`. Si se cancela, se descarta la
  previsualización provisional y se conserva el foco y el modelo. Si no se
  cancela, se emite `lm-schedule-change` con `before` y `after` y el host
  actualiza `events`.
- `Escape` y `pointercancel` cancelan cualquier gesto en curso. Los gestos
  automáticos de auto-scroll o previsualización esperan el periodo de quietud
  de 50 ms de la guía de API y se cancelan al reanudar el movimiento.
- Teclado, ratón/táctil y acciones de menú ofrecen las mismas operaciones; el
  arrastre nunca es la única forma de crear, mover, redimensionar, cambiar de
  recurso, eliminar o abrir el editor.

La edición, confirmación y descarte viven en el host, compuesto con
`lm-popover`, `lm-dialog` o `lm-drawer` y los pickers de fecha, hora, rango y
zona horaria existentes. El scheduler no abre overlays propios ni guarda
borradores de formulario.

### Validación y conflictos

El host valida solapes de negocio, capacidad, límites de disponibilidad,
recurrencia y permisos. El scheduler solo calcula la geometría de layout (qué
eventos se solapan visualmente para columnas o apilado) y muestra el estado que
el host marca con `conflict`, `locked`, `status` o `slots[].status`. No rechaza
ni modifica eventos por su cuenta.

### Tiempo, zona horaria y DST

- Los eventos con hora usan instantes ISO 8601 absolutos (`Z` o offset
  explícito) en `start`/`end`. Los eventos de todo el día usan fechas flotantes
  `YYYY-MM-DD`, con inicio inclusivo y fin exclusivo. Un fin de todo el día no
  ocupa el día indicado.
- `timeZone` es la única zona de visualización en v1. Cambiarla recoloca la
  cuadrícula y los eventos sin reescribir los strings del modelo. El host puede
  cambiar de zona con `lm-timezone-picker`; el componente no la modifica.
- Los cálculos usan `Intl.DateTimeFormat` y `Intl.Locale` (o utilidades
  compatibles sin dependencias). El eje de un día local con cambio de horario
  representa su línea temporal real: 23 horas al adelantar y 25 al atrasar,
  omitiendo o repitiendo la hora afectada. Las horas locales inexistentes se
  normalizan hacia delante y las ambiguas se resuelven a la primera ocurrencia
  para selección y snapping.
- Si `timeZone` está vacío o no es IANA válido, se usa la zona resuelta del
  entorno y `UTC` como fallback SSR. Para SSR determinista el host debe asignar
  `timeZone` explícitamente.

La edición multi-zona (varias zonas simultáneas) y la expansión de reglas
quedan fuera de v1.

### Recurrencia

El host expande las reglas recurrentes y entrega una instancia concreta por
ocurrencia en `events`. Cada instancia puede incluir
`recurrence: { seriesId, rule?, label? }` como resumen; el scheduler muestra el
indicador y la etiqueta localizada, pero no parsea RRULE, no expande
excepciones ni edita series completas. La UI de repetición y su confirmación
pertenecen al editor del host.

### Accesibilidad, responsive y theming

- `agenda` es una lista/tabla semántica equivalente; `role="grid"` solo se usa
  si la cuadrícula implementa navegación completa por celdas, encabezados
  correctos y gestión de foco. El foco se conserva al mover el evento o al
  refrescar el modelo; si el elemento activo desaparece, pasa a la celda o fila
  equivalente. Al abrir/cerrar el editor del host se restaura el foco al
  evento o hueco de origen.
- Navegación por teclado: flechas entre franjas, días y recursos; `Enter` o
  `Espacio` selecciona/activa; `Alt+flechas` mueve el evento enfocado;
  `Alt+Shift+flechas` lo redimensiona; `Supr`/`Retroceso` solicita eliminación;
  `Escape` cancela el gesto o la selección. En RTL las flechas horizontales
  siguen la dirección visual.
- Los cambios de rango/vista y las acciones de edición se anuncian en una
  región viva localizada. Estado, conflicto, recurrencia y bloqueo no dependen
  solo del color: incluyen texto/icono accesible y estado expuesto a tecnología
  asistiva.
- El layout usa propiedades lógicas, container queries, tokens semánticos y el
  contrato `data-viewport`. No usa `@media` para layout ni `window.innerWidth`.
  En `mobile` las vistas de cuadrícula se repliegan a lista vertical sin scroll
  bidimensional inaccesible, conservando rango, vista activa y acciones.
- Se respetan tokens de densidad `sm`/`md`/`lg`, temas claro/oscuro, RTL,
  `forced-colors`, `prefers-reduced-motion` y zoom de texto. Todos los textos
  pasan por `msg()` con ids estables y los formatos por utilidades de
  localización.

### Presupuesto y virtualización

No se añade virtualización en v1. Si se necesita para muchas filas o eventos,
será opt-in y no cambiará el contrato del modelo. Cada entry point tiene su
presupuesto propio en `.size-limit.json`; los subelementos pueden heredar el del
scheduler cuando corresponda.

## Alternativas consideradas

- **Receta con `lm-calendar` + `lm-time-list`**: duplica geometría, solapes,
  arrastre, teclado y accesibilidad en cada host. Se conserva como composición
  para editores, no como implementación de la vista.
- **Integrar una librería de calendario completa (tipo FullCalendar)**: añade
  peso y dependencias al agregado y reduce el control de theming, tokens y
  accesibilidad propia.
- **Extender `lm-calendar`**: mezcla selección de fechas con planificación de
  recursos, recurrencia y DST, y complica su API actual.
- **Reutilizar el contrato de Gantt**: Gantt trabaja tareas y dependencias a
  escala de días; no cubre minutos, recursos, disponibilidad ni reservas.
- **Modelo declarativo por hijos slotted**: obliga a inferir estado de nodos
  DOM, complica actualizaciones controladas y choca con la guía de composición.
  Se prefieren propiedades JSON y slots solo para chrome.
- **Adaptador de arrastre externo**: una dependencia pesada innecesaria para
  Pointer Events nativos con captura y cancelación.
- **Scheduler monolítico con editor, persistencia y recurrencia**: acopla el
  backend y reduce la composición con overlays y formularios existentes.

## Consecuencias

- El scheduler queda dividido en un contrato de modelo, helpers puros y
  elementos presentacionales; las apps conservan persistencia, validación,
  editor y expansión de recurrencia.
- Las fases posteriores implementan geometría y utilidades, contenedor y vistas,
  recursos/eventos/slots, interacciones y editor compuesto, documentación con
  demo y presupuesto.
- Los tests deben cubrir solapes, días de 23/25 horas, RTL, viewports, axe,
  teclado y cancelación de gestos. La superficie pública se documenta en
  [`docs/components/scheduler.md`](../components/scheduler.md) y en el CEM.
