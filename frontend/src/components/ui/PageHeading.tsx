import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useAppNavigation } from '../../context/NavigationContext';

/**
 * Encabezado de la página. El título y los botones se dibujan en la fila de arriba (AppLayout):
 * `children` son botones de apoyo; `principal` es la única acción principal, que en el celular
 * queda fija abajo.
 */
export default function PageHeading({
  title,
  description,
  principal,
  children
}: {
  title: ReactNode;
  description?: ReactNode;
  principal?: ReactNode;
  children?: ReactNode;
}) {
  const { ranuras } = useAppNavigation();
  if (!ranuras) return null;
  return (
    <>
      {createPortal(
        <>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </>,
        ranuras.titulo
      )}
      {children && createPortal(children, ranuras.apoyo)}
      {principal && createPortal(principal, ranuras.principal)}
    </>
  );
}
