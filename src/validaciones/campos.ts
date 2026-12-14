import { ErrorSolicitud } from '../errores.js';

/**
 * Convierte un valor de query o params a entero positivo. Acepta strings
 * numéricos ("3") porque los parámetros de URL siempre llegan como texto.
 */
export function enteroPositivo(valor: unknown): number | null {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

/**
 * Guard estricto para cuerpos JSON: exige un number entero positivo dentro del
 * rango seguro. No coerciona strings.
 */
export function esEnteroPositivo(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor > 0;
}

/** Rechaza campos que no forman parte del contrato del endpoint. */
export function rechazarClavesNoPermitidas(
  registro: Record<string, unknown>,
  permitidas: Set<string>,
  contexto: string,
): void {
  for (const clave of Object.keys(registro)) {
    if (!permitidas.has(clave)) {
      throw new ErrorSolicitud(400, `El campo "${clave}" no está permitido${contexto}`);
    }
  }
}

/** Distingue un objeto JSON de `null`, arreglos y valores primitivos. */
export function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}
