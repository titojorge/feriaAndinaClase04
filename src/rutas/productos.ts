import { Router } from 'express';
import { borrarProducto, crearProducto, existeCooperativa, productosDeCooperativa } from '../datos/productos.js';
import { ErrorSolicitud } from '../errores.js';
import { soloAdmin } from '../middlewares/soloAdmin.js';
import { enteroPositivo } from '../validaciones/campos.js';
import { validarCrearProducto } from '../validaciones/productos.js';

export const rutasProductos = Router();

// GET /productos?coop=3&pagina=1&precioMax=20000
rutasProductos.get('/productos', (req, res) => {
  const cooperativaId = enteroPositivo(req.query.coop);
  if (cooperativaId === null) {
    res.status(400).json({ error: 'cooperativaId inválido' });
    return;
  }
  const pagina = req.query.pagina === undefined ? 1 : enteroPositivo(req.query.pagina);
  if (pagina === null) {
    res.status(400).json({ error: 'pagina inválida' });
    return;
  }
  const precioMax =
    req.query.precioMax === undefined ? undefined : enteroPositivo(req.query.precioMax);
  if (precioMax === null) {
    res.status(400).json({ error: 'precioMax inválido' });
    return;
  }
  if (!existeCooperativa(cooperativaId)) {
    res.status(404).json({ error: 'Cooperativa no encontrada' });
    return;
  }
  res.json(productosDeCooperativa(cooperativaId, pagina, precioMax));
});

// POST /productos: alta de un producto nuevo (solo administración)
rutasProductos.post('/productos', soloAdmin, (req, res) => {
  try {
    const datos = validarCrearProducto(req.body);
    if (!existeCooperativa(datos.cooperativaId)) {
      res.status(404).json({ error: 'Cooperativa no encontrada' });
      return;
    }
    res.status(201).json(crearProducto(datos));
  } catch (error) {
    if (error instanceof ErrorSolicitud) {
      res.status(error.estado).json({ error: error.message });
      return;
    }
    console.error(error);
    res.status(500).json({ error: 'Error interno' });
  }
});

// DELETE /productos/:id (solo administración)
rutasProductos.delete('/productos/:id', soloAdmin, (req, res) => {
  const id = enteroPositivo(req.params.id);
  if (id === null) {
    res.status(400).json({ error: 'id inválido' });
    return;
  }
  if (!borrarProducto(id)) {
    res.status(404).json({ error: 'Producto no encontrado' });
    return;
  }
  res.status(204).end();
});
