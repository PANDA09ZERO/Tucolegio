const HASTA_29 =
  'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(
    ' '
  );
const DECENAS = ['treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CENTENAS =
  'ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos'.split(' ');

function entero(n: number): string {
  if (n < 30) return HASTA_29[n];
  if (n < 100) return DECENAS[Math.floor(n / 10) - 3] + (n % 10 ? ` y ${HASTA_29[n % 10]}` : '');
  if (n === 100) return 'cien';
  if (n < 1000) return CENTENAS[Math.floor(n / 100) - 1] + (n % 100 ? ` ${entero(n % 100)}` : '');
  const [base, uno, varios] = n < 1e6 ? [1000, 'mil', 'mil'] : [1e6, 'un millón', 'millones'];
  const grupo = Math.floor(n / base);
  // Antes de «mil» y «millones» se dice «veintiún» y «treinta y un».
  const antes = entero(grupo).replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');
  return (grupo === 1 ? uno : `${antes} ${varios}`) + (n % base ? ` ${entero(n % base)}` : '');
}

/** 250 → «Doscientos cincuenta con 00/100 soles», como se escribe en un recibo. */
export function montoEnLetras(monto: number) {
  const centimos = Math.round(monto * 100);
  const texto = entero(Math.floor(centimos / 100));
  return `${texto[0].toUpperCase()}${texto.slice(1)} con ${String(centimos % 100).padStart(2, '0')}/100 soles`;
}
