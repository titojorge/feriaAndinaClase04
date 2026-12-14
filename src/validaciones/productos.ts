import { ErrorSolicitud } from '../errores.js';
import type { CrearProductoSolicitud } from '../types/productos.js';
import { esEnteroPositivo, esRegistro, rechazarClavesNoPermitidas } from './campos.js';

const CLAVES_PRODUCTO = new Set(['cooperativaId', 'nombre', 'precio', 'stock']);

/**
 * Valida el cuerpo de POST /productos antes de tocar los datos.
 * Regla: solo se aceptan los campos del producto (nunca `id`), la cooperativa
 * debe ser un entero positivo, el nombre no puede estar vacío, el precio debe
 * ser un número mayor a 0 y el stock, si viene, un entero no negativo.
 */
export function validarCrearProducto(cuerpo: unknown): CrearProductoSolicitud {
  if (!esRegistro(cuerpo)) {
    throw new ErrorSolicitud(400, 'El cuerpo de la solicitud debe ser un objeto JSON válido');
  }

  rechazarClavesNoPermitidas(cuerpo, CLAVES_PRODUCTO, '');

  if (!esEnteroPositivo(cuerpo.cooperativaId)) {
    throw new ErrorSolicitud(400, 'El campo cooperativaId debe ser un entero positivo');
  }
  if (typeof cuerpo.nombre !== 'string' || cuerpo.nombre.trim() === '') {
    throw new ErrorSolicitud(400, 'El campo nombre es obligatorio');
  }
  if (typeof cuerpo.precio !== 'number' || !Number.isFinite(cuerpo.precio) || cuerpo.precio <= 0) {
    throw new ErrorSolicitud(400, 'El campo precio debe ser un número mayor a 0');
  }

  const stock = cuerpo.stock === undefined ? 0 : cuerpo.stock;
  if (typeof stock !== 'number' || !Number.isSafeInteger(stock) || stock < 0) {
    throw new ErrorSolicitud(400, 'El campo stock debe ser un entero mayor o igual a 0');
  }

  return {
    cooperativaId: cuerpo.cooperativaId,
    nombre: cuerpo.nombre.trim(),
    precio: cuerpo.precio,
    stock,
  };
}
