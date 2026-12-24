export function saludo() {
  const hora = new Date().getHours();
  return hora < 12 ? 'Buenos días' : hora < 18 ? 'Buenas tardes' : 'Buenas noches';
}

/** «Martes 13 de octubre»; con una fecha AAAA-MM-DD, «martes 13 de octubre» de ese día. */
export function fechaLarga(iso?: string) {
  const texto = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })
    .format(iso ? new Date(`${iso.slice(0, 10)}T12:00:00`) : new Date())
    .replace(',', '');
  return iso ? texto : texto[0].toUpperCase() + texto.slice(1);
}

const sinTildes = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** ¿El día escrito en el horario («Miercoles») es hoy? */
export const esHoy = (dia: string) =>
  sinTildes(dia) === sinTildes(new Intl.DateTimeFormat('es-PE', { weekday: 'long' }).format(new Date()));

export const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);
export const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
