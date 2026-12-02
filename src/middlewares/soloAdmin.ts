import type { NextFunction, Request, Response } from 'express';

// Las rutas que modifican datos exigen el token de administración (variable de entorno TOKEN_ADMIN).
// Si no hay TOKEN_ADMIN configurado (por ejemplo, en local), se deja pasar para poder probar.
export function soloAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = req.header('x-token-admin');
  if (process.env.TOKEN_ADMIN && token !== process.env.TOKEN_ADMIN) {
    res.status(401).json({ error: 'No autorizado' });
    return;
  }
  next();
}
