// Datos en memoria para la clase: reemplazan a la base PostgreSQL del proyecto.
import type { CrearProductoSolicitud } from '../types/productos.js';

export interface Producto {
  id: number;
  cooperativaId: number;
  nombre: string;
  precio: number;
  stock: number;
}

export interface Cooperativa {
  id: number;
  nombre: string;
}

export const COOPERATIVAS: Cooperativa[] = [
  { id: 1, nombre: 'Tejedoras de Purmamarca' },
  { id: 2, nombre: 'Queseros de Tilcara' },
  { id: 3, nombre: 'Artesanos de Humahuaca' },
  { id: 4, nombre: 'Cooperativa recién creada' },
];

const PRODUCTOS_INICIALES: Producto[] = [
  { id: 1, cooperativaId: 1, nombre: 'Poncho de llama', precio: 45000, stock: 5 },
  { id: 2, cooperativaId: 1, nombre: 'Bufanda de alpaca', precio: 18000, stock: 8 },
  { id: 3, cooperativaId: 2, nombre: 'Queso de cabra', precio: 9500, stock: 20 },
  { id: 4, cooperativaId: 3, nombre: 'Vasija de cerámica', precio: 22000, stock: 0 },
  { id: 5, cooperativaId: 3, nombre: 'Máscara de carnaval', precio: 31000, stock: 3 },
];

function copiaDeProductosIniciales(): Producto[] {
  return PRODUCTOS_INICIALES.map((producto) => ({ ...producto }));
}

let productos: Producto[] = copiaDeProductosIniciales();

export const TAMANO_PAGINA = 20;

export function existeCooperativa(id: number): boolean {
  return COOPERATIVAS.some((c) => c.id === id);
}

export function productosDeCooperativa(
  cooperativaId: number,
  pagina: number,
  precioMax?: number,
): Producto[] {
  const filtrados = productos.filter(
    (p) => p.cooperativaId === cooperativaId && (precioMax === undefined || p.precio <= precioMax),
  );
  const desde = (pagina - 1) * TAMANO_PAGINA;
  return filtrados.slice(desde, desde + TAMANO_PAGINA);
}

function siguienteIdProducto(): number {
  return productos.reduce((maximo, producto) => Math.max(maximo, producto.id), 0) + 1;
}

export function crearProducto(datos: CrearProductoSolicitud): Producto {
  const nuevo: Producto = { id: siguienteIdProducto(), ...datos };
  productos.push(nuevo);
  return nuevo;
}

/**
 * Busca un producto activo de la cooperativa indicada. Devuelve undefined si no
 * existe o si pertenece a otra cooperativa (referencia inválida para el pedido).
 */
export function buscarProductoDeCooperativa(
  productoId: number,
  cooperativaId: number,
): Producto | undefined {
  return productos.find((p) => p.id === productoId && p.cooperativaId === cooperativaId);
}

/**
 * Descuenta stock de un producto ya validado. Si el producto no existe es un
 * error interno del servidor: la ruta debió haber rechazado la referencia antes.
 */
export function descontarStock(productoId: number, cantidad: number): void {
  const producto = productos.find((p) => p.id === productoId);
  if (!producto) {
    throw new Error(`No se puede descontar stock: producto ${String(productoId)} inexistente`);
  }
  producto.stock -= cantidad;
}

export function borrarProducto(id: number): boolean {
  const antes = productos.length;
  productos = productos.filter((p) => p.id !== id);
  return productos.length < antes;
}

export function reiniciarDatos(): void {
  productos = copiaDeProductosIniciales();
}
