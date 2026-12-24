import { MarcaPestana } from '../ui/KipuCargando';
import StatCard from '../ui/StatCard';
import { useDeslizar, animar } from '../../hooks/useMovimiento';
import { useState, type ReactNode, useRef } from 'react';
import { Search } from 'lucide-react';

export const SCHEDULE_DAYS = ['Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado'];
export const dayLabel = (day: string) => ({ Miercoles: 'Miércoles', Sabado: 'Sábado' })[day] || day;
export interface ScheduleBlock {
  id: number;
  dia_semana: string;
  hora_inicio: string;
  hora_fin: string;
  curso?: string;
  grado?: string;
  profesor?: string;
  aula?: string | null;
  periodo?: string;
  historical?: boolean;
}
const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export default function WeeklySchedule({
  blocks,
  actions,
  emptyMessage = 'No hay horarios para el periodo seleccionado.'
}: {
  blocks: ScheduleBlock[];
  actions?: (block: ScheduleBlock) => ReactNode;
  emptyMessage?: string;
}) {
  const [day, setDay] = useState('');
  const [query, setQuery] = useState('');
  const matched = blocks.filter((b) =>
    normalize([b.curso, b.grado, b.profesor, b.aula, b.periodo].join(' ')).includes(normalize(query.trim()))
  );
  const visible = matched.filter((b) => !day || b.dia_semana === day);
  const days = [
    ...SCHEDULE_DAYS,
    ...new Set(blocks.map((b) => b.dia_semana).filter((d) => !SCHEDULE_DAYS.includes(d)))
  ];
  const opciones = ['', ...days];
  const caja = useRef<HTMLDivElement>(null);
  const gestos = useDeslizar((paso) => {
    const siguiente = opciones[opciones.indexOf(day) + paso];
    if (siguiente === undefined) return;
    setDay(siguiente);
    void animar(
      caja.current,
      [{ transform: `translateX(${paso * 36}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
      '--mov-pestana'
    );
  });
  return (
    <div className="space-y-4">
      <section aria-label="Resumen de horarios">
        <StatCard title="Bloques" value={visible.length} />
        <StatCard title="Días con clases" value={new Set(visible.map((b) => b.dia_semana)).size} />
        <StatCard title="Cursos" value={new Set(visible.map((b) => b.curso).filter(Boolean)).size} />
      </section>
      <section aria-label="Filtros de horarios" className="space-y-3">
        <div className="relative sm:max-w-md">
          <label className="sr-only" htmlFor="schedule-search">
            Buscar en horarios
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500"
          />
          <input
            id="schedule-search"
            type="search"
            className="input-field pl-12"
            placeholder="Curso, grado, profesor o aula"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <nav aria-label="Días del horario" className="mov-pestanas">
          <MarcaPestana />
          {opciones.map((d) => (
            <button key={d} type="button" aria-pressed={day === d} onClick={() => setDay(d)}>
              {d ? dayLabel(d) : 'Semana'}
            </button>
          ))}
        </nav>
        {(day || query) && (
          <button
            type="button"
            className="enlace"
            onClick={() => {
              setDay('');
              setQuery('');
            }}
          >
            Limpiar filtros
          </button>
        )}
      </section>
      <div ref={caja} {...gestos} style={{ touchAction: 'pan-y' }}>
      {!visible.length ? (
        <div
          role="status"
          className="py-8 text-center"
        >
          <p className="text-gray-500">
            {blocks.length ? 'Sin clases para estos filtros.' : emptyMessage}
          </p>
        </div>
      ) : (
        <div
          aria-label="Horario semanal"
          className={`semana ${day ? 'semana-dia' : ''}`}
        >
          {days
            .filter((d) => !day || d === day)
            .map((d) => {
              const rows = visible
                .filter((b) => b.dia_semana === d)
                .sort(
                  (a, b) =>
                    a.hora_inicio.localeCompare(b.hora_inicio) ||
                    a.hora_fin.localeCompare(b.hora_fin) ||
                    a.id - b.id
                );
              return (
                <section
                  key={d}
                  aria-label={`Clases del ${dayLabel(d)}`}
                  className="min-w-0"
                >
                  <h2 className="border-b border-(--app-line) pb-2">
                    {dayLabel(d)}{' '}
                    <span className="text-sm font-normal text-gray-500">
                      {rows.length} {rows.length === 1 ? 'bloque' : 'bloques'}
                    </span>
                  </h2>
                  {!rows.length ? (
                    <p className="py-3 text-gray-500">Sin clases</p>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {rows.map((b) => (
                        <article
                          key={b.id}
                          aria-label={`${b.curso || 'Curso'}, ${b.hora_inicio.slice(0, 5)}`}
                          className="bloque"
                        >
                          <p className="text-sm font-bold tabular-nums">
                            {b.hora_inicio.slice(0, 5)} a {b.hora_fin.slice(0, 5)}
                          </p>
                          <h3 className="break-words text-base font-bold [overflow-wrap:anywhere]">
                            {b.curso || 'Curso sin nombre'}
                          </h3>
                          <p className="break-words text-sm [overflow-wrap:anywhere]">
                            {[b.grado, b.periodo].filter(Boolean).join(', ')}
                          </p>
                          <p className="break-words text-sm [overflow-wrap:anywhere]">
                            {b.profesor || 'Sin profesor registrado'}
                          </p>
                          <p className="text-sm">{b.aula ? `Aula ${b.aula}` : 'Sin aula'}</p>
                          {b.historical && (
                            <p className="mt-2 text-sm font-semibold">
                              Horario histórico sin oferta; no se proyecta en el calendario.
                            </p>
                          )}
                          {actions && (
                            <div className="-mx-2 mt-1 flex flex-wrap">
                              {actions(b)}
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
        </div>
      )}
      </div>
    </div>
  );
}
