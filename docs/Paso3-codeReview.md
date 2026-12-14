# Hallazgos para clasificar

## Bloqueantes (no mergear sin esto)
1. Secreto hardcodeado — src/config.ts agrega clave: 'clave-pagos-produccion-7f3a9c21e4b0'. Viola la regla "nada de secretos en el código" y es una credencial de producción en un repo. Además el archivo no se usa ("para el próximo PR"): es secreto + código muerto. Hay que rotar la clave y leerla de process.env. `CORRECTO, no se debe incorporar claves en el codigo.`
2. soloAdmin ahora falla abierto — pasó de if (!process.env.TOKEN_ADMIN || token !== …) a if (process.env.TOKEN_ADMIN && token !== …). Si en producción falta la variable, todas las rutas de escritura quedan sin auth. Es el peor cambio del PR y el doc lo vende como "para probar en local". `CORRECTO, debe aclarar que es obligatorio la incorporacion de la variable.`
3. POST /productos no exige soloAdmin — la regla del repo dice que POST/PUT/DELETE lo exigen. Hoy cualquiera da de alta productos. `CORRECTO, falta el midleware para la operacion HTTP.`
4. POST /productos sin validación y con mass assignment — crearProducto(req.body):
- no chequea que cooperativaId exista, que nombre no esté vacío ni que precio sea positivo;
- acepta { id: 1 } en el body y el spread pisa el id generado (podés duplicar/pisar productos);
- datos: any viola la regla de TypeScript estricto;
- un body {} devuelve 201 con un producto vacío. `CORRECTO, faltan validaciones basicas.`
5. Fuga de información en el error — res.status(500).json({ error: error.message, stack: error.stack }). Viola "nunca devolver stack" y además usa 500 para lo que sería un 400. Ya existe el manejador global en app.ts; esto lo esquiva. `CORRECTO, el error debe ser personalizado y nos mostrar informacion de la BD.`

## Altos (deberían resolverse en este PR)
6. precioMax sin validar — Number(req.query.precioMax): con ?precioMax=abc devuelve 200 [] (como si no hubiera productos), con negativos o parámetros repetidos también da resultados raros. Debería ser 400, validando antes de llamar a los datos. `CORRECTO, falta la validacion de tipo de Precio Max.`
7. El filtro se aplica después de paginar — productosDeCooperativa(...) ya hizo el slice, así que solo filtra la página actual: una página puede volver con menos de 20 ítems aunque haya más que cumplan, y productos de páginas siguientes nunca aparecen. El filtro va en la capa de datos, antes del slice. `CORRECTO, primero se filtra y luego se pagina.`
8. IDs colisionables — id: productos.length + 1 repite id después de un DELETE (con 5 productos, borrás el 3 → el nuevo recibe 5, que ya existe). Usar max(id) + 1 o un contador.
`CORRECTO, sobretodo porque se puede hacer bajas logicas`
9. Tests que no prueban nada — el de precioMax solo verifica 200; pasaría igual si no filtrara. El de POST solo verifica 201, no mira el body, la persistencia ni un solo caso inválido; y pasa justamente porque el POST no tiene auth. No cubren 400/404 ni el arreglo de soloAdmin. `CORRECTO, faltan codigos de respuestas en los test.`

## Medios / menores
10. (p: any) y catch (error: any) — mismo problema de la regla de no-any. `CORRECTO, no cumple con regla de typescript estricto`
11. req.query.precioMax se evalúa dentro del .filter en cada iteración; conviene parsearlo una vez. `CORRECTO, de esta manera se evita siempre buscar el parametro en el request.`
12. El beforeEach de los tests setea TOKEN_ADMIN, así que el cambio fail-open queda invisible para la suite. Falta el caso "sin token configurado".`DISCUTIBLE, se podria aprobar.`
