import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { reiniciarDatos } from '../src/datos/productos.js';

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
