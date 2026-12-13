# Paso 2 · Refactor

## 1. Diagnóstico de code smells

Archivo analizado: `src/validaciones/pedidos.ts` (sin cambios en este paso, solo lectura).

| # | Smell | Evidencia |
|---|---|---|
| 1 | Función larga con muchas responsabilidades | `validarCrearPedido` tenía 57 líneas y validaba cuerpo, claves, cooperativa, lista e ítems. |
| 2 | Código duplicado | El bloque "claves permitidas" estaba escrito dos veces (cuerpo e ítems). |
| 3 | Guard repetido | El chequeo "objeto no nulo y no arreglo" aparecía dos veces. |
| 4 | Casting inseguro | `cuerpo as Record<string, unknown>` e `item as Record<…>` en lugar de un type guard. |
| 5 | Excepciones dentro de un `map` | El `map` se usaba como `forEach`; si fallaba un ítem, el arreglo parcial se descartaba. |
| 6 | Tipos de dominio en el módulo de validación | `CrearPedidoSolicitud` vivía en validaciones y `src/datos/pedidos.ts` lo importaba desde ahí (dependencia al revés). |
| 7 | Lógica duplicada con otro archivo | `esEnteroPositivoSeguro` repetía la idea de `enteroPositivo` de `src/rutas/productos.ts` con semántica distinta (estricta vs. coercitiva) y sin aclararlo en el nombre. |
| 8 | Chequeo redundante | `Number.isInteger` antes de `Number.isSafeInteger`, que ya implica entero. |
| 9 | Constantes recreadas por request | Los `new Set([...])` se armaban en cada llamada. |

## 2. Refactor 1 · `a38cce5`

`refactor: extraer guards y dividir la validacion de pedidos`

- `esRegistro()` reemplaza los dos chequeos manuales y evita los `as`.
- `rechazarClavesNoPermitidas()` unifica el bucle duplicado y recibe el contexto (`''` o `' en items'`).
- `validarItemPedido()` saca la validación de cada ítem de `validarCrearPedido`.
- `validarCrearPedido` pasa a leer como una lista de pasos y usa `for...of` en vez de un `map` con excepciones.
- Las claves permitidas quedan como constantes de módulo.
- Los mensajes de error y el orden de validación no cambian: los 63 tests siguen en verde.

## 3. Refactor 2 · `refactor: mover tipos de pedidos y unificar validacion de enteros`

- `src/types/pedidos.ts`: `ItemPedidoSolicitud`, `CrearPedidoSolicitud`, `ItemPedido` y `Pedido` salen de validaciones y de datos. `src/datos/pedidos.ts` ya no depende de una capa de validación para tipar.
- `src/validaciones/campos.ts`: `esRegistro()`, `esEnteroPositivo()` (estricta, para cuerpos JSON) y `enteroPositivo()` (coercitiva, para query y params).
- `src/rutas/productos.ts` deja de tener su copia local de `enteroPositivo`.
- `Number.isSafeInteger` reemplaza al par redundante `isInteger` + `isSafeInteger`.
- Comportamiento sin cambios: 63 tests en verde.

## 4. Verificación

```text
Test Files  5 passed (5)
Tests       63 passed (63)
Cobertura   97,10% statements · 94,36% branches · 100% functions · 96,87% lines
```

`npm run lint` y `npm run test` en verde después de cada commit.

## 5. Commits de la rama

1. `feat: POST /pedidos con control de stock y tests de casos borde` (base del Paso 1)
2. `a38cce5 refactor: extraer guards y dividir la validacion de pedidos`
3. `refactor: mover tipos de pedidos y unificar validacion de enteros`

Quedan smells menores sin tocar a propósito: el estado global en memoria de `src/datos/*` (cambiarlo a repositorio inyectable es un refactor más grande, para otra iteración) y la rama de error 500 sin cubrir.
