import PageHeading from '../../components/ui/PageHeading';
import { useActualizar } from '../../hooks/useMovimiento';
import React, { useEffect, useRef, useState } from 'react';
import DataTable from '../../components/ui/DataTable';
import Modal from '../../components/ui/Modal';
import { columnasMatricula, detalleMatricula } from '../../components/academics/matriculasPorAlumno';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import StatCard from '../../components/ui/StatCard';
import { matriculasApi, alumnosApi, gradosApi, cursosApi, configuracionApi } from '../../api/endpoints';
import { usePagination } from '../../hooks/usePagination';
import { usePeriodo } from '../../context/PeriodoContext';
import toast from 'react-hot-toast';

export default function MatriculasPage() {
  const [matriculas, setMatriculas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { page, totalPages, total, updateFromResponse, setPage } = usePagination();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [eliminar, setEliminar] = useState<{ id: number; cual: string } | null>(null);
  const [estadisticas, setEstadisticas] = useState<any>(null);
  const { periodoId: periodoFilter, periodos } = usePeriodo();

  // Al cambiar de periodo, una respuesta atrasada del anterior no debe tapar a la nueva.
  const vigente = useRef('');
  vigente.current = `${periodoFilter}-${page}`;

  // Datos para formularios
  const [alumnos, setAlumnos] = useState<any[]>([]);
  const [grados, setGrados] = useState<any[]>([]);
  const [cursos, setCursos] = useState<any[]>([]);
  const [cursosDelGrado, setCursosDelGrado] = useState<any[]>([]);

  const [formData, setFormData] = useState({
    alumno_id: '',
    curso_id: '',
    periodo_academico_id: '',
    grado_id: '',
    observaciones: '',
    auto_cursos: true
  });

  // Cuando se elige grado y periodo (sin curso concreto), se muestran
  // los cursos que se inscribirán automáticamente según la configuración
  useActualizar(() => {
    void loadData();
    void loadEstadisticas();
  });
  useEffect(() => {
    const cargarCursosDelGrado = async () => {
      if (!formData.grado_id || !formData.periodo_academico_id || formData.curso_id) {
        setCursosDelGrado([]);
        return;
      }
      try {
        const res = await configuracionApi.getCursosDeGrado(
          Number(formData.periodo_academico_id),
          Number(formData.grado_id)
        );
        setCursosDelGrado(res.data.data || []);
      } catch (error) {
        console.error(error);
        setCursosDelGrado([]);
      }
    };
    cargarCursosDelGrado();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.grado_id, formData.periodo_academico_id, formData.curso_id]);

  useEffect(() => {
    loadReferencias();
  }, []);
  useEffect(() => {
    setPage(1); /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [periodoFilter]);
  useEffect(() => {
    loadData();
    loadEstadisticas();
  }, [page, periodoFilter]);

  const loadData = async () => {
    const pedido = vigente.current;
    setLoading(true);
    try {
      const res = await matriculasApi.getAll({ page, limit: 20, periodo_id: periodoFilter || undefined });
      if (pedido !== vigente.current) return;
      setMatriculas(res.data.data || []);
      updateFromResponse(res.data.total || 0, res.data.totalPages || 1);
    } catch (error) {
      console.error(error);
    } finally {
      if (pedido === vigente.current) setLoading(false);
    }
  };

  const loadReferencias = async () => {
    try {
      const [alumRes, gradRes, curRes] = await Promise.all([
        alumnosApi.getAll({ limit: 100 }),
        gradosApi.getAll(),
        cursosApi.getAll({ limit: 100 })
      ]);
      setAlumnos(alumRes.data.data || []);
      setGrados(gradRes.data.data || []);
      setCursos(curRes.data.data || []);
    } catch (error) {
      console.error(error);
    }
  };

  const loadEstadisticas = async () => {
    const pedido = vigente.current;
    try {
      const res = await matriculasApi.getEstadisticas(
        periodoFilter ? { periodo_id: Number(periodoFilter) } : undefined
      );
      if (pedido === vigente.current) setEstadisticas(res.data.data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        grado_id: formData.grado_id || null,
        curso_id: formData.curso_id || null,
        observaciones: formData.observaciones || undefined
      };
      if (editing) {
        await matriculasApi.update(editing.id, payload);
        toast.success('Matrícula actualizada');
      } else {
        const res = await matriculasApi.create(payload);
        const creados = res.data.data as any;
        const inscritos = creados?.cursos_inscritos;
        toast.success(
          inscritos && inscritos > 1
            ? `Matrícula registrada: ${inscritos} cursos inscritos`
            : res.data.message || 'Matrícula registrada'
        );
      }
      setShowModal(false);
      setEditing(null);
      resetForm();
      loadData();
      loadEstadisticas();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error al guardar');
    }
  };

  const handleDelete = async () => {
    if (!eliminar) return;
    try {
      await matriculasApi.delete(eliminar.id);
      toast.success('Matrícula eliminada');
      setEliminar(null);
      loadData();
      loadEstadisticas();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error al eliminar');
    }
  };

  const resetForm = () => {
    setFormData({
      alumno_id: '',
      curso_id: '',
      periodo_academico_id: '',
      grado_id: '',
      observaciones: '',
      auto_cursos: true
    });
  };

  const openEdit = (matricula: any) => {
    setEditing(matricula);
    setFormData({
      alumno_id: matricula.alumno_id?.toString() || '',
      curso_id: matricula.curso_id?.toString() || '',
      periodo_academico_id: matricula.periodo_academico_id?.toString() || '',
      grado_id: matricula.grado_id?.toString() || '',
      observaciones: matricula.observaciones || '',
      auto_cursos: false
    });
    setShowModal(true);
  };

  const detalle = detalleMatricula((m, i) => {
    const cual = `${m.alumno_nombre} ${m.alumno_apellido}${i.curso ? ` en ${i.curso}` : ''}`;
    return (
      <span className="flex gap-1">
        <button
          type="button"
          onClick={() => openEdit({ ...m, ...i })}
          className="enlace"
          aria-label={`Editar matrícula de ${cual}`}
        >
          Editar
        </button>
        <button
          type="button"
          onClick={() => setEliminar({ id: i.id, cual })}
          className="enlace enlace-rojo"
          aria-label={`Eliminar matrícula de ${cual}`}
        >
          Eliminar
        </button>
      </span>
    );
  });

  return (
    <div className="space-y-4">
      <PageHeading
        title="Matrículas"
        description="Los alumnos matriculados y los cursos de cada uno."
        principal={
          <button
            type="button"
            onClick={() => {
              resetForm();
              setEditing(null);
              setFormData((fd) => ({ ...fd, periodo_academico_id: periodoFilter }));
              setShowModal(true);
            }}
            className="btn-primary"
          >
            Nueva Matrícula
          </button>
        }
      />
      {estadisticas && (
        <div>
          <StatCard
            title="Alumnos matriculados"
            value={estadisticas.general?.alumnos || 0}
          />
          <StatCard title="Cursos activos" value={estadisticas.general?.activas || 0} tono="bien" />
          <StatCard
            title="Cursos pendientes"
            value={estadisticas.general?.pendientes || 0}
          />
          <StatCard
            title="Cursos cancelados"
            value={estadisticas.general?.canceladas || 0}
          />
        </div>
      )}

      <p className="text-sm text-gray-500">
        {periodoFilter ? (
          <>
            Mostrando matrículas de{' '}
            <span className="font-medium text-gray-700">
              {periodos.find((p) => String(p.id) === periodoFilter)?.nombre}
            </span>
            . Cambia el periodo en el botón de arriba para consultar el histórico.
          </>
        ) : (
          'Mostrando matrículas de todos los periodos académicos.'
        )}
      </p>

      <DataTable
        columns={columnasMatricula(!periodoFilter)}
        detalle={detalle}
        data={matriculas}
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={setPage}
        isLoading={loading}
        emptyMessage={
          periodoFilter ? 'No hay matrículas para el periodo seleccionado' : 'No hay matrículas registradas'
        }
      />

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditing(null);
        }}
        title={editing ? 'Editar Matrícula' : 'Nueva Matrícula'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block font-semibold">Alumno *</label>
              <select
                value={formData.alumno_id}
                onChange={(e) => setFormData({ ...formData, alumno_id: e.target.value })}
                className="input-field"
                required
              >
                <option value="">Seleccionar alumno...</option>
                {alumnos.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nombre} {a.apellido} ({a.codigo_alumno})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Periodo Académico *</label>
              <select
                value={formData.periodo_academico_id}
                onChange={(e) => setFormData({ ...formData, periodo_academico_id: e.target.value })}
                className="input-field"
                required
              >
                <option value="">Seleccionar periodo...</option>
                {periodos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Grado *</label>
              <select
                value={formData.grado_id}
                onChange={(e) => setFormData({ ...formData, grado_id: e.target.value })}
                className="input-field"
                required
              >
                <option value="">Seleccionar grado...</option>
                {grados.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nombre} ({g.nivel})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Curso (opcional)</label>
              <select
                value={formData.curso_id}
                onChange={(e) => setFormData({ ...formData, curso_id: e.target.value })}
                className="input-field"
              >
                <option value="">Sin curso asignado</option>
                {cursos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                    {c.grado_nombre ? `, ${c.grado_nombre}` : ''}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-gray-500">
                Si eliges un curso se crea solo esa matrícula; si lo dejas vacío se inscriben todos los cursos
                del grado.
              </p>
            </div>
          </div>

          {/* Inscripción automática de cursos configurados */}
          {!editing && !formData.curso_id && (
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={formData.auto_cursos}
                  onChange={(e) => setFormData({ ...formData, auto_cursos: e.target.checked })}
                  className="mt-0.5 rounded"
                />
                <span className="text-sm text-gray-700">
                  <span className="font-medium">Inscribir automáticamente los cursos del grado</span>
                  <br />
                  <span className="text-xs text-gray-500">
                    Usa la configuración del periodo académico (Estructura Académica).
                  </span>
                </span>
              </label>
              {formData.auto_cursos &&
                (cursosDelGrado.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {cursosDelGrado.map((curso) => (
                      <span
                        key={curso.curso_id}
                        className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-700"
                      >
                        {curso.curso}
                        {curso.profesores?.length > 0
                          ? `, ${curso.profesores.map((p: any) => `${p.nombre} ${p.apellido}`).join(', ')}`
                          : ', sin profesor'}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-amber-600">
                    {formData.grado_id && formData.periodo_academico_id
                      ? 'Este grado no tiene cursos configurados en el periodo (se creará una sola matrícula).'
                      : 'Elige periodo y grado para ver los cursos que se inscribirán.'}
                  </p>
                ))}
            </div>
          )}
          <div>
            <label className="mb-1 block font-semibold">Observaciones</label>
            <textarea
              value={formData.observaciones}
              onChange={(e) => setFormData({ ...formData, observaciones: e.target.value })}
              className="input-field"
              rows={2}
            />
          </div>
          <div className="form-actions">
            <button
              type="button"
              onClick={() => {
                setShowModal(false);
                setEditing(null);
              }}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              {editing ? 'Actualizar' : 'Registrar'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!eliminar}
        onClose={() => setEliminar(null)}
        onConfirm={handleDelete}
        title="Eliminar Matrícula"
        message={`Se eliminará la matrícula de ${eliminar?.cual || ''}. Esta acción no se puede deshacer.`}
      />
    </div>
  );
}
