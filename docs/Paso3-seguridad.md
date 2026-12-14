# Paso 3 · Seguridad: audit, secretos, OWASP y fix

## 1. `npm audit`

```text
found 0 vulnerabilities
```

Sin vulnerabilidades conocidas en el árbol de dependencias (dev incluido). Notas de cadena de suministro: el lockfile está versionado, el CI usa `npm ci` y los actions están pinneados por tag (`@v7`), no por SHA. Pinneados por SHA sería más estricto, pero no es un hallazgo del audit.

## 2. Búsqueda de secretos (árbol actual + historial completo)

Comandos usados:

```bash
git grep -nEi "clave-pagos|api[_-]?key|secret|password|passwd|ghp_|AKIA[0-9A-Z]{16}" -- .
git log --all -p | rg "clave-pagos|TOKEN_ADMIN\s*=|api[_-]?key|secret|password|ghp_|AKIA|BEGIN .*PRIVATE KEY"
git ls-files | rg "\.env|\.pem$|\.key$|\.p12$"
```

| Archivo / commit | Rama | Qué es | Estado |
|---|---|---|---|
| `src/config.ts` en `c565797` | `feat/filtro-precio` (PR #1, también en `origin`) | `clave: 'clave-pagos-produccion-7f3a9c21e4b0'` hardcodeada, sin uso | Eliminada en `6bda64f`; reconstruida leyendo `PAGOS_CLAVE` del entorno. La clave vieja sigue en el historial: hay que revocarla y purgar el historial. |
| `.env` local | no versionado (`.gitignore`) | `TOKEN_ADMIN` y `PAGOS_CLAVE` nuevas y rotadas (48 y 43 caracteres) | Creado y confirmado con `git check-ignore`. |
| `.env.example` | `main` y rama actual | Placeholders de `PORT`, `TOKEN_ADMIN`, `PAGOS_URL` y `PAGOS_CLAVE` | Sin valores reales. |
| `tests/*.test.ts` | ambas | `TOKEN_ADMIN = 'token-de-prueba'` | Fixture de test, no es secreto. |
| `docs/openapi.yaml` | `main` | `AdminToken` declarado como `apiKey` en header | Esquema, sin valor. |

Conclusión: el árbol actual no tiene secretos reales; el único hallazgo es la credencial de pagos del PR #1, ya removida del HEAD de la rama y reemplazada por una clave nueva en `.env`. Como la vieja estuvo pusheada, debe considerarse comprometida y revocarse en la pasarela.

## 3. Review OWASP Top 10:2025 de los endpoints

### Rama actual (`feat/paso1-pedidos-stock`)

| Endpoint | Riesgo | Categoría 2025 | Estado |
|---|---|---|---|
| `GET /productos` | Catálogo público, sin auth (intencional). Sin rate limiting ni headers de seguridad. | A01 / A02 / A06 | Aceptable para la clase; rate limit y headers pendientes. |
| `DELETE /productos/:id` | Token estático en header, fail-closed. Comparación con `!==` (side channel de tiempo). Sin log de auditoría de borrados. | A01 / A07 / A09 | Control de acceso correcto; timing y auditoría pendientes. |
| `POST /pedidos` | `soloAdmin` presente y fail-closed; validación estricta del cuerpo (sin mass assignment), 400/409, 500 genérico, descuento atómico. | A01 / A05 / A10 | Bien. El modelo "solo admin compra" es una decisión de diseño (A06), no una vuln. |
| Global | Sin `helmet`/CSP; sin rate limiting; `console.error` como único log. | A02 / A09 | Pendiente, sin dependencias nuevas. |

### Rama del PR (`feat/filtro-precio`, antes del fix)

| Endpoint | Riesgo | Categoría 2025 | Estado |
|---|---|---|---|
| `soloAdmin` | **Fail-open**: si falta `TOKEN_ADMIN`, deja pasar. Comparación no constante. | **A01 / A07** | Corregido en `3250a88`. |
| `POST /productos` | **Sin `soloAdmin`**: cualquiera crea productos. | **A01** | Corregido en `3250a88`. |
| `POST /productos` | Mass assignment (`{ id }` pisa el id), sin validar cooperativa/nombre/precio, `any`. | A01 / A05 / A06 | Corregido al integrar en `main`: validación estricta sin campos extra ni `id`, cooperativa existente (`404`), stock ≥ 0. |
| `POST /productos` | `500` con `error.message` y `stack`; 500 para errores del cliente. | **A02 / A10** | Corregido: se quitó el `try/catch` y responde el manejador global. |
| `GET /productos?precioMax=` | `Number(...)` sin validar: `abc` → `200 []`; negativos y repetidos raros; filtra **después** de paginar. | A05 / A06 | Corregido al integrar en `main`: `400` si es inválido y filtro antes del slice de paginación. |
| `src/config.ts` | Credencial de producción versionada. | **A04** | Eliminada en `6bda64f`; rotar clave. |

## 4. Vulnerabilidad corregida (test rojo → verde)

**Vulnerabilidad:** control de acceso roto (OWASP A01:2025) en el PR #1: `soloAdmin` fallaba abierto sin `TOKEN_ADMIN` y `POST /productos` no tenía middleware de autorización.

**Test que falla antes** (`tests/productos.test.ts`, rama `feat/filtro-precio`):

```text
FAIL  control de acceso > sin TOKEN_ADMIN configurado: DELETE responde 401 y no borra
FAIL  control de acceso > sin TOKEN_ADMIN configurado: POST /productos responde 401
FAIL  control de acceso > POST /productos sin token: 401 y no crea el producto
FAIL  control de acceso > POST /productos con token incorrecto: 401
Test Files  1 failed (1)
Tests       4 failed | 9 passed (13)
```

**Fix** (`3250a88`):
- `soloAdmin` vuelve a fail-closed: sin `TOKEN_ADMIN` configurado, `401`.
- Comparación en tiempo constante con `crypto.timingSafeEqual` y chequeo de longitud.
- `POST /productos` pasa por `soloAdmin`.
- Se elimina el `try/catch` que filtraba `error.message` y `stack`; el error lo maneja el manejador global.

**Después del fix:**

```text
Test Files  1 passed (1)
Tests       13 passed (13)
```

Además, `6bda64f` elimina `src/config.ts` con la credencial hardcodeada y actualiza el doc del PR.

### Correcciones al integrar la rama en `main`

Al resolver el merge de `feat/paso1-pedidos-stock` se cerraron los riesgos que quedaban del PR:

- `GET /productos`: `precioMax` se valida antes de consultar (`400` si no es un entero positivo, incluidos `0`, negativos, decimales y parámetros repetidos) y el filtro se aplica en la capa de datos **antes** del `slice` de paginación (`productosDeCooperativa`).
- `POST /productos`: `validarCrearProducto` rechaza campos fuera del contrato (incluido `id`, fin del mass assignment), exige cooperativa existente (`404`), nombre no vacío, precio numérico > 0 y stock entero ≥ 0 (0 por defecto).
- El id del producto nuevo se calcula como `max(id) + 1`, así no colisiona después de un `DELETE`.
- `rechazarClavesNoPermitidas` se movió a `src/validaciones/campos.ts` y lo comparten pedidos y productos.

Tests: `tests/productos.bordes.test.ts` cubre `precioMax` inválido, filtro antes de paginar, cuerpos inválidos, mass assignment, cooperativa inexistente y el id sin colisión; el test de filtro de `tests/productos.test.ts` ahora verifica el resultado. `npm test`: **90 tests en verde**; `lint` y `build` OK.

## 5. Riesgos que quedan abiertos

- Registrar la `PAGOS_CLAVE` nueva en la pasarela y **revocar** `clave-pagos-produccion-7f3a9c21e4b0`; purgar el historial (`git filter-repo`/BFG) si el repo se comparte.
- `GET /productos` y las rutas de escritura sin rate limiting.
- Sin headers de seguridad (`helmet`) y sin log de auditoría de accesos denegados.
- El token de admin sigue siendo estático y compartido: sin rotación ni permisos por cooperativa (A01/A07).

## 6. Uso de `.env`

`npm run dev` arranca con `node --env-file-if-exists=.env`, así que las variables de `.env` llegan al proceso y los hijos que levanta `tsx watch`. En los tests no se carga el archivo: cada test define su propio `TOKEN_ADMIN`, y `configPagos()` se prueba con `PAGOS_URL`/`PAGOS_CLAVE` inyectadas.

```text
PORT=3000
TOKEN_ADMIN=<token rotado>
PAGOS_URL=https://pagos.feria-andina.example/api
PAGOS_CLAVE=<clave rotada>
```

`.env` está ignorado por git (confirmado con `git check-ignore -v .env`). `.env.example` queda con placeholders para que otro entorno sepa qué variables hacen falta.
