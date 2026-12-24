import Badge from '../../components/ui/Badge';
import DataTable from '../../components/ui/DataTable';
import PageHeading from '../../components/ui/PageHeading';
import { EsqueletoPagina } from '../../components/ui/Esqueletos';
import { useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga, Guardando } from '../../components/ui/KipuCargando';
import ResponsiveRecordTable from '../../components/ui/ResponsiveRecordTable';
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { alumnosApi, configuracionApi, matriculasApi } from '../../api/endpoints';
import type { Alumno, OfertaAcademica } from '../../types';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';

export default function OfertaDetailPage() {
  const { ofertaId, id } = useParams<{ ofertaId?: string; id?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const esAdmin = user?.rol === 'administrador';
  const [oferta, setOferta] = useState<OfertaAcademica | null>(null);
  const [ofertasCoincidentes, setOfertasCoincidentes] = useState<OfertaAcademica[]>([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [showAsignar, setShowAsignar] = useState(false);
  const [alumnosDisponibles, setAlumnosDisponibles] = useState<Alumno[]>([]);
  const [seleccionados, setSeleccionados] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [quitarMatriculaId, setQuitarMatriculaId] = useState<number | null>(null);

  const loadOferta = useCallback(async (idOferta: number) => {
    const response = await configuracionApi.getOferta(idOferta);
    setOferta(response.data.data || null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setOferta(null);
      setOfertasCoincidentes([]);
      try {
        if (ofertaId) {
          const response = await configuracionApi.getOferta(Number(ofertaId));
          if (!cancelled) setOferta(response.data.data || null);
        } else if (id) {
          const response = await configuracionApi.getOfertas({ curso_id: Number(id) });
          if (cancelled) return;
          const matches = response.data.data || [];
          if (matches.length === 1) {
            navigate(`/cursos/oferta/${matches[0].periodo_grado_curso_id}`, { replace: true });
          } else {
            setOfertasCoincidentes(matches);
          }
        }
      } catch (error: any) {
        if (!cancelled)
          setLoadError(error.response?.data?.message || 'No se pudo cargar la oferta académica');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id, ofertaId, navigate]);

  useActualizar(() => void refreshOferta());
  const refreshOferta = async () => {
    if (!oferta) return;
    try {
      await loadOferta(oferta.periodo_grado_curso_id);
    } catch (error) {
      toast.error('No se pudo actualizar el roster del curso');
    }
  };

  const abrirAsignacion = async () => {
    if (!oferta) return;
    setShowAsignar(true);
    setSeleccionados([]);
    try {
      const response = await alumnosApi.getAll({ limit: 100 });
      const asignados = new Set((oferta.alumnos || []).map((alumno) => alumno.alumno_id));
      setAlumnosDisponibles((response.data.data || []).filter((alumno) => !asignados.has(alumno.id)));
    } catch (error) {
      toast.error('No se pudieron cargar los alumnos');
    }
  };

  const toggleAlumno = (alumnoId: number) => {
    setSeleccionados((current) =>
      current.includes(alumnoId)
        ? current.filter((idAlumno) => idAlumno !== alumnoId)
        : [...current, alumnoId]
    );
  };

  const guardarAsignacion = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!oferta || seleccionados.length === 0) {
      toast.error('Selecciona al menos un alumno');
      return;
    }
    setSaving(true);
    let asignados = 0;
    let yaExistian = 0;
    try {
      for (const alumnoId of seleccionados) {
        try {
          await matriculasApi.create({
            alumno_id: alumnoId,
            curso_id: oferta.curso_id,
            periodo_academico_id: oferta.periodo_academico_id,
            grado_id: oferta.grado_id,
            auto_cursos: false
          });
          asignados++;
        } catch (error: any) {
          if (error.response?.status === 409) yaExistian++;
          else throw error;
        }
      }
      toast.success(`${asignados} asignados${yaExistian ? `, ${yaExistian} ya estaban matriculados` : ''}`);
      setShowAsignar(false);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'No se pudo completar la asignación');
    } finally {
      await refreshOferta();
      setSaving(false);
    }
  };

  const quitarMatricula = async () => {
    if (!quitarMatriculaId) return;
    try {
      await matriculasApi.delete(quitarMatriculaId);
      toast.success('Alumno retirado de esta oferta');
      setQuitarMatriculaId(null);
      await refreshOferta();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'No se pudo quitar al alumno');
    }
  };

  if (loadError)
    return (
      <ErrorCarga detalle={loadError} onReintentar={() => window.location.reload()} />
    );
  if (loading) return <EsqueletoPagina texto="Cargando el curso" />;

  if (ofertasCoincidentes.length > 0) {
    return (
      <div className="space-y-4">
        <PageHeading title="Elige el grado y el periodo" description="Este curso se dicta en más de una oferta.">
          <button type="button" onClick={() => navigate('/cursos')} className="btn-secondary">
            Volver a cursos
          </button>
        </PageHeading>
        <div className="filas">
          {ofertasCoincidentes.map((item) => (
            <button
              key={item.periodo_grado_curso_id}
              onClick={() => navigate(`/cursos/oferta/${item.periodo_grado_curso_id}`)}
              className="fila w-full text-left"
            >
              <span className="font-bold">{item.curso}</span>
              <span className="flex-1 text-gray-500">
                {item.grado}, {item.nivel}
              </span>
              <span className="text-gray-500">{item.periodo}</span>
              <span className="enlace">Ver curso</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (!oferta) {
    return (
      <div className="card py-10 text-center text-gray-500">
        No hay una oferta académica disponible para este curso.
      </div>
    );
  }

  const alumnos = oferta.alumnos || [];
  return (
    <div className="space-y-5">
      <PageHeading
        title={oferta.curso}
        description={`${oferta.grado}, ${oferta.nivel}. Periodo ${oferta.periodo}. Código ${oferta.codigo || `CUR-${oferta.curso_id}`}.`}
        principal={
          esAdmin && (
            <button type="button" onClick={abrirAsignacion} className="btn-primary">
              Asignar alumnos
            </button>
          )
        }
      >
        <button type="button" onClick={() => navigate('/cursos')} className="btn-secondary">
          Volver a cursos
        </button>
      </PageHeading>
      {oferta.descripcion && <p className="max-w-prose text-gray-500">{oferta.descripcion}</p>}

      <section className="con-lado">
        <div className="space-y-3">
          <h2>Alumnos ({alumnos.length})</h2>
          <DataTable
            data={alumnos.map((a) => ({ ...a, id: a.matricula_id }))}
            emptyMessage="No hay alumnos activos en esta oferta."
            onRowClick={(a) => navigate(`/alumnos/${a.alumno_id}?periodo_id=${oferta.periodo_academico_id}`)}
            columns={[
              { key: 'nombre', label: 'Alumno', render: (a) => `${a.apellido}, ${a.nombre}` },
              { key: 'codigo_alumno', label: 'Código', summary: true },
              {
                key: 'estado_matricula',
                label: 'Estado',
                render: (a) => (
                  <Badge variant={a.estado_matricula === 'activa' ? 'success' : 'default'}>
                    {a.estado_matricula}
                  </Badge>
                )
              },
              ...(esAdmin
                ? [
                    {
                      key: 'acciones',
                      label: '',
                      render: (a: any) => (
                        <button
                          type="button"
                          onClick={() => setQuitarMatriculaId(a.matricula_id)}
                          aria-label={`Quitar a ${a.nombre} ${a.apellido}`}
                          className="enlace enlace-rojo"
                        >
                          Quitar
                        </button>
                      )
                    }
                  ]
                : [])
            ]}
          />
        </div>

        <aside className="space-y-4">
          <div>
            <h2>Trabajar con este curso</h2>
            <div className="mt-3 grid gap-2">
              <button
                onClick={() => navigate(`/asistencias/oferta/${oferta.periodo_grado_curso_id}`)}
                className="btn-secondary justify-start!"
              >
                Pasar lista
              </button>
              <button
                onClick={() =>
                  navigate(`/asistencias/oferta/${oferta.periodo_grado_curso_id}?vista=historial`)
                }
                className="btn-secondary justify-start!"
              >
                Ver historial de asistencia
              </button>
              <button
                onClick={() => navigate(`/calificaciones/oferta/${oferta.periodo_grado_curso_id}`)}
                className="btn-secondary justify-start!"
              >
                Libro de calificaciones
              </button>
            </div>
          </div>
          <div className="card">
            <h2>Profesores</h2>
            {esAdmin && (
              <button
                className="btn-secondary mt-2"
                onClick={() =>
                  navigate(
                    `/admin/configuracion-academica?periodo_id=${oferta.periodo_academico_id}&grado_id=${oferta.grado_id}&curso_id=${oferta.curso_id}`
                  )
                }
              >
                Gestionar docentes en Estructura
              </button>
            )}
            {(oferta.profesores || []).length === 0 ? (
              <p className="mt-2 text-gray-500">Sin profesores asignados</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {oferta.profesores?.map((profesor) => (
                  <li key={profesor.id}>
                    <p className="font-semibold">
                      {profesor.nombre} {profesor.apellido}
                    </p>
                    {profesor.email && <p className="break-all text-sm text-gray-500">{profesor.email}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </section>

      <Modal
        isOpen={showAsignar}
        onClose={() => setShowAsignar(false)}
        title={`Asignar alumnos a ${oferta.curso}`}
        size="lg"
      >
        <form onSubmit={guardarAsignacion} className="space-y-4">
          <p className="text-sm text-gray-600">
            {oferta.grado}, {oferta.periodo}. La matrícula se creará únicamente para esta oferta.
          </p>
          <div className="max-h-80 space-y-1 overflow-y-auto rounded border border-gray-200 p-2">
            {alumnosDisponibles.length === 0 ? (
              <p className="py-4 text-center text-sm text-gray-500">No hay alumnos disponibles</p>
            ) : (
              alumnosDisponibles.map((alumno) => (
                <label
                  key={alumno.id}
                  className="flex items-center gap-3 rounded px-2 py-2 text-sm hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={seleccionados.includes(alumno.id)}
                    onChange={() => toggleAlumno(alumno.id)}
                  />
                  <span className="font-semibold">
                    {alumno.apellido}, {alumno.nombre}
                  </span>
                  <span className="ml-auto font-mono text-xs text-gray-500">{alumno.codigo_alumno}</span>
                </label>
              ))
            )}
          </div>
          <div className="form-actions">
            <button type="button" onClick={() => setShowAsignar(false)} className="btn-secondary">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || seleccionados.length === 0}
              className="btn-primary disabled:opacity-50"
            >
              {saving ? <Guardando texto="Asignando…" /> : `Asignar ${seleccionados.length}`}
            </button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        isOpen={quitarMatriculaId !== null}
        onClose={() => setQuitarMatriculaId(null)}
        onConfirm={quitarMatricula}
        title="Quitar alumno"
        message="Se eliminará la matrícula de esta oferta. ¿Deseas continuar?"
      />
    </div>
  );
}
