const { VITE_COLEGIO_NOMBRE, VITE_COLEGIO_LUGAR, VITE_COLEGIO_LOGO } = import.meta.env;

/** Datos del colegio. Sin variables es Ciencias e Ingeniería; la demo (backend/scripts/demo.cjs) define las suyas. */
export const COLEGIO = {
  nombre: VITE_COLEGIO_NOMBRE || 'Ciencias e Ingeniería',
  lugar: VITE_COLEGIO_LUGAR || 'Manantay, Ucayali',
  logo: VITE_COLEGIO_LOGO || '/assets/logo.png',
  /** La galería muestra fotos reales de este colegio: no sale con otro nombre. */
  galeria: !VITE_COLEGIO_NOMBRE
};
