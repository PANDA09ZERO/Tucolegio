import { EsqueletoLineas } from '../../components/ui/Esqueletos';
import { usePrimeraCarga, useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga } from '../../components/ui/KipuCargando';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Badge from '../../components/ui/Badge';
import { incidenciasApi } from '../../api/endpoints';
import type { Incidencia } from '../../types';
import {
  estadoVariant,
  estadosIncidencia,
  fechaIncidencia,
  gravedadVariant,
  gravedades,
  tiposIncidencia
} from './incidencias';

/** Historial de incidencias de un alumno (detalle del alumno y vista del apoderado). */
export default function IncidenciasAlumno({
  alumnoId,
  registrarHref,
  vistaFamilia = false
}: {
  alumnoId: number;
  registrarHref?: string;
  vistaFamilia?: boolean;
}) {
  const [items, setItems] = useState<Incidencia[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0);
  const primera = usePrimeraCarga(loading, items.length > 0, String(alumnoId));
  useActualizar(() => setReload((n) => n + 1));
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    incidenciasApi
      .getByAlumno(alumnoId)
      .then((r) => {
        if (active) setItems(r.data.data || []);
      })
      .catch((e) => {
        if (active) setError(e.response?.data?.message || 'No se pudieron cargar las incidencias');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [alumnoId, reload]);

  return (
    <section className="card space-y-3" id="student-incidencias">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>
          Incidencias de conducta
        </h2>
        {registrarHref && (
          <Link className="btn-secondary" to={registrarHref}>
            Registrar incidencia
          </Link>
        )}
      </div>
      {vistaFamilia && (
        <p className="text-gray-500">
          Registros de conducta informados por la institución. Para conversar sobre alguno, comunícate con
          administración o el tutor.
        </p>
      )}
      {primera ? (
        <EsqueletoLineas texto="Cargando incidencias" />
      ) : error ? (
        <ErrorCarga dentro detalle={error} onReintentar={() => setReload((n) => n + 1)} />
      ) : !items.length ? (
        <p className="text-gray-500">Sin incidencias registradas.</p>
      ) : (
        <ul className="filas">
          {items.map((i) => (
            <li key={i.id} className="fila block!">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{tiposIncidencia[i.tipo]}</span>
                <Badge variant={gravedadVariant(i.gravedad)}>{gravedades[i.gravedad]}</Badge>
                <Badge variant={estadoVariant(i.estado)}>{estadosIncidencia[i.estado]}</Badge>
                <span className="ml-auto text-sm text-gray-500">
                  {fechaIncidencia(i.fecha, i.hora)}
                  {i.lugar ? ', ' + i.lugar : ''}
                </span>
              </div>
              <p className="mt-2 max-w-prose whitespace-pre-line">
                {i.descripcion}
              </p>
              {i.medida_tomada && (
                <p className="mt-1 max-w-prose">
                  <span className="font-semibold">Medida tomada:</span> {i.medida_tomada}
                </p>
              )}
              {i.resolucion && (
                <p className="mt-1 max-w-prose">
                  <span className="font-semibold">Resolución:</span> {i.resolucion}
                </p>
              )}
              {!vistaFamilia && i.reportado_nombre && (
                <p className="mt-1 text-sm text-gray-500">
                  Registrado por {i.reportado_nombre} {i.reportado_apellido}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
