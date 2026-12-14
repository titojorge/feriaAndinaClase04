import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { crearProducto, reiniciarDatos } from '../src/datos/productos.js';

const TOKEN_ADMIN = 'token-de-prueba';

beforeEach(() => {
  process.env.TOKEN_ADMIN = TOKEN_ADMIN;
  reiniciarDatos();
});

describe('GET /productos · casos borde de parámetros', () => {
  it.each([['pagina=abc'], ['pagina=0'], ['pagina=-1'], ['pagina=1.5']])(
    'página inválida (%s): 400',
    async (query) => {
      const res = await request(app).get(`/productos?coop=1&${query}`);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'pagina inválida' });
    },
  );

  it('página fuera de rango: 200 con []', async () => {
    const res = await request(app).get('/productos?coop=1&pagina=99');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('GET /productos · precioMax', () => {
  it.each([['abc'], ['0'], ['-1'], ['1.5']])('precioMax inválido (%s): 400', async (valor) => {
    const res = await request(app).get(`/productos?coop=1&precioMax=${valor}`);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'precioMax inválido' });
  });

  it('filtra antes de paginar', async () => {
    for (let i = 0; i < 25; i += 1) {
      crearProducto({ cooperativaId: 1, nombre: `Barato ${String(i)}`, precio: 100, stock: 1 });
    }

    const primera = await request(app).get('/productos?coop=1&precioMax=100&pagina=1');
    expect(primera.status).toBe(200);
    expect(primera.body).toHaveLength(20);
    expect(primera.body.every((p: { precio: number }) => p.precio <= 100)).toBe(true);

    const segunda = await request(app).get('/productos?coop=1&precioMax=100&pagina=2');
    expect(segunda.status).toBe(200);
    expect(segunda.body).toHaveLength(5);
  });
});

describe('POST /productos · validación', () => {
  const enviar = (cuerpo: Record<string, unknown>) =>
    request(app).post('/productos').set('x-token-admin', TOKEN_ADMIN).send(cuerpo);

  const VALIDO = { cooperativaId: 2, nombre: 'Dulce de cayote', precio: 6000 };

  it('crea el producto y lo persiste con stock 0 por defecto', async () => {
    const res = await enviar(VALIDO);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ cooperativaId: 2, nombre: 'Dulce de cayote', precio: 6000, stock: 0 });

    const lista = await request(app).get('/productos?coop=2');
    expect(lista.body).toContainEqual(expect.objectContaining({ nombre: 'Dulce de cayote' }));
  });

  it('acepta un stock explícito', async () => {
    const res = await enviar({ ...VALIDO, stock: 12 });
    expect(res.status).toBe(201);
    expect(res.body.stock).toBe(12);
  });

  it.each([
    ['sin nombre', { cooperativaId: 2, precio: 6000 }],
    ['nombre vacío', { ...VALIDO, nombre: '   ' }],
    ['precio texto', { ...VALIDO, precio: '6000' }],
    ['precio 0', { ...VALIDO, precio: 0 }],
    ['precio negativo', { ...VALIDO, precio: -1 }],
    ['stock negativo', { ...VALIDO, stock: -1 }],
    ['stock decimal', { ...VALIDO, stock: 1.5 }],
    ['id inyectado', { ...VALIDO, id: 999 }],
    ['campo desconocido', { ...VALIDO, esAdmin: true }],
  ])('rechaza el cuerpo (%s): 400', async (_caso, cuerpo) => {
    const res = await enviar(cuerpo);
    expect(res.status).toBe(400);
  });

  it('cooperativa inexistente: 404 y no crea', async () => {
    const res = await enviar({ ...VALIDO, cooperativaId: 99 });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Cooperativa no encontrada' });
  });

  it('el id no colisiona después de borrar', async () => {
    const borrado = await request(app).delete('/productos/1').set('x-token-admin', TOKEN_ADMIN);
    expect(borrado.status).toBe(204);

    const res = await enviar(VALIDO);
    expect(res.status).toBe(201);
    expect(res.body.id).toBe(6);
  });
});

describe('DELETE /productos/:id · casos borde', () => {
  it.each([['abc'], ['0'], ['-1'], ['1.5']])('id inválido (%s): 400', async (id) => {
    const res = await request(app).delete(`/productos/${id}`).set('x-token-admin', TOKEN_ADMIN);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'id inválido' });
  });

  it('producto inexistente: 404', async () => {
    const res = await request(app).delete('/productos/999').set('x-token-admin', TOKEN_ADMIN);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Producto no encontrado' });
  });
});
