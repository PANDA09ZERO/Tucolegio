import { createContext, useContext } from 'react';

/** Lugares de la fila de arriba donde PageHeading dibuja el título y los botones de cada página. */
export interface Ranuras {
  titulo: HTMLElement;
  apoyo: HTMLElement;
  principal: HTMLElement;
}
export const NavigationContext = createContext<{
  openModules: () => void;
  openProfile: () => void;
  ranuras: Ranuras | null;
} | null>(null);
export function useAppNavigation() {
  const context = useContext(NavigationContext);
  if (!context) throw new Error('La navegación requiere AppLayout');
  return context;
}
