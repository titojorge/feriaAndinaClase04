// Configuración del checkout. Las credenciales se leen de variables de entorno
// (.env en local, secretos del deploy en producción): nunca se versionan.
export interface ConfigPagos {
  urlPasarela: string;
  clave: string;
}

export function configPagos(): ConfigPagos {
  const urlPasarela = process.env.PAGOS_URL;
  const clave = process.env.PAGOS_CLAVE;

  if (!urlPasarela || !clave) {
    throw new Error('Faltan PAGOS_URL o PAGOS_CLAVE en el entorno');
  }

  return { urlPasarela, clave };
}
