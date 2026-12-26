import React from 'react';
import Badge from '../ui/Badge';

const variante = (estado: string) =>
  estado === 'activa' ? 'success' : estado === 'cancelada' ? 'danger' : 'warning';
const nombre = (m: any) => `${m.alumno_nombre} ${m.alumno_apellido}`;

/** Columnas de la lista de matrículas: una fila por alumno. */
export const columnasMatricula = (conPeriodo = false) => [
  {
    key: 'alumno_nombre',
    label: 'Alumno',
    render: (m: any) => (
      <>
        <span>{nombre(m)}</span>
        <span className="block text-[0.9375rem] font-normal text-gray-500 dark:text-gray-400">{m.codigo_alumno}</span>
      </>
    )
  },
  { key: 'grado', label: 'Grado', render: (m: any) => m.grado || 'Sin grado' },
  ...(conPeriodo ? [{ key: 'periodo', label: 'Periodo' }] : []),
  { key: 'cursos', label: 'Cursos', summary: true, render: (m: any) => m.inscripciones.filter((i: any) => i.curso_id).length },
  {
    key: 'estado',
    label: 'Estado',
    render: (m: any) => {
      const estados: string[] = [...new Set<string>(m.inscripciones.map((i: any) => i.estado))];
      return (
        <span className="inline-flex flex-wrap gap-1.5">
          {estados.map((estado) => {
            const cuantos = m.inscripciones.filter((i: any) => i.estado === estado).length;
            return (
              <Badge key={estado} variant={variante(estado)}>
                {estados.length === 1 ? estado : `${cuantos} ${estado}${cuantos === 1 ? '' : 's'}`}
              </Badge>
            );
          })}
        </span>
      );
    }
  },
  {
    key: 'fecha_matricula',
    label: 'Fecha',
    render: (m: any) => new Date(m.fecha_matricula).toLocaleDateString('es')
  }
];

/** Los cursos del alumno, para abrirlos debajo de su fila. */
export const detalleMatricula = (acciones?: (matricula: any, inscripcion: any) => React.ReactNode) => ({
  texto: 'Ver cursos',
  nombre,
  contenido: (m: any) => (
    <ul className="mt-3 grid gap-x-8 lg:mt-0 lg:grid-cols-2" aria-label={`Cursos de ${nombre(m)}`}>
      {m.inscripciones.map((i: any) => (
        <li
          key={i.id}
          className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 border-t border-gray-200 py-1 dark:border-gray-700"
        >
          <span className="min-w-0 flex-1">{i.curso || 'Sin curso asignado'}</span>
          {i.estado !== 'activa' && <Badge variant={variante(i.estado)}>{i.estado}</Badge>}
          {acciones?.(m, i)}
        </li>
      ))}
    </ul>
  )
});
