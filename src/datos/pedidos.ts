import { ErrorSolicitud } from '../errores.js';
import type { CrearPedidoSolicitud } from '../validaciones/pedidos.js';
import {
  buscarProductoDeCooperativa,
  descontarStock,
  existeCooperativa,
} from './productos.js';

export interface ItemPedido {
  productoId: number;
  nombreProducto: string;
  cantidad: number;
  precioUnitario: number;
}

export interface Pedido {
  id: number;
  cooperativaId: number;
  items: ItemPedido[];
  total: number;
  creadoEn: string;
}

let pedidos: Pedido[] = [];

/**
 * Confirma un pedido de forma atómica: valida la cooperativa y que cada producto
 * pertenezca a ella, verifica stock de todos los ítems antes de descontar y recién
 * entonces crea el pedido. Si algo falla, no persiste cambios ni descuenta stock.
 */
export function crearPedido(solicitud: CrearPedidoSolicitud): Pedido {
  if (!existeCooperativa(solicitud.cooperativaId)) {
    throw new ErrorSolicitud(400, 'La cooperativa indicada no existe');
  }

  const seleccionados = solicitud.items.map((item) => {
    const producto = buscarProductoDeCooperativa(item.productoId, solicitud.cooperativaId);
    if (!producto) {
      throw new ErrorSolicitud(
        400,
        `El producto ${String(item.productoId)} no pertenece a la cooperativa indicada`,
      );
    }
    return { producto, cantidad: item.cantidad };
  });

  const insuficiente = seleccionados.find(({ producto, cantidad }) => cantidad > producto.stock);
  if (insuficiente) {
    throw new ErrorSolicitud(409, 'Sin stock suficiente');
  }

  const items: ItemPedido[] = seleccionados.map(({ producto, cantidad }) => ({
    productoId: producto.id,
    nombreProducto: producto.nombre,
    cantidad,
    precioUnitario: producto.precio,
  }));

  // Recién después de validar todos los ítems se descuenta stock (operación atómica).
  for (const { producto, cantidad } of seleccionados) {
    descontarStock(producto.id, cantidad);
  }

  const total = items.reduce(
    (acumulado, item) => acumulado + item.cantidad * item.precioUnitario,
    0,
  );
  const maximoId = pedidos.reduce((mayor, pedido) => (pedido.id > mayor ? pedido.id : mayor), 0);
  const pedido: Pedido = {
    id: maximoId + 1,
    cooperativaId: solicitud.cooperativaId,
    items,
    total,
    creadoEn: new Date().toISOString(),
  };
  pedidos.push(pedido);
  return pedido;
}

/** Devuelve una copia de los pedidos para que los tests no muten el estado interno. */
export function listarPedidos(): Pedido[] {
  return pedidos.map((pedido) => ({
    ...pedido,
    items: pedido.items.map((item) => ({ ...item })),
  }));
}

export function reiniciarPedidos(): void {
  pedidos = [];
}
