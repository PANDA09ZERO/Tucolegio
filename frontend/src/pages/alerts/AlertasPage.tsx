import StatCard from '../../components/ui/StatCard';
import { EsqueletoPagina } from '../../components/ui/Esqueletos';
import { usePrimeraCarga, useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga, KipuPequeno } from '../../components/ui/KipuCargando';
import PageHeading from '../../components/ui/PageHeading';
import { useAuth } from '../../context/AuthContext';
import { useEffect, useState } from 'react';
import Badge from '../../components/ui/Badge';
import { alertasApi } from '../../api/endpoints';
import { usePagination } from '../../hooks/usePagination';
import type { Alerta } from '../../types';
import toast from 'react-hot-toast';

export default function AlertasPage() {
  const { user } = useAuth();
  const canManage = user?.rol === 'administrador' || user?.rol === 'profesor';
  const esAdmin = user?.rol === 'administrador';
  const [evaluando, setEvaluando] = useState(false);
  const [criterios, setCriterios] = useState<any>(null);
  useActualizar(() => {
    void loadAlertas();
    void loadStats();
  });
  useEffect(() => {
    if (canManage)
      alertasApi
        .getCriterios()
        .then((r) => setCriterios(r.data.data))
        .catch(() => setCriterios(null));
  }, [canManage]);
  const evaluarAhora = async () => {
    setEvaluando(true);
    try {
      const r = (await alertasApi.evaluar()).data.data;
      if (!r?.periodo) toast('No hay un periodo vigente para revisar');
      else
        toast.success(
          `Revisados ${r.evaluados} alumnos: ${r.creadas} nuevas, ${r.actualizadas} actualizadas, ${r.superadas} superadas`
        );
      loadAlertas();
      loadStats();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'No se pudieron revisar las alertas');
    } finally {
      setEvaluando(false);
    }
  };
  const items = (a: Alerta) => {
    try {
      const v = typeof a.indicadores === 'string' ? JSON.parse(a.indicadores) : a.indicadores;
      return Array.isArray(v?.items) ? v.items : [];
    } catch {
      return [];
    }
  };
  const etiqueta: Record<string, string> = {
    faltas: 'Faltas',
    tardanzas: 'Tardanzas',
    notas: 'Notas',
    conducta: 'Conducta'
  };
  const estadoTexto: Record<string, string> = {
    activa: 'Activa',
    atendida: 'Atendida',
    resuelta: 'Resuelta',
    expirada: 'Superada'
  };
  const [loadError, setLoadError] = useState('');
  const [statsError, setStatsError] = useState('');
  const [updating, setUpdating] = useState<number | null>(null);
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState('activa');
  const [filtroRiesgo, setFiltroRiesgo] = useState('');
  const [stats, setStats] = useState<any>(null);
  const { page, totalPages, updateFromResponse, setPage } = usePagination();
  const primera = usePrimeraCarga(loading, alertas.length > 0, `${filtroEstado}-${filtroRiesgo}-${page}`);

  useEffect(() => {
    loadAlertas();
    loadStats();
  }, [page, filtroEstado, filtroRiesgo]);

  const loadAlertas = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const params: any = { page, limit: 20, estado: filtroEstado };
      if (filtroRiesgo) params.tipo_riesgo = filtroRiesgo;
      const res = await alertasApi.getAll(params);
      setAlertas(res.data.data || []);
      updateFromResponse(res.data.total || 0, res.data.totalPages || 1);
    } catch (error: any) {
      setAlertas([]);
      setLoadError(error.response?.data?.message || 'No se pudieron cargar las alertas');
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    setStatsError('');
    try {
      const res = await alertasApi.getEstadisticas();
      setStats(res.data.data);
    } catch (error: any) {
      setStats(null);
      setStatsError(error.response?.data?.message || 'No se pudo cargar el resumen de alertas');
    }
  };

  const handleEstado = async (id: number, estado: string) => {
    setUpdating(id);
    try {
      await alertasApi.updateEstado(id, estado);
      toast.success(
        estado === 'resuelta'
          ? 'Alerta marcada como resuelta'
          : estado === 'atendida'
            ? 'Alerta marcada como atendida'
            : 'Alerta reabierta'
      );
      loadAlertas();
      loadStats();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'No se pudo actualizar la alerta');
    } finally {
      setUpdating(null);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeading
        title="Alertas"
        description="Alertas generadas automáticamente según faltas, tardanzas, notas e incidencias de conducta."
        principal={
          esAdmin && (
            <button type="button" className="btn-primary" disabled={evaluando} onClick={evaluarAhora}>
              {evaluando ? <KipuPequeno /> : null}
              {evaluando ? 'Revisando…' : 'Revisar ahora'}
            </button>
          )
        }
      />
      {(loadError || statsError) && (
        <ErrorCarga detalle={loadError || statsError} onReintentar={() => { loadAlertas(); loadStats(); }} />
      )}
      {stats && (
        <div>
          <StatCard title="Alertas activas" value={stats.activas || 0} />
          <StatCard
            title="Riesgo alto"
            value={stats.alto_riesgo || 0}
            tono={Number(stats.alto_riesgo) ? 'alerta' : undefined}
          />
          <StatCard title="Riesgo medio" value={stats.medio_riesgo || 0} />
          <StatCard title="Riesgo bajo" value={stats.bajo_riesgo || 0} />
        </div>
      )}

      <div className="filtros">
        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          aria-label="Estado"
          className="input-field"
        >
          <option value="activa">Activas</option>
          <option value="atendida">Atendidas</option>
          <option value="resuelta">Resueltas</option>
          <option value="expirada">Superadas</option>
          <option value="">Todas</option>
        </select>
        <select
          value={filtroRiesgo}
          onChange={(e) => setFiltroRiesgo(e.target.value)}
          aria-label="Nivel de riesgo"
          className="input-field"
        >
          <option value="">Todos los niveles</option>
          <option value="alto">Riesgo alto</option>
          <option value="medio">Riesgo medio</option>
          <option value="bajo">Riesgo bajo</option>
        </select>
      </div>

      <div className="filas">
        {primera ? (
          <EsqueletoPagina texto="Cargando alertas" />
        ) : loadError ? null : alertas.length === 0 ? (
          <p className="py-8 text-center text-gray-500">
            No hay alertas{filtroEstado === 'activa' ? ' activas' : ' con estos filtros'}.
          </p>
        ) : (
          alertas.map((alerta) => (
            <article key={alerta.id} className="fila items-start!">
                <div className="min-w-0 flex-1 basis-80">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge
                      variant={
                        alerta.tipo_riesgo === 'alto'
                          ? 'danger'
                          : alerta.tipo_riesgo === 'medio'
                            ? 'warning'
                            : 'default'
                      }
                    >
                      Riesgo {alerta.tipo_riesgo}
                    </Badge>
                    <Badge variant="default">{estadoTexto[alerta.estado] || alerta.estado}</Badge>
                  </div>
                  <h2 className="text-lg!">
                    {alerta.alumno_nombre} {alerta.alumno_apellido}
                  </h2>
                  <p className="text-sm text-gray-500">
                    {[alerta.grado, alerta.codigo_alumno].filter(Boolean).join(', ')}
                  </p>
                  {items(alerta).length ? (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {items(alerta).map((i: any) => (
                        <li key={i.tipo}>
                          <Badge
                            variant={
                              i.riesgo === 'alto' ? 'danger' : i.riesgo === 'medio' ? 'warning' : 'info'
                            }
                          >
                            {etiqueta[i.tipo] || i.tipo}: {i.valor}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="mt-2 max-w-prose">{alerta.descripcion}</p>
                  {alerta.recomendacion && (
                    <p className="mt-1 max-w-prose text-gray-500">Recomendación: {alerta.recomendacion}</p>
                  )}
                  <p className="mt-1 text-sm text-gray-500">{new Date(alerta.created_at).toLocaleString()}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {/* Activa → atender o resolver; atendida → resolver o volver a activa; resuelta → reabrir.
                      Las superadas las cierra la revisión automática y no tienen acciones. */}
                  {canManage && alerta.estado === 'activa' && (
                    <button
                      disabled={updating === alerta.id}
                      onClick={() => handleEstado(alerta.id, 'atendida')}
                      className="btn-secondary"
                    >
                      Atender
                    </button>
                  )}
                  {canManage && (alerta.estado === 'activa' || alerta.estado === 'atendida') && (
                    <button
                      disabled={updating === alerta.id}
                      onClick={() => handleEstado(alerta.id, 'resuelta')}
                      className="btn-primary"
                    >
                      {alerta.estado === 'atendida' ? 'Marcar como resuelta' : 'Resolver'}
                    </button>
                  )}
                  {canManage && alerta.estado === 'atendida' && (
                    <button
                      disabled={updating === alerta.id}
                      onClick={() => handleEstado(alerta.id, 'activa')}
                      className="btn-secondary"
                    >
                      Volver a activa
                    </button>
                  )}
                  {canManage && alerta.estado === 'resuelta' && (
                    <button
                      disabled={updating === alerta.id}
                      onClick={() => handleEstado(alerta.id, 'activa')}
                      className="btn-secondary"
                    >
                      Reabrir
                    </button>
                  )}
                </div>
            </article>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <nav className="flex items-center justify-between gap-3" aria-label="Páginas de alertas">
          <span className="text-gray-500">
            Página {page} de {totalPages}
          </span>
          <span className="flex gap-2">
            <button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Anterior
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Siguiente
            </button>
          </span>
        </nav>
      )}
      {canManage && (
        <div className="card">
          <div className="max-w-prose text-gray-500">
            <h2 className="mb-2">Cómo se generan las alertas</h2>
            {criterios ? (
              <p>
                El sistema revisa cada 6 horas a los alumnos del periodo vigente (últimos{' '}
                {criterios.ventanaDias} días): <b>faltas</b> sin justificar desde {criterios.faltas.medio}{' '}
                días (alto desde {criterios.faltas.alto}), <b>tardanzas</b> desde {criterios.tardanzas.bajo}{' '}
                días, <b>cursos</b> con promedio menor a {criterios.notaAprobatoria} y <b>incidencias</b> de
                conducta (una grave es riesgo alto). Si la situación mejora, la alerta pasa a "Superada".
              </p>
            ) : (
              <p>
                El sistema revisa periódicamente faltas, tardanzas, notas e incidencias del periodo vigente.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
