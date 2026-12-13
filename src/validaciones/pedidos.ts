import { ErrorSolicitud } from '../errores.js';

export interface ItemPedidoSolicitud {
  productoId: number;
  cantidad: number;
}

export interface CrearPedidoSolicitud {
  cooperativaId: number;
  items: ItemPedidoSolicitud[];
}

const CLAVES_PEDIDO = new Set(['cooperativaId', 'items']);
const CLAVES_ITEM = new Set(['productoId', 'cantidad']);

function esEnteroPositivoSeguro(valor: unknown): valor is number {
  return (
    typeof valor === 'number' &&
    Number.isInteger(valor) &&
    Number.isSafeInteger(valor) &&
    valor > 0
  );
}

function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function rechazarClavesNoPermitidas(
  registro: Record<string, unknown>,
  permitidas: Set<string>,
  contexto: string,
): void {
  for (const clave of Object.keys(registro)) {
    if (!permitidas.has(clave)) {
      throw new ErrorSolicitud(400, `El campo "${clave}" no está permitido${contexto}`);
    }
  }
}

function validarItemPedido(
  item: unknown,
  indice: number,
  idsVistos: Set<number>,
): ItemPedidoSolicitud {
  if (!esRegistro(item)) {
    throw new ErrorSolicitud(400, `El item ${String(indice + 1)} debe ser un objeto válido`);
  }

  rechazarClavesNoPermitidas(item, CLAVES_ITEM, ' en items');

  if (!esEnteroPositivoSeguro(item.productoId)) {
    throw new ErrorSolicitud(400, 'El productoId de cada item debe ser un entero positivo');
  }
  if (!esEnteroPositivoSeguro(item.cantidad)) {
    throw new ErrorSolicitud(400, 'La cantidad de cada item debe ser un entero positivo');
  }
  if (idsVistos.has(item.productoId)) {
    throw new ErrorSolicitud(400, 'No se permiten productos duplicados en el pedido');
  }
  idsVistos.add(item.productoId);

  return {
    productoId: item.productoId,
    cantidad: item.cantidad,
  };
}

/**
 * Valida el cuerpo de POST /pedidos antes de tocar los datos.
 * Regla: cooperativaId entero positivo, al menos un ítem, productoId y cantidad
 * enteros positivos y sin productos duplicados.
 */
export function validarCrearPedido(cuerpo: unknown): CrearPedidoSolicitud {
  if (!esRegistro(cuerpo)) {
    throw new ErrorSolicitud(400, 'El cuerpo de la solicitud debe ser un objeto JSON válido');
  }

  rechazarClavesNoPermitidas(cuerpo, CLAVES_PEDIDO, '');

  if (!esEnteroPositivoSeguro(cuerpo.cooperativaId)) {
    throw new ErrorSolicitud(400, 'El campo cooperativaId debe ser un entero positivo');
  }

  if (!Array.isArray(cuerpo.items) || cuerpo.items.length === 0) {
    throw new ErrorSolicitud(400, 'El pedido debe incluir al menos un item');
  }

  const idsVistos = new Set<number>();
  const items: ItemPedidoSolicitud[] = [];
  for (const [indice, item] of cuerpo.items.entries()) {
    items.push(validarItemPedido(item, indice, idsVistos));
  }

  return {
    cooperativaId: cuerpo.cooperativaId,
    items,
  };
}
