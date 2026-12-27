# ADR 0015 — Familia `lm-scheduler` y contrato v1

## Estado

Aceptado.

## Contexto

Las agendas y reservas repiten cuadrícula horaria, carriles de recursos,
posicionamiento y solape de eventos, disponibilidad, navegación, cambio de zona
horaria, interacción cancelable y una alternativa semántica accesible. Lumbre
UI ya tiene las primitivas de fecha, hora, zona horaria y overlays, pero no un
contrato de scheduler. El RFC #359 lo separa explícitamente del Gantt (#350):
el scheduler organiza eventos con hora y minuto, recursos, disponibilidad y
reservas; el Gantt planifica tareas y dependencias a escala de días.

## Decisión

- El contrato v1 se publica con los tipos y la documentación; los cuatro
  elementos (`lm-scheduler`, `lm-scheduler-resource`, `lm-scheduler-event` y
  `lm-scheduler-slot`) se implementarán y publicarán en fases posteriores. El
  contenedor compondrá las piezas y estas también podrán usarse en
  composiciones propias con el mismo contrato.
- El modelo es JSON controlado por propiedades del host: `events`,
  `resources` y `slots`. El scheduler no muta ni persiste esos datos. Las piezas
  reciben un objeto `event`, `resource` o `slot` de solo lectura.
- Cada evento usa `id`, `title`, `start`, `end`, `allDay`, `resourceId`,
  `status`, `tone`/`color` y `metadata`. Los eventos con hora son instantes
  absolutos ISO 8601 con offset o `Z`; los eventos de todo el día usan fechas
  `YYYY-MM-DD` con fin exclusivo. Los recursos aportan `id`, `title`,
  `subtitle`, `tone`/`color` y `metadata`; los slots aportan `id`, `start`,
  `end`, `resourceId`, `status`, `title`, `tone`/`color` y `metadata`.
- Las vistas son `day`, `week`, `month` y `agenda`. `view`, `date`, `range`,
  `timeZone`, `locale`, `firstDayOfWeek` y `views` son propiedades escribibles;
  la navegación interna actualiza las propiedades y emite
  `lm-scheduler-date-change` y `lm-scheduler-view-change`, de modo que el host
  puede persistirlas o sobrescribirlas. La vista `agenda` es la alternativa
  semántica de los mismos eventos.
- Los recursos definen carriles en orden. Los eventos sin `resourceId` o con un
  id desconocido se muestran en un carril no asignado en lugar de descartarse.
  La estrategia de solape es configurable: `columns` (columnas proporcionales
  para eventos solapados) o `stack` (apilado visual con orden estable). Los
  eventos de todo el día usan empaquetado en filas.
- La zona horaria es solo de visualización: `timeZone` es un identificador IANA
  validado con `Intl` y nunca cambia los instantes del modelo. En v1 el eje
  diario es de reloj local de 24 horas; en el cambio de horario se omiten las
  horas inexistentes (primavera), la hora repetida (otoño) ocupa una sola
  posición y las selecciones ambiguas resuelven a la ocurrencia anterior. La
  ambigüedad de la hora repetida es una limitación explícita.
- La recurrencia queda fuera del scheduler: el host expande `RRULE` u otras
  reglas a instancias concretas y puede guardar el id de serie o la regla en
  `metadata`. El scheduler no interpreta reglas de recurrencia.
- Las interacciones son opt-in con `interactive` y cancelables:
  `lm-schedule-select`, `lm-schedule-open` y `lm-schedule-change` (crear, mover,
  redimensionar o cambiar de recurso). Prevenir el evento revierte la vista
  previa y conserva el foco. La validación de solapes, límites, disponibilidad
  y permisos es responsabilidad del host; el scheduler solo valida la forma y
  el orden necesarios para renderizar. No hay persistencia ni editor propio.
- La edición se compone con `lm-date-picker`, `lm-time-picker`,
  `lm-timezone-picker`, `lm-input`, `lm-select` y `lm-field` dentro de
  `lm-popover`, `lm-drawer` o `lm-dialog`, con confirmación de descarte para
  cambios sin guardar. La receta está en `docs/recipes/scheduler-editor.md`.
- El contrato v1 se documenta en `docs/components/scheduler.md` y se tipa en
  `packages/components/src/scheduler/scheduler-types.ts`, sin dependencias de
  calendario ni acceso a DOM. Las utilidades puras de geometría, solapes, DST
  y snapping se añadirán como módulos sin estado en fases posteriores.

## Alternativas consideradas

- **Receta solo con `lm-calendar` y `lm-time-list`**: duplicaría geometría,
  solapes, arrastre, teclado y accesibilidad en cada aplicación.
- **Integrar una librería de calendario completa (tipo FullCalendar)**: añade
  peso, dependencias y limita theming, tokens y control del contrato accesible.
- **Extender `lm-calendar` con eventos y recursos**: mezcla selección de fechas
  con planificación horaria y complica una API ya estable.
- **Componente monolítico con editor, persistencia y recurrencia**: acopla el
  scheduler al backend y pierde la composición con overlays y formularios.
- **Modelo declarativo por hijos como único contrato**: dificulta actualizar
  muchos eventos y recursos de forma atómica; se mantiene el JSON controlado y
  las piezas presentacionales para composición.

## Consecuencias

- El host asume la expansión de recurrencias, la validación de negocio y el
  guardado; el scheduler permanece presentacional, SSR-safe y determinista.
- Los carriles, columnas y agenda comparten el mismo modelo y las utilidades
  puras se podrán testear sin DOM.
- El cambio de hora repetida no distingue las dos ocurrencias en la cuadrícula
  v1; el modelo absoluto y la agenda conservan la información para el host.
- Cada elemento público requerirá su presupuesto de tamaño, entrada de paquete,
  demo, traducciones y pruebas en las fases de implementación.
