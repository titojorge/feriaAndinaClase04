import { Router } from 'express';
import { crearPedido } from '../datos/pedidos.js';
import { ErrorSolicitud } from '../errores.js';
import { soloAdmin } from '../middlewares/soloAdmin.js';
import { validarCrearPedido } from '../validaciones/pedidos.js';

export const rutasPedidos = Router();

// POST /pedidos: confirma un pedido y descuenta stock de forma atómica.
rutasPedidos.post('/pedidos', soloAdmin, (req, res) => {
  try {
    const solicitud = validarCrearPedido(req.body);
    const pedido = crearPedido(solicitud);
    res.status(201).json(pedido);
  } catch (error) {
    if (error instanceof ErrorSolicitud) {
      res.status(error.estado).json({ error: error.message });
      return;
    }
    console.error(error);
    res.status(500).json({ error: 'Error interno' });
  }
});
