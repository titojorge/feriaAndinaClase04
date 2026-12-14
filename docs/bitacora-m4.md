# Bitácora M4 · Calidad antes del deploy

## Tests

- Regla elegida: un pedido no puede vender más stock del que hay. Cada ítem debe cumplir `cantidad <= stock` de un producto de la cooperativa; si no alcanza, `409` y no se descuenta stock de ningún ítem (atomicidad).
- Casos borde de la IA (✅ validados / ❌ descartados): ✅ `cantidad` 0, negativa, decimal, string y fuera del rango entero seguro → `400`; ✅ `cantidad = stock` → `201` y stock en 0; ✅ `cantidad = stock + 1` → `409`; ✅ stock 0 → `409` y recompra tras agotar → `409`; ✅ atomicidad con varios ítems; ✅ producto duplicado; ✅ producto de otra cooperativa; ✅ producto o cooperativa inexistente; ✅ `items` vacío, no-arreglo, `null` o texto; ✅ campos extra en el body y en los ítems; ✅ JSON malformado → `400` (antes daba `500`); ✅ sin token → `401`. ❌ Descartados por no aplicar: precio mayorista, reserva de stock durante el pago, stock por sucursal, stock por variante, lote/vencimiento, backorder y devoluciones (el modelo y el negocio no los tienen). ❌ No cubiertos: stock negativo en los datos (no hay endpoint que lo permita) y concurrencia real sobre la última unidad (datos en memoria sin lock).
- Qué mostró la cobertura: **95,65% statements · 93,63% branches · 100% functions · 95,4% lines** en `main` (90 tests, 6 archivos). Sin cubrir: rama `500` del manejador global (`src/app.ts` 24-25), `catch` no controlado de `POST /pedidos` (`src/rutas/pedidos.ts` 20-21), la rama inalcanzable del `reduce` que calcula el id máximo (`src/datos/pedidos.ts` 57), el guard de cuerpo no-objeto de `validarCrearProducto` (`src/validaciones/productos.ts` 15) y la rama `500` del alta (`src/rutas/productos.ts` 49-50). El caso "JSON malformado" destapó que el manejador devolvía `500` donde correspondía `400`.

## Refactors

| Smell | Archivo | Commit |
|---|---|---|
| Función larga con 5 responsabilidades y validación anidada | `src/validaciones/pedidos.ts` | `a38cce5` |
| Bucle de "claves permitidas" duplicado (body e ítems) | `src/validaciones/pedidos.ts` | `a38cce5` |
| Guard "objeto no nulo / no arreglo" repetido y casts `as` | `src/validaciones/pedidos.ts` | `a38cce5` |
| `map` usado como `forEach` con excepciones | `src/validaciones/pedidos.ts` | `a38cce5` |
| `Set` de claves recreado en cada request | `src/validaciones/pedidos.ts` | `a38cce5` |
| Tipos de dominio en la capa de validación (import invertido) | `src/validaciones/pedidos.ts`, `src/datos/pedidos.ts` | `29f1c76` |
| Entero positivo duplicado (estricto vs. coercitivo) | `src/rutas/productos.ts`, `src/validaciones/campos.ts` | `29f1c76` |
| `Number.isInteger` redundante antes de `isSafeInteger` | `src/validaciones/campos.ts` | `29f1c76` |

## Code review (PR: https://github.com/titojorge/feriaAndinaClase04/pull/1)

| Comentario de la IA | Veredicto | Motivo |
|---|---|---|
| Secreto hardcodeado en `src/config.ts` | 🟢 Correcto | Credencial de producción en el código y además sin uso; va a variables de entorno. |
| `soloAdmin` falla abierto sin `TOKEN_ADMIN` | 🟢 Correcto | Si falta la variable, todas las rutas de escritura quedaban sin autenticación. |
| `POST /productos` no exige `soloAdmin` | 🟢 Correcto | Faltaba el middleware que el repo exige para POST/PUT/DELETE. |
| `POST /productos` sin validación y con mass assignment | 🟢 Correcto | No valida cooperativa, nombre ni precio, y el body puede pisar el `id`. |
| `500` con `error.message` y `stack` | 🟢 Correcto | Filtra detalles internos y usa `500` para errores del cliente. |
| `precioMax` sin validar | 🟢 Correcto | `NaN`, negativos y parámetros repetidos devuelven `200` con resultados raros en vez de `400`. |
| Filtro aplicado después de paginar | 🟢 Correcto | Solo filtra la página actual; los productos de páginas siguientes nunca aparecen. |
| IDs con `productos.length + 1` | 🟢 Correcto | Colisiona después de un `DELETE`; conviene `max(id) + 1`. |
| Tests que no prueban la regla | 🟢 Correcto | Solo miran el status; no cubren 400/404, persistencia ni auth. |
| `any` explícito en `crearProducto`, `catch` y el filtro | 🟢 Correcto | Viola la regla de TypeScript estricto del repo. |
| `req.query.precioMax` evaluado dentro del `filter` | 🟢 Correcto | Se vuelve a parsear en cada ítem; conviene parsearlo una vez. |
| El `beforeEach` con `TOKEN_ADMIN` oculta el fail-open | 🟡 Discutible | Es aprobable como está, pero faltaría el caso explícito sin `TOKEN_ADMIN`. |

- Mi observación: habia observado los tipos any en la recepcion de parametros en un par de funciones pero la IA lo menciono tambien, asi como tambien compartir la contraseña en el codigo. 

## Seguridad

- npm audit: `found 0 vulnerabilities` (dependencias de producción y desarrollo).
- Vulnerabilidad corregida: control de acceso roto en el PR #1 (`soloAdmin` fail-open sin `TOKEN_ADMIN` y `POST /productos` sin middleware). Se restauró el fail-closed, se pasó la comparación del token a `crypto.timingSafeEqual`, la ruta de alta quedó protegida y se eliminaron el `500` con `stack` y la clave hardcodeada (categoría OWASP: **A01:2025 Broken Access Control**, con A07, A02 y A04 de arrastre). La credencial vieja quedó fuera del HEAD y se reemplazó por una clave rotada en `.env`.
- Test que lo demuestra: `tests/productos.test.ts` en `feat/filtro-precio`, 4 casos de control de acceso (sin `TOKEN_ADMIN`, alta sin token, token incorrecto y alta con token). Antes del fix: `4 failed | 9 passed`; después: `13 passed`. Fix en `3250a88`, secreto eliminado en `6bda64f`. Al integrar la rama en `main` se cerraron además `precioMax` sin validar, el filtro después de paginar y el mass assignment del alta, con tests en `tests/productos.bordes.test.ts` (90 tests en verde). Falta revocar la clave vieja en la pasarela y purgar el historial.
