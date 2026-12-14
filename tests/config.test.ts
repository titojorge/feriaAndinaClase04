import { afterEach, describe, expect, it } from 'vitest';
import { configPagos } from '../src/config.js';

const URL_ORIGINAL = process.env.PAGOS_URL;
const CLAVE_ORIGINAL = process.env.PAGOS_CLAVE;

function restaurarEntorno(): void {
  if (URL_ORIGINAL === undefined) {
    delete process.env.PAGOS_URL;
  } else {
    process.env.PAGOS_URL = URL_ORIGINAL;
  }
  if (CLAVE_ORIGINAL === undefined) {
    delete process.env.PAGOS_CLAVE;
  } else {
    process.env.PAGOS_CLAVE = CLAVE_ORIGINAL;
  }
}

afterEach(restaurarEntorno);

describe('configPagos', () => {
  it('devuelve la configuración cuando las variables están definidas', () => {
    process.env.PAGOS_URL = 'https://pagos.ejemplo/api';
    process.env.PAGOS_CLAVE = 'clave-de-prueba';

    expect(configPagos()).toEqual({
      urlPasarela: 'https://pagos.ejemplo/api',
      clave: 'clave-de-prueba',
    });
  });

  it('falla si falta la clave de pagos', () => {
    process.env.PAGOS_URL = 'https://pagos.ejemplo/api';
    delete process.env.PAGOS_CLAVE;

    expect(() => configPagos()).toThrow('Faltan PAGOS_URL o PAGOS_CLAVE');
  });

  it('falla si falta la URL de la pasarela', () => {
    delete process.env.PAGOS_URL;
    process.env.PAGOS_CLAVE = 'clave-de-prueba';

    expect(() => configPagos()).toThrow('Faltan PAGOS_URL o PAGOS_CLAVE');
  });
});
