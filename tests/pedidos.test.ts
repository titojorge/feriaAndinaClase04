import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { listarPedidos, reiniciarPedidos } from '../src/datos/pedidos.js';
import { buscarProductoDeCooperativa, reiniciarDatos } from '../src/datos/productos.js';

const TOKEN_ADMIN = 'token-de-prueba';

beforeEach(() => {
  process.env.TOKEN_ADMIN = TOKEN_ADMIN;
  reiniciarDatos();
  reiniciarPedidos();
});

function postPedido(cuerpo: object) {
  return request(app).post('/pedidos').set('x-token-admin', TOKEN_ADMIN).send(cuerpo);
}

describe('POST /pedidos · integración con base de prueba', () => {
  it('caso válido: 201, calcula el total y descuenta stock', async () => {
    const res = await postPedido({
      cooperativaId: 1,
      items: [
        { productoId: 1, cantidad: 2 },
        { productoId: 2, cantidad: 1 },
      ],
    });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      cooperativaId: 1,
      total: 2 * 45000 + 18000,
    });
    expect(res.body.items).toEqual([
      { productoId: 1, nombreProducto: 'Poncho de llama', cantidad: 2, precioUnitario: 45000 },
      { productoId: 2, nombreProducto: 'Bufanda de alpaca', cantidad: 1, precioUnitario: 18000 },
    ]);
    expect(typeof res.body.creadoEn).toBe('string');

    expect(buscarProductoDeCooperativa(1, 1)?.stock).toBe(3);
    expect(buscarProductoDeCooperativa(2, 1)?.stock).toBe(7);
    expect(listarPedidos()).toHaveLength(1);
  });

  it.each([
    [
      'producto de otra cooperativa',
      { cooperativaId: 1, items: [{ productoId: 3, cantidad: 1 }] },
    ],
    [
      'producto inexistente',
      { cooperativaId: 1, items: [{ productoId: 999, cantidad: 1 }] },
    ],
    [
      'cantidad 0',
      { cooperativaId: 1, items: [{ productoId: 1, cantidad: 0 }] },
    ],
    [
      'cantidad 1.5',
      { cooperativaId: 1, items: [{ productoId: 1, cantidad: 1.5 }] },
    ],
    ['sin items', { cooperativaId: 1, items: [] }],
    ['cooperativa inexistente', { cooperativaId: 99, items: [{ productoId: 1, cantidad: 1 }] }],
  ])('caso inválido (%s): 400 y no crea pedido ni toca stock', async (_caso, cuerpo) => {
    const res = await postPedido(cuerpo);

    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(listarPedidos()).toHaveLength(0);
    expect(buscarProductoDeCooperativa(1, 1)?.stock).toBe(5);
  });

  it('sin stock: 409, no crea pedido y no descuenta stock', async () => {
    const res = await postPedido({
      cooperativaId: 1,
      items: [{ productoId: 1, cantidad: 6 }],
    });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Sin stock suficiente' });
    expect(listarPedidos()).toHaveLength(0);
    expect(buscarProductoDeCooperativa(1, 1)?.stock).toBe(5);
  });

  it('límite exacto: cantidad igual al stock responde 201 y deja el stock en 0', async () => {
    const res = await postPedido({
      cooperativaId: 1,
      items: [{ productoId: 1, cantidad: 5 }],
    });

    expect(res.status).toBe(201);
    expect(buscarProductoDeCooperativa(1, 1)?.stock).toBe(0);
    expect(listarPedidos()).toHaveLength(1);
  });

  it('stock 0: 409 aunque se pida una sola unidad', async () => {
    const res = await postPedido({
      cooperativaId: 3,
      items: [{ productoId: 4, cantidad: 1 }],
    });

    expect(res.status).toBe(409);
    expect(listarPedidos()).toHaveLength(0);
  });

  it('sin token de administración: 401 y no ejecuta el pedido', async () => {
    const res = await request(app)
      .post('/pedidos')
      .send({ cooperativaId: 1, items: [{ productoId: 1, cantidad: 1 }] });

    expect(res.status).toBe(401);
    expect(listarPedidos()).toHaveLength(0);
    expect(buscarProductoDeCooperativa(1, 1)?.stock).toBe(5);
  });

  it('JSON malformado: 400 y no ejecuta el pedido', async () => {
    const res = await request(app)
      .post('/pedidos')
      .set('x-token-admin', TOKEN_ADMIN)
      .set('content-type', 'application/json')
      .send('{');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Solicitud inválida' });
    expect(listarPedidos()).toHaveLength(0);
    expect(buscarProductoDeCooperativa(1, 1)?.stock).toBe(5);
  });

  it('es atómico entre varios ítems: 409 sin descontar ningún stock', async () => {
    const res = await postPedido({
      cooperativaId: 1,
      items: [
        { productoId: 1, cantidad: 1 },
        { productoId: 2, cantidad: 999 },
      ],
    });

    expect(res.status).toBe(409);
    expect(buscarProductoDeCooperativa(1, 1)?.stock).toBe(5);
    expect(buscarProductoDeCooperativa(2, 1)?.stock).toBe(8);
    expect(listarPedidos()).toHaveLength(0);
  });
});
