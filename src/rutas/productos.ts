import { Router } from 'express';
import { borrarProducto, crearProducto, existeCooperativa, productosDeCooperativa } from '../datos/productos.js';
import { soloAdmin } from '../middlewares/soloAdmin.js';

export const rutasProductos = Router();

function enteroPositivo(valor: unknown): number | null {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : null;
}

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
  if (!existeCooperativa(cooperativaId)) {
    res.status(404).json({ error: 'Cooperativa no encontrada' });
    return;
  }
  const precioMax = Number(req.query.precioMax);
  const lista = productosDeCooperativa(cooperativaId, pagina).filter((p: any) => !req.query.precioMax || p.precio <= precioMax);
  res.json(lista);
});

// POST /productos: alta de un producto nuevo
rutasProductos.post('/productos', (req, res) => {
  try {
    const nuevo = crearProducto(req.body);
    res.status(201).json(nuevo);
  } catch (error: any) {
    res.status(500).json({ error: error.message, stack: error.stack });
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
