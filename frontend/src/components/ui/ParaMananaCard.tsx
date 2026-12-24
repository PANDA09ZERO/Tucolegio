import { useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga } from './KipuCargando';
import { useCallback, useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { tareasApi, type TareaFamilia } from '../../api/endpoints';

const diaLima = (dias = 0) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(Date.now() + dias * 86_400_000);
const conDia = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(`${iso}T00:00:00Z`)
  );
const titulo = (iso: string) =>
  iso === diaLima() ? `Para hoy, ${conDia(iso)}` : iso === diaLima(1) ? `Para mañana, ${conDia(iso)}` : `Para el ${conDia(iso)}`;

/** Lo que el alumno debe traer o hacer. Sin tareas no ocupa espacio. */
export default function ParaMananaCard({ conNombre = false }: { conNombre?: boolean }) {
  const [tareas, setTareas] = useState<TareaFamilia[]>([]);
  const [error, setError] = useState(false);
  const cargar = useCallback(() => {
    setError(false);
    tareasApi
      .mias()
      .then((r) => setTareas(r.data.data || []))
      .catch(() => setError(true));
  }, []);
  useEffect(cargar, [cargar]);
  useActualizar(cargar);
  if (error)
    return (
      <ErrorCarga detalle="No se pudieron cargar las tareas." onReintentar={cargar} />
    );
  if (!tareas.length) return null;
  const fechas = [...new Set(tareas.map((t) => t.fecha_entrega))];
  return (
    <section
      aria-label="Tareas"
      className="card space-y-4 bg-amber-50"
    >
      {fechas.map((fecha) => (
        <div key={fecha}>
          <h2 className="flex items-center gap-2 font-semibold">
            <ClipboardList className="h-5 w-5 shrink-0" aria-hidden="true" />
            {titulo(fecha)}
          </h2>
          <ul className="mt-2 space-y-2">
            {tareas
              .filter((t) => t.fecha_entrega === fecha)
              .map((t) => (
                <li key={`${t.id}-${t.alumno_id}`} className="whitespace-pre-line break-words">
                  <strong>
                    {t.curso}
                    {conNombre ? ` (${t.alumno})` : ''}:
                  </strong>{' '}
                  {t.texto}
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
