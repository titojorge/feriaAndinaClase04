# Paso 1 · Tests con casos borde (foco: stock)

**Rama:** `feat/paso1-pedidos-stock` (sale de `main`)

Para poder probar los casos borde de stock, en esta rama se agregó lo mínimo que faltaba en la base de la clase 4:

- `stock` en el modelo `Producto` (`src/datos/productos.ts`).
- `POST /pedidos` con validación del cuerpo (`src/validaciones/pedidos.ts`), regla de stock y descuento atómico (`src/datos/pedidos.ts`, `src/rutas/pedidos.ts`).

## 1. Lista de casos borde y validaciones

### 1.1 Stock y pedidos (lo central del paso)

| # | Caso borde / validación | ¿Aplica? | Dónde se prueba |
|---|---|---|---|
| 1 | `cantidad = 0` → `400` | Sí | `pedidos.unitarios.test.ts`, `pedidos.test.ts` |
| 2 | `cantidad` negativa (`-1`) → `400` | Sí | `pedidos.unitarios.test.ts`, `pedidos.test.ts` |
| 3 | `cantidad` decimal (`1.5`) → `400` | Sí | `pedidos.unitarios.test.ts`, `pedidos.test.ts` |
| 4 | `cantidad` como string (`"5"`) → `400` | Sí | `pedidos.unitarios.test.ts` |
| 5 | `cantidad` fuera del rango entero seguro (`2^53`) → `400` | Sí | `pedidos.unitarios.test.ts` |
| 6 | **Límite exacto:** `cantidad = stock` → `201` y stock queda en `0` | Sí | `pedidos.unitarios.test.ts`, `pedidos.test.ts` |
| 7 | **Límite superior:** `cantidad = stock + 1` → `409` sin descontar | Sí | `pedidos.unitarios.test.ts`, `pedidos.test.ts` |
| 8 | Producto con `stock = 0`: pedir 1 unidad → `409` | Sí | `pedidos.unitarios.test.ts`, `pedidos.test.ts` |
| 9 | Volver a comprar después de agotar el stock → `409` | Sí | `pedidos.unitarios.test.ts` |
| 10 | Varios ítems y uno sin stock → `409` y **no se descuenta ninguno** (atomicidad) | Sí | `pedidos.unitarios.test.ts`, `pedidos.test.ts` |
| 11 | Mismo producto repetido en el pedido → `400` | Sí | `pedidos.unitarios.test.ts` |
| 12 | Producto inexistente → `400` | Sí | `pedidos.test.ts` |
| 13 | Producto de otra cooperativa → `400` | Sí | `pedidos.unitarios.test.ts`, `pedidos.test.ts` |
| 14 | Cooperativa inexistente → `400` | Sí | `pedidos.test.ts` |
| 15 | `cooperativaId` `0`, `1.2` o negativo → `400` | Sí | `pedidos.unitarios.test.ts` |
| 16 | `items` vacío → `400` | Sí | `pedidos.unitarios.test.ts`, `pedidos.test.ts` |
| 17 | `items` que no es arreglo → `400` | Sí | `pedidos.unitarios.test.ts` |
| 18 | `item` `null`, texto o con campo extra → `400` | Sí | `pedidos.unitarios.test.ts` |
| 19 | Campo extra en el cuerpo (`extra: true`) → `400` | Sí | `pedidos.unitarios.test.ts` |
| 20 | Cuerpo `null`, arreglo o texto → `400` | Sí | `pedidos.unitarios.test.ts` |
| 21 | JSON malformado (`{`) → `400` (antes daba `500`) | Sí | `pedidos.test.ts` |
| 22 | Sin `x-token-admin` → `401` y no se ejecuta el pedido | Sí | `pedidos.test.ts` |
| 23 | `stock` negativo en los datos (dato corrupto) | ~~No se prueba~~ | No hay forma de dejarlo negativo desde la API; con `cantidad > stock` siempre da `409`. Queda como dato de entrada inválido del sistema. |
| 24 | Descuento por volumen / precio mayorista | **No aplica** | El modelo no tiene precios por cantidad. |
| 25 | Reserva de stock mientras se paga | **No aplica** | No hay carrito ni pagos en esta base. |
| 26 | Stock por sucursal o depósito | **No aplica** | Un solo depósito por cooperativa. |
| 27 | Stock por talle / variante | **No aplica** | El producto no tiene variantes. |
| 28 | Lote o vencimiento | **No aplica** | El modelo no maneja perecederos. |
| 29 | Backorder (vender sin stock) | **No aplica** | La regla del negocio es `409`. |
| 30 | Devolución que repone stock | **No aplica** | No existe endpoint de devoluciones. |
| 31 | Dos pedidos simultáneos por la última unidad (concurrencia) | ~~No cubierto~~ | Los datos son en memoria y no hay lock; un test de concurrencia real necesitaría la base. Anotado como riesgo. |

