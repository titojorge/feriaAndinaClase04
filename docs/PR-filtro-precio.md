# PR: Filtro por precio y alta de productos

**Rama:** `feat/filtro-precio` → `main`

## Qué hace
- Agrega el filtro `precioMax` a `GET /productos` (ejemplo: `/productos?coop=1&precioMax=20000`).
- Agrega `POST /productos` para que las cooperativas den de alta productos.
- `POST /productos` exige el mismo `x-token-admin` que el resto de las rutas que modifican datos.
- La configuración de la pasarela de pagos se leerá de variables de entorno: no se versionan claves.

## Cómo se probó
- Tests nuevos para el filtro y para el alta. El pipeline está en verde ✅

## Notas
Lo generamos con el agente en un solo prompt: «Agregá un filtro por precio máximo y un endpoint para crear productos, con tests».
