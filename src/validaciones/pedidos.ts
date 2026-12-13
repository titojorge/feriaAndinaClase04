import { ErrorSolicitud } from '../errores.js';

export interface ItemPedidoSolicitud {
  productoId: number;
  cantidad: number;
}

export interface CrearPedidoSolicitud {
  cooperativaId: number;
  items: ItemPedidoSolicitud[];
}

function esEnteroPositivoSeguro(valor: unknown): valor is number {
  return (
    typeof valor === 'number' &&
    Number.isInteger(valor) &&
    Number.isSafeInteger(valor) &&
    valor > 0
  );
}

/**
 * Valida el cuerpo de POST /pedidos antes de tocar los datos.
 * Regla: cooperativaId entero positivo, al menos un ítem, productoId y cantidad
 * enteros positivos y sin productos duplicados.
 */
export function validarCrearPedido(cuerpo: unknown): CrearPedidoSolicitud {
  if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo)) {
    throw new ErrorSolicitud(400, 'El cuerpo de la solicitud debe ser un objeto JSON válido');
  }

  const registro = cuerpo as Record<string, unknown>;
  const clavesPermitidas = new Set(['cooperativaId', 'items']);
  for (const clave of Object.keys(registro)) {
    if (!clavesPermitidas.has(clave)) {
      throw new ErrorSolicitud(400, `El campo "${clave}" no está permitido`);
    }
  }

  if (!esEnteroPositivoSeguro(registro.cooperativaId)) {
    throw new ErrorSolicitud(400, 'El campo cooperativaId debe ser un entero positivo');
  }

  if (!Array.isArray(registro.items) || registro.items.length === 0) {
    throw new ErrorSolicitud(400, 'El pedido debe incluir al menos un item');
  }
  const itemsBrutos: unknown[] = registro.items;

  const idsVistos = new Set<number>();
  const items = itemsBrutos.map((item, indice): ItemPedidoSolicitud => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      throw new ErrorSolicitud(400, `El item ${String(indice + 1)} debe ser un objeto válido`);
    }

    const regItem = item as Record<string, unknown>;
    const clavesItem = new Set(['productoId', 'cantidad']);
    for (const clave of Object.keys(regItem)) {
      if (!clavesItem.has(clave)) {
        throw new ErrorSolicitud(400, `El campo "${clave}" no está permitido en items`);
      }
    }

    if (!esEnteroPositivoSeguro(regItem.productoId)) {
      throw new ErrorSolicitud(400, 'El productoId de cada item debe ser un entero positivo');
    }
    if (!esEnteroPositivoSeguro(regItem.cantidad)) {
      throw new ErrorSolicitud(400, 'La cantidad de cada item debe ser un entero positivo');
    }
    if (idsVistos.has(regItem.productoId)) {
      throw new ErrorSolicitud(400, 'No se permiten productos duplicados en el pedido');
    }
    idsVistos.add(regItem.productoId);

    return {
      productoId: regItem.productoId,
      cantidad: regItem.cantidad,
    };
  });

  return {
    cooperativaId: registro.cooperativaId,
    items,
  };
}