### 1.2 Otros bordes de la API de productos (aprovechados en el paso)

| Caso borde | ¿Aplica? | Dónde se prueba |
|---|---|---|
| `coop` ausente, `abc`, `0`, `-1`, `1.5` → `400` | Sí | `productos.test.ts`, `productos.bordes.test.ts` |
| `coop` inexistente → `404` | Sí | `productos.test.ts` |
| Cooperativa sin productos → `200` con `[]` | Sí | `productos.test.ts` |
| `pagina` `abc`, `0`, `-1`, `1.5` → `400` | Sí | `productos.bordes.test.ts` |
| Página fuera de rango → `200` con `[]` | Sí | `productos.bordes.test.ts` |
| `DELETE` con id `abc`, `0`, `-1`, `1.5` → `400` | Sí | `productos.bordes.test.ts` |
| `DELETE` id inexistente → `404` | Sí | `productos.bordes.test.ts` |
| `DELETE` sin token → `401` y no borra | Sí | `productos.test.ts` |
| `DELETE` con token → `204` y el producto desaparece | Sí | `productos.test.ts` |
| Filtro `precioMax` | **No aplica en esta rama** | Vive en `feat/filtro-precio`, no en `main`. |

## 2. Tests unitarios (mínimo 4 casos borde, con límites)

`tests/pedidos.unitarios.test.ts` prueba la regla de negocio sin HTTP:

- **Límite exacto:** cantidad igual al stock → se acepta y el stock queda en `0`.
- **Límite superior:** cantidad `stock + 1` → `409`, stock intacto y sin pedido.
- Stock `0` → `409`; recompra tras agotar → `409`.
- Validaciones de `cantidad` (0, negativa, decimal, string, fuera de rango seguro).
- `cooperativaId`, `productoId`, `items`, duplicados, campos extra y cuerpo inválido.
- Atomicidad multi-ítem: si falla uno, no se descuenta ninguno.
- Invariante interna: `descontarStock` de un producto inexistente lanza error.

## 3. Tests de integración de `POST /pedidos`

`tests/pedidos.test.ts` usa Supertest contra `app` y la **base de prueba** (`reiniciarDatos()` + `reiniciarPedidos()` antes de cada test):

- **Válido:** `201`, total calculado, ítems con nombre y precio unitario, stock descontado y pedido guardado.
- **Inválido:** `400` para producto de otra cooperativa, producto inexistente, `cantidad` `0` / `1.5`, `items` vacío, cooperativa inexistente y JSON malformado; en todos, sin pedido y sin tocar stock.
- **Sin stock:** `409` con `{ error: 'Sin stock suficiente' }`, sin pedido y sin descontar.
- Límite exacto (`201`, stock `0`), stock `0` (`409`), sin token (`401`) y atomicidad multi-ítem (`409`).

## 4. Cobertura

Correr con:

```bash
npm run test:coverage
```

Resultado (63 tests, 5 archivos):

```text
File              | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
------------------|---------|----------|---------|---------|------------------
All files         |   97.12 |     94.8 |     100 |   96.89 |
 src              |   88.23 |    84.61 |     100 |   88.23 |
  app.ts          |   81.81 |    71.42 |     100 |   81.81 | 24-25
 src/datos        |     100 |    91.66 |     100 |     100 |
  pedidos.ts      |     100 |      87.5 |     100 |     100 | 68
 src/rutas        |   94.44 |    94.44 |     100 |   94.44 |
  pedidos.ts      |   81.81 |       50 |     100 |   81.81 | 20-21
```

### Qué no está probado (y por qué)

- `src/app.ts` líneas 24-25: rama de error `500` del manejador global. No se fuerza un error inesperado desde HTTP para no dejar rutas de prueba en el código; se validó a mano la rama `4xx` (JSON malformado).
- `src/rutas/pedidos.ts` líneas 20-21: el `catch` de error no controlado de `POST /pedidos`. Mismo caso: haría falta inyectar una falla interna.
- `src/datos/pedidos.ts` línea 68: rama del `reduce` que calcula el id máximo cuando `pedido.id <= mayor`. Con ids siempre crecientes esa rama no se alcanza sin manipular el estado interno.
- Stock negativo en los datos: no hay endpoint que lo permita (ver caso 23).
- Concurrencia real sobre la última unidad: los datos son en memoria y sin lock (ver caso 31).

## 5. Hallazgo corregido con los tests

El caso "JSON malformado" reveló que el manejador global de errores devolvía `500` para un `400` de `express.json` (el error de parseo trae `status: 400`). Se ajustó `src/app.ts` para respetar el `4xx` del error y se agregó el test que lo fija.
