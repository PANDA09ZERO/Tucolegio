import { useSyncExternalStore } from 'react';

const consulta = '(min-width: 1024px)';
const avisar = (cambio: () => void) => {
  const media = window.matchMedia(consulta);
  media.addEventListener('change', cambio);
  return () => media.removeEventListener('change', cambio);
};

/** Verdadero cuando hay ancho para el menú lateral y las tablas. */
export const useComputadora = () =>
  useSyncExternalStore(
    avisar,
    () => window.matchMedia(consulta).matches,
    () => false
  );
