import SearchInput from '../../components/ui/SearchInput';
import DataTable from '../../components/ui/DataTable';
import PageHeading from '../../components/ui/PageHeading';
import { EsqueletoRegistros } from '../../components/ui/Esqueletos';
import { usePrimeraCarga, useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga } from '../../components/ui/KipuCargando';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { configuracionApi } from '../../api/endpoints';
import type { OfertaAcademica } from '../../types';
import Badge from '../../components/ui/Badge';
import { useAuth } from '../../context/AuthContext';
import { usePeriodo } from '../../context/PeriodoContext';
import { useDebounce } from '../../hooks/useDebounce';

type Modo = 'cursos' | 'notas' | 'asistencia';
export default function ProfesorOfertasPage({ modo = 'cursos' }: { modo?: Modo }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isTeacher = user?.rol === 'profesor';
  const [searchParams] = useSearchParams();
  const [busqueda, setBusqueda] = useState(searchParams.get('search') || '');
  const search = useDebounce(busqueda.trim());
  const [gradoId, setGradoId] = useState<number | null>(null);
  // Contexto global de periodo académico (vigente por defecto)
  const { periodoId: periodo, periodos } = usePeriodo();
  const [ofertas, setOfertas] = useState<OfertaAcademica[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const primera = usePrimeraCarga(loading, ofertas.length > 0, `${periodo}-${search}`);
  useActualizar(() => setReload((n) => n + 1));
  useEffect(() => {
    let active = true;
    if (!periodo) {
      setOfertas([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    configuracionApi
      .getOfertas({ periodo_id: Number(periodo), search: search || undefined })
      .then((r) => {
        if (active) setOfertas(r.data.data || []);
      })
      .catch((e) => {
        if (active) setError(e.response?.data?.message || 'No se pudieron cargar las ofertas');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [periodo, reload, search]);

  const title = !isTeacher
    ? modo === 'notas'
      ? 'Libros de calificaciones'
      : modo === 'asistencia'
        ? 'Asistencia por oferta'
        : 'Ofertas académicas'
    : modo === 'notas'
      ? 'Mis libros de calificaciones'
      : modo === 'asistencia'
        ? 'Asistencia de mis cursos'
        : 'Mis cursos asignados';
  const selected = periodos.find((p) => String(p.id) === periodo);

  const grados = [...new Map(ofertas.map((o) => [o.grado_id, o])).values()];
  const elegido = grados.some((g) => g.grado_id === gradoId) ? gradoId : null;
  const visibles = elegido === null ? ofertas : ofertas.filter((o) => o.grado_id === elegido);
  const base =
    modo === 'notas' ? '/calificaciones/oferta/' : modo === 'asistencia' ? '/asistencias/oferta/' : '/cursos/oferta/';
  const accion = modo === 'notas' ? 'Abrir libro' : modo === 'asistencia' ? 'Pasar lista' : 'Ver curso';

  return (
    <div className="space-y-5">
      <PageHeading
        title={title}
        description={
          isTeacher
            ? 'Elige el curso y el grado. Los periodos históricos son de solo consulta.'
            : 'Elige el grado y el curso para consultar o registrar información.'
        }
      />
      <div className="filtros">
        <SearchInput value={busqueda} onChange={setBusqueda} placeholder="Buscar curso o grado..." />
      </div>
      {error ? (
        <ErrorCarga detalle={error} onReintentar={() => setReload((v) => v + 1)} />
      ) : primera ? (
        <EsqueletoRegistros resumen={1} texto="Cargando cursos" />
      ) : !ofertas.length ? (
        <p className="py-6 text-gray-500">
          {search
            ? 'No hay cursos con esa búsqueda'
            : isTeacher
              ? 'No tienes ofertas académicas asignadas'
              : 'No hay ofertas académicas configuradas'}
          {selected ? ' en ' + selected.nombre : ''}.
          {!search && ' Las asignaciones se administran desde Estructura académica.'}
        </p>
      ) : (
        <div className="con-indice">
          <nav className="indice" aria-label="Grados">
            <button type="button" aria-pressed={elegido === null} onClick={() => setGradoId(null)}>
              Todos los grados
            </button>
            {grados.map((g) => (
              <button
                key={g.grado_id}
                type="button"
                aria-pressed={elegido === g.grado_id}
                onClick={() => setGradoId(g.grado_id)}
              >
                {g.grado} <small>{g.nivel}</small>
              </button>
            ))}
          </nav>
          <DataTable
            data={visibles.map((o) => ({ ...o, id: o.periodo_grado_curso_id }))}
            columns={[
              { key: 'curso', label: 'Curso' },
              { key: 'grado', label: 'Grado', summary: true, render: (o) => `${o.grado}, ${o.nivel}` },
              { key: 'alumnos_count', label: 'Alumnos', render: (o) => o.alumnos_count || 0 },
              {
                key: 'periodo',
                label: 'Periodo',
                render: (o) => (
                  <>
                    {o.periodo}{' '}
                    <Badge variant={o.periodo_activo ? 'success' : 'info'}>
                      {o.periodo_activo ? 'Vigente' : isTeacher ? 'Solo consulta' : 'Histórico'}
                    </Badge>
                  </>
                )
              },
              {
                key: 'acciones',
                label: '',
                render: (o) => (
                  <button
                    type="button"
                    className="enlace"
                    aria-label={`${accion}: ${o.curso}, ${o.grado}`}
                    onClick={() => navigate(`${base}${o.periodo_grado_curso_id}`)}
                  >
                    {accion}
                  </button>
                )
              }
            ]}
          />
        </div>
      )}
    </div>
  );
}
