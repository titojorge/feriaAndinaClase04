import { beforeEach, describe, expect, it } from 'vitest';
import { crearPedido, listarPedidos, reiniciarPedidos } from '../src/datos/pedidos.js';
import {
  buscarProductoDeCooperativa,
  descontarStock,
  reiniciarDatos,
} from '../src/datos/productos.js';
import { ErrorSolicitud } from '../src/errores.js';
import { validarCrearPedido } from '../src/validaciones/pedidos.js';

beforeEach(() => {
  reiniciarDatos();
  reiniciarPedidos();
});

function stockDe(productoId: number, cooperativaId: number): number | undefined {
  return buscarProductoDeCooperativa(productoId, cooperativaId)?.stock;
}

function capturarErrorSolicitud(accion: () => unknown): ErrorSolicitud {
  try {
    accion();
  } catch (error) {
    if (error instanceof ErrorSolicitud) {
      return error;
    }
    throw error;
  }
  throw new Error('Se esperaba un ErrorSolicitud y no se lanzó ninguno');
}

describe('validarCrearPedido · límites y valores inválidos', () => {
  it('acepta el límite exacto: cantidad igual al stock disponible', () => {
    const solicitud = validarCrearPedido({
      cooperativaId: 1,
      items: [{ productoId: 1, cantidad: 5 }],
    });

    expect(solicitud.items).toEqual([{ productoId: 1, cantidad: 5 }]);
  });

  it.each([
    ['cantidad 0', { cooperativaId: 1, items: [{ productoId: 1, cantidad: 0 }] }],
    ['cantidad -1', { cooperativaId: 1, items: [{ productoId: 1, cantidad: -1 }] }],
    ['cantidad 1.5', { cooperativaId: 1, items: [{ productoId: 1, cantidad: 1.5 }] }],
    ['cantidad como string', { cooperativaId: 1, items: [{ productoId: 1, cantidad: '5' }] }],
    ['cooperativaId 0', { cooperativaId: 0, items: [{ productoId: 1, cantidad: 1 }] }],
    ['cooperativaId 1.2', { cooperativaId: 1.2, items: [{ productoId: 1, cantidad: 1 }] }],
    ['lista de items vacía', { cooperativaId: 1, items: [] }],
    [
      'producto duplicado',
      {
        cooperativaId: 1,
        items: [
          { productoId: 1, cantidad: 1 },
          { productoId: 1, cantidad: 2 },
        ],
      },
    ],
    ['campo extra en el body', { cooperativaId: 1, items: [{ productoId: 1, cantidad: 1 }], extra: true }],
    ['productoId 0', { cooperativaId: 1, items: [{ productoId: 0, cantidad: 1 }] }],
    ['productoId -1', { cooperativaId: 1, items: [{ productoId: -1, cantidad: 1 }] }],
    ['productoId 1.5', { cooperativaId: 1, items: [{ productoId: 1.5, cantidad: 1 }] }],
    ['item null', { cooperativaId: 1, items: [null] }],
    ['item texto', { cooperativaId: 1, items: ['producto'] }],
    ['items no es un arreglo', { cooperativaId: 1, items: 'producto' }],
    [
      'cantidad fuera del rango entero seguro',
      { cooperativaId: 1, items: [{ productoId: 1, cantidad: 2 ** 53 }] },
    ],
    [
      'campo extra en un item',
      { cooperativaId: 1, items: [{ productoId: 1, cantidad: 1, extra: true }] },
    ],
  ])('rechaza %s con 400', (_caso, cuerpo) => {
    const error = capturarErrorSolicitud(() => validarCrearPedido(cuerpo));

    expect(error.estado).toBe(400);
    expect(typeof error.message).toBe('string');
  });

  it.each([
    ['cuerpo null', null],
    ['cuerpo array', []],
    ['cuerpo texto', 'pedido'],
  ])('rechaza %s con 400', (_caso, cuerpo) => {
    const error = capturarErrorSolicitud(() => validarCrearPedido(cuerpo));

    expect(error.estado).toBe(400);
  });
});

describe('crearPedido · regla de stock', () => {
  it('permite comprar exactamente el stock disponible y lo deja en 0 (límite)', () => {
    const pedido = crearPedido({ cooperativaId: 1, items: [{ productoId: 1, cantidad: 5 }] });

    expect(pedido.total).toBe(5 * 45000);
    expect(stockDe(1, 1)).toBe(0);
    expect(listarPedidos()).toHaveLength(1);
  });

  it('rechaza con 409 cuando se pide una unidad más que el stock (límite superior)', () => {
    const error = capturarErrorSolicitud(() =>
      crearPedido({ cooperativaId: 1, items: [{ productoId: 1, cantidad: 6 }] }),
    );

    expect(error.estado).toBe(409);
    expect(stockDe(1, 1)).toBe(5);
    expect(listarPedidos()).toHaveLength(0);
  });

  it('rechaza con 409 un producto con stock 0', () => {
    const error = capturarErrorSolicitud(() =>
      crearPedido({ cooperativaId: 3, items: [{ productoId: 4, cantidad: 1 }] }),
    );

    expect(error.estado).toBe(409);
    expect(stockDe(4, 3)).toBe(0);
    expect(listarPedidos()).toHaveLength(0);
  });

  it('es atómico: si un ítem no alcanza, no descuenta stock de ninguno', () => {
    const error = capturarErrorSolicitud(() =>
      crearPedido({
        cooperativaId: 1,
        items: [
          { productoId: 1, cantidad: 1 },
          { productoId: 2, cantidad: 999 },
        ],
      }),
    );

    expect(error.estado).toBe(409);
    expect(stockDe(1, 1)).toBe(5);
    expect(stockDe(2, 1)).toBe(8);
    expect(listarPedidos()).toHaveLength(0);
  });

  it('rechaza con 400 un producto que pertenece a otra cooperativa', () => {
    const error = capturarErrorSolicitud(() =>
      crearPedido({ cooperativaId: 1, items: [{ productoId: 3, cantidad: 1 }] }),
    );

    expect(error.estado).toBe(400);
    expect(stockDe(3, 2)).toBe(20);
    expect(listarPedidos()).toHaveLength(0);
  });

  it('no permite volver a comprar cuando el stock quedó en 0', () => {
    crearPedido({ cooperativaId: 1, items: [{ productoId: 1, cantidad: 5 }] });

    const error = capturarErrorSolicitud(() =>
      crearPedido({ cooperativaId: 1, items: [{ productoId: 1, cantidad: 1 }] }),
    );

    expect(error.estado).toBe(409);
    expect(stockDe(1, 1)).toBe(0);
    expect(listarPedidos()).toHaveLength(1);
  });

  it('asigna ids consecutivos a pedidos sucesivos', () => {
    const primero = crearPedido({ cooperativaId: 1, items: [{ productoId: 1, cantidad: 1 }] });
    const segundo = crearPedido({ cooperativaId: 1, items: [{ productoId: 1, cantidad: 1 }] });

    expect([primero.id, segundo.id]).toEqual([1, 2]);
    expect(listarPedidos()).toHaveLength(2);
    expect(stockDe(1, 1)).toBe(3);
  });

  it('falla si se intenta descontar stock de un producto inexistente (invariante interno)', () => {
    expect(() => descontarStock(999, 1)).toThrow('producto 999 inexistente');
  });
});
