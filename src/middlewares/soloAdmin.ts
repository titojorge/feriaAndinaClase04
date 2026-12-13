import { timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

// Las rutas que modifican datos exigen el token de administración (TOKEN_ADMIN).
// Si la variable no está configurada, se rechaza: el acceso nunca queda abierto
// por defecto. La comparación es en tiempo constante para no filtrar el token.
function tokenValido(recibido: string | undefined, esperado: string): boolean {
  if (recibido === undefined) {
    return false;
  }
  const recibidoBuffer = Buffer.from(recibido);
  const esperadoBuffer = Buffer.from(esperado);
  return (
    recibidoBuffer.length === esperadoBuffer.length &&
    timingSafeEqual(recibidoBuffer, esperadoBuffer)
  );
}

export function soloAdmin(req: Request, res: Response, next: NextFunction): void {
  const esperado = process.env.TOKEN_ADMIN;
  if (!esperado || !tokenValido(req.header('x-token-admin'), esperado)) {
    res.status(401).json({ error: 'No autorizado' });
    return;
  }
  next();
}
