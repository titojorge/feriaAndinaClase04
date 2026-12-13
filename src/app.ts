import express, { type NextFunction, type Request, type Response } from 'express';
import { rutasPedidos } from './rutas/pedidos.js';
import { rutasProductos } from './rutas/productos.js';

export const app = express();
app.use(express.json());
app.use(rutasProductos);
app.use(rutasPedidos);

// Errores de la solicitud (por ejemplo JSON malformado): 4xx sin filtrar detalles.
// Errores no previstos: mensaje genérico al cliente y detalle al log.
app.use(
  (
    error: Error & { status?: number; statusCode?: number },
    _req: Request,
    res: Response,
    _next: NextFunction,
  ) => {
    const estado = error.status ?? error.statusCode;
    if (estado !== undefined && estado >= 400 && estado < 500) {
      res.status(estado).json({ error: 'Solicitud inválida' });
      return;
    }
    console.error(error);
    res.status(500).json({ error: 'Error interno' });
  },
);
