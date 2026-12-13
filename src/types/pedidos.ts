export interface ItemPedidoSolicitud {
  productoId: number;
  cantidad: number;
}

export interface CrearPedidoSolicitud {
  cooperativaId: number;
  items: ItemPedidoSolicitud[];
}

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
