/**
 * Error de solicitud con un estado HTTP asociado (400, 404, 409…).
 * Las rutas lo traducen a una respuesta { error } sin exponer detalles internos.
 */
export class ErrorSolicitud extends Error {
  readonly estado: number;

  constructor(estado: number, mensaje: string) {
    super(mensaje);
    this.name = 'ErrorSolicitud';
    this.estado = estado;
  }
}
