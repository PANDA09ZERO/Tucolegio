import type { ReactNode } from 'react';
import { Mail, GraduationCap } from 'lucide-react';
import type { Alumno } from '../../types';

interface Props {
  alumno: Alumno;
  status: ReactNode;
  onView: () => void;
  onEdit?: () => void;
  onReenroll?: () => void;
}

export default function StudentMobileCard({ alumno, status, onView, onEdit, onReenroll }: Props) {
  const name = `${alumno.nombre} ${alumno.apellido}`;
  return (
    <article
      aria-label={name}
      
    >
      <h2 className="sr-only">{name}</h2>
      <div className="flex flex-wrap items-center gap-2">
        {status}
        <span className="text-gray-500">{alumno.codigo_alumno}</span>
      </div>
      <dl className="mt-3 space-y-2">
        <div className="flex items-start gap-2">
          <dt className="flex shrink-0 items-center gap-1">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">Grado</span>
          </dt>
          <dd className="min-w-0 break-words">{alumno.grado || 'Sin grado en la matrícula consultada'}</dd>
        </div>
        <div className="flex items-start gap-2">
          <dt className="flex shrink-0 items-center gap-1">
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">Correo</span>
          </dt>
          <dd className="min-w-0 break-all">{alumno.email}</dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-2 ">
        <button
          type="button"
          onClick={onView}
          aria-label={`Ver detalle de ${name}`}
          className="btn-primary flex-1"
        >
          Ver detalle
        </button>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Editar a ${name}`}
            className="btn-secondary"
          >
            Editar
          </button>
        )}
        {onReenroll && (
          <button
            type="button"
            onClick={onReenroll}
            aria-label={`Rematricular a ${name}`}
            className="btn-secondary w-full"
          >
            Rematricular
          </button>
        )}
      </div>
    </article>
  );
}
