import React, { useRef, useState } from 'react';
import { useComputadora } from '../../hooks/useComputadora';
import { useAcomodar } from '../../hooks/useMovimiento';
import { EsqueletoRegistros } from './Esqueletos';
import { ChevronRight } from 'lucide-react';

interface Column<T> {
  key: string;
  label: string;
  render?: (item: T) => React.ReactNode;
  className?: string;
  /** Muestra la columna bajo el título, visible sin desplegar la tarjeta. */
  summary?: boolean;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  page?: number;
  totalPages?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  onRowClick?: (item: T) => void;
  /** La página ya trae su propio botón para abrir el registro. */
  sinAbrir?: boolean;
  /** Contenido que se abre debajo de la fila; en el celular va dentro de la tarjeta. */
  detalle?: { texto: string; nombre: (item: T) => string; contenido: (item: T) => React.ReactNode };
  emptyMessage?: string;
  isLoading?: boolean;
  className?: string;
  renderMobileCard?: (item: T) => React.ReactNode;
}

function isActionColumn<T>(col: Column<T>) {
  return !col.label || col.key === 'acciones' || col.key === 'actions';
}

export default function DataTable<T extends { id?: any }>({
  columns,
  data,
  page = 1,
  totalPages = 1,
  total = 0,
  onPageChange,
  onRowClick,
  sinAbrir = false,
  detalle,
  renderMobileCard,
  className = '',
  emptyMessage = 'No hay datos disponibles',
  isLoading
}: DataTableProps<T>) {
  const [abiertas, setAbiertas] = useState<any[]>([]);
  const mostrada = useRef(false);
  if (!isLoading) mostrada.current = true;
  const lista = useRef<HTMLElement>(null);
  const computadora = useComputadora();
  useAcomodar(lista);
  // Al actualizar, buscar o cambiar de página, lo que ya se ve se queda hasta que llegue lo nuevo.
  if (isLoading && !(mostrada.current && data.length))
    return <EsqueletoRegistros resumen={columns.filter((col) => col.summary).length} columnas={columns.length} />;

  const infoColumns = columns.filter((col) => !isActionColumn(col));
  const actionColumns = columns.filter((col) => isActionColumn(col));
  const titleColumn =
    infoColumns.find((col) =>
      ['nombre', 'alumno_nombre', 'titulo', 'curso_nombre', 'curso'].includes(col.key)
    ) ?? infoColumns[0];
  const summaryColumns = infoColumns.filter((col) => col !== titleColumn && col.summary);
  const detailColumns = infoColumns.filter((col) => col !== titleColumn);

  const conAcciones = actionColumns.length > 0 || !!onRowClick || !!detalle;

  const cellValue = (item: T, col: Column<T>) => (col.render ? col.render(item) : (item as any)[col.key]);

  return (
    <div
      className={`data-table min-w-0 ${className}`}
      aria-busy={isLoading || undefined}
      {...(isLoading ? { inert: '' } : {})}
    >
      {data.length === 0 ? (
        <p className="border-t border-gray-200 py-10 text-gray-500">{emptyMessage}</p>
      ) : (
        <>
          {computadora ? (
            <div className="overflow-x-auto">
              <table className="tabla">
                <thead>
                  <tr>
                    {infoColumns.map((col) => (
                      <th key={col.key} scope="col">
                        {col.label}
                      </th>
                    ))}
                    {conAcciones && (
                      <th scope="col">
                        <span className="sr-only">Acciones</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody ref={lista as React.RefObject<HTMLTableSectionElement>} className="relative">
                  {data.map((item, idx) => (
                    <React.Fragment key={item.id ?? idx}>
                      <tr data-fila={item.id ?? idx}>
                        {infoColumns.map((col) => (
                          <td
                            key={col.key}
                            className={`${col === titleColumn ? 'font-bold' : ''} ${col.className || ''}`}
                          >
                            {cellValue(item, col) ?? 'Sin registrar'}
                          </td>
                        ))}
                        {conAcciones && (
                          <td>
                            <div className="tabla-acciones">
                              {onRowClick && !sinAbrir && (
                                <button type="button" className="enlace" onClick={() => onRowClick(item)}>
                                  Abrir ficha
                                </button>
                              )}
                              {detalle && (
                                <button
                                  type="button"
                                  className="enlace"
                                  aria-expanded={abiertas.includes(item.id)}
                                  aria-label={`${detalle.texto} de ${detalle.nombre(item)}`}
                                  onClick={() =>
                                    setAbiertas((ids) =>
                                      ids.includes(item.id) ? ids.filter((id) => id !== item.id) : [...ids, item.id]
                                    )
                                  }
                                >
                                  {detalle.texto}
                                  <ChevronRight
                                    aria-hidden="true"
                                    className={`h-4 w-4 ${abiertas.includes(item.id) ? 'rotate-90' : ''}`}
                                  />
                                </button>
                              )}
                              {actionColumns.map((col) => (
                                <React.Fragment key={col.key}>{cellValue(item, col)}</React.Fragment>
                              ))}
                            </div>
                          </td>
                        )}
                      </tr>
                      {detalle && abiertas.includes(item.id) && (
                        <tr className="tabla-detalle">
                          <td colSpan={infoColumns.length + 1}>{detalle.contenido(item)}</td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div ref={lista as React.RefObject<HTMLDivElement>} className="mobile-bento-grid relative">
              {data.map((item, idx) => (
                <details className="mobile-bento-card" key={item.id ?? idx} data-fila={item.id ?? idx}>
                  <summary className="mobile-bento-summary">
                    <div className="mobile-bento-title">
                      {titleColumn ? cellValue(item, titleColumn) : `Registro ${idx + 1}`}
                    </div>
                    {summaryColumns.map((col) => (
                      <p key={col.key} className="mt-0.5 text-[0.9375rem] text-gray-500 dark:text-gray-400">
                        {col.label}: {cellValue(item, col)}
                      </p>
                    ))}
                    <ChevronRight aria-hidden="true" />
                  </summary>
                  <div className="mobile-bento-content">
                    {renderMobileCard ? (
                      renderMobileCard(item)
                    ) : (
                      <>
                        <dl className="mobile-bento-fields">
                          {detailColumns.map((col) => (
                            <div key={col.key}>
                              <dt>{col.label}</dt>
                              <dd className={col.className}>{cellValue(item, col) ?? 'Sin registrar'}</dd>
                            </div>
                          ))}
                        </dl>
                        {detalle?.contenido(item)}
                        {actionColumns.length > 0 && (
                          <div className="table-card-actions flex flex-wrap gap-2">
                            {actionColumns.map((col) => (
                              <div key={col.key}>{cellValue(item, col)}</div>
                            ))}
                          </div>
                        )}
                        {onRowClick && !sinAbrir && (
                          <button
                            type="button"
                            className="btn-primary mt-3 w-full"
                            onClick={() => onRowClick(item)}
                          >
                            Abrir ficha
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </details>
              ))}
            </div>
          )}
        </>
      )}

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4">
          <span className="text-gray-500">
            Mostrando {(page - 1) * 20 + 1} - {Math.min(page * 20, total)} de {total} registros
          </span>
          <div className="flex flex-1 items-center justify-end gap-2 sm:flex-none">
            <button
              type="button"
              onClick={() => onPageChange?.(page - 1)}
              disabled={page <= 1}
              className="btn-secondary flex-1 sm:flex-none"
              aria-label="Página anterior"
            >
              Anterior
            </button>
            <span className="px-1 text-gray-500 tabular-nums">
              {page} de {totalPages}
            </span>
            <button
              type="button"
              onClick={() => onPageChange?.(page + 1)}
              disabled={page >= totalPages}
              className="btn-secondary flex-1 sm:flex-none"
              aria-label="Página siguiente"
            >
              Siguiente
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
