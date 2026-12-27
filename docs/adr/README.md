# Architecture Decision Records

Un ADR documenta una decisión de arquitectura que afecta a varias fases o que es cara de revertir. Las decisiones de producto y de proceso viven en [`PLAN.md`](../../PLAN.md#15-decisiones-de-diseño-y-proceso); aquí se registran las arquitectónicas y las que cambian el rumbo del proyecto.

## Cuándo escribir uno

- Se elige una tecnología, un patrón o un contrato que condiciona varios componentes.
- Se toma una decisión que alguien podría cuestionar dentro de seis meses.
- Se reemplaza una decisión anterior.

No hace falta un ADR para cada componente ni para detalles de implementación.

## Estados

- `propuesto`: en discusión.
- `aceptado`: vigente.
- `reemplazado por ADR-NNNN`: sustituido por otro.
- `obsoleto`: ya no aplica.

Los ADR son inmutables: no se edita el contenido de uno aceptado; se corrige con otro que lo reemplace.

## Formato

```markdown
# ADR NNNN — Título

- Fecha: YYYY-MM-DD
- Estado: propuesto | aceptado | reemplazado por ADR-NNNN
- Decisores:

## Contexto

Qué problema hay y qué restricciones aplican.

## Decisión

Qué se decide, en presente y sin ambigüedad.

## Alternativas consideradas

Qué otras opciones había y por qué se descartaron.

## Consecuencias

Qué se gana, qué se pierde y qué trabajo implica.
```

## Índice

| ADR                                          | Título                                     | Estado   |
| -------------------------------------------- | ------------------------------------------ | -------- |
| [0001](./0001-implementacion-propia.md)      | Implementación propia, sin portar Shoelace | Aceptado |
| [0002](./0002-contrato-de-viewport.md)       | Contrato de viewport y responsividad       | Aceptado |
| [0003](./0003-presentaciones-adaptativas.md) | Presentaciones adaptativas de overlays     | Aceptado |
| [0004](./0004-bottom-sheet-unico.md)         | Una sola primitiva para bottom sheets      | Aceptado |
| [0005](./0005-router.md)                     | Router propio con URLPattern               | Aceptado |
| [0006](./0006-iconos-propios.md)             | Set de iconos propio                       | Aceptado |
| [0007](./0007-contenido-agnostico.md)        | Contenido agnóstico, editores y Markdown   | Aceptado |
| [0008](./0008-graficos-extensibles.md)       | Gráficos extensibles con renderers opt-in  | Aceptado |
| [0015](./0015-scheduler.md)                  | Contrato v1 de la familia `lm-scheduler`   | Aceptado |
| [0016](./0016-roadmap.md)                    | Contrato v1 de la familia `lm-roadmap`     | Aceptado |
| [0017](./0017-web-tree-sitter.md)            | Parser WASM opt-in con web-tree-sitter     | Aceptado |
