import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { reiniciarDatos } from '../src/datos/productos.js';

beforeEach(() => {
  reiniciarDatos();
  process.env.TOKEN_ADMIN = 'token-de-prueba';
});

describe('GET /productos', () => {
  it('devuelve los productos de la cooperativa', async () => {
    const res = await request(app).get('/productos?coop=1');
    expect(res.status).toBe(200);
    expect(res.body.map((p: { nombre: string }) => p.nombre)).toEqual(['Poncho de llama', 'Bufanda de alpaca']);
  });

  it('lista vacía: 200 con []', async () => {
    const res = await request(app).get('/productos?coop=4');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('cooperativa inválida: 400', async () => {
    const res = await request(app).get('/productos?coop=abc');
    expect(res.status).toBe(400);
  });

  it('sin cooperativa: 400', async () => {
    const res = await request(app).get('/productos');
    expect(res.status).toBe(400);
  });

  it('cooperativa inexistente: 404', async () => {
    const res = await request(app).get('/productos?coop=99');
    expect(res.status).toBe(404);
  });
});

describe('filtro por precio', () => {
  it('filtra por precio máximo', async () => {
    const res = await request(app).get('/productos?coop=1&precioMax=20000');
    expect(res.status).toBe(200);
    expect(res.body.map((p: { nombre: string }) => p.nombre)).toEqual(['Bufanda de alpaca']);
  });
});

describe('POST /productos', () => {
  it('crea un producto', async () => {
    const res = await request(app)
      .post('/productos')
      .set('x-token-admin', 'token-de-prueba')
      .send({ cooperativaId: 2, nombre: 'Dulce de cayote', precio: 6000 });
    expect(res.status).toBe(201);
  });
});

describe('control de acceso', () => {
  it('sin TOKEN_ADMIN configurado: DELETE responde 401 y no borra', async () => {
    delete process.env.TOKEN_ADMIN;
    const res = await request(app).delete('/productos/1');
    expect(res.status).toBe(401);

    const lista = await request(app).get('/productos?coop=1');
    expect(lista.body).toHaveLength(2);
  });

  it('sin TOKEN_ADMIN configurado: POST /productos responde 401', async () => {
    delete process.env.TOKEN_ADMIN;
    const res = await request(app)
      .post('/productos')
      .send({ cooperativaId: 2, nombre: 'Dulce de cayote', precio: 6000 });
    expect(res.status).toBe(401);
  });

  it('POST /productos sin token: 401 y no crea el producto', async () => {
    const res = await request(app)
      .post('/productos')
      .send({ cooperativaId: 2, nombre: 'Dulce de cayote', precio: 6000 });
    expect(res.status).toBe(401);

    const lista = await request(app).get('/productos?coop=2');
    expect(lista.body).toHaveLength(1);
  });

  it('POST /productos con token incorrecto: 401', async () => {
    const res = await request(app)
      .post('/productos')
      .set('x-token-admin', 'otro-token')
      .send({ cooperativaId: 2, nombre: 'Dulce de cayote', precio: 6000 });
    expect(res.status).toBe(401);
  });
});

describe('DELETE /productos/:id', () => {
  it('sin token: 401 y no borra', async () => {
    const res = await request(app).delete('/productos/1');
    expect(res.status).toBe(401);
    const lista = await request(app).get('/productos?coop=1');
    expect(lista.body).toHaveLength(2);
  });

  it('con token: 204 y el producto ya no está', async () => {
    const res = await request(app).delete('/productos/1').set('x-token-admin', 'token-de-prueba');
    expect(res.status).toBe(204);
    const lista = await request(app).get('/productos?coop=1');
    expect(lista.body).toHaveLength(1);
  });
});
