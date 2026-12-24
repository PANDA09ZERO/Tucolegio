import PageHeading from '../../components/ui/PageHeading';
import { EsqueletoLineas } from '../../components/ui/Esqueletos';
import { useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga, Guardando } from '../../components/ui/KipuCargando';
import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import StudentMobileCard from './StudentMobileCard';
import DataTable from '../../components/ui/DataTable';
import Modal from '../../components/ui/Modal';
import DniLookupField from '../../components/ui/DniLookupField';
import SearchInput from '../../components/ui/SearchInput';
import Badge from '../../components/ui/Badge';
import { alumnosApi, gradosApi, configuracionApi, matriculasApi } from '../../api/endpoints';
import { usePagination } from '../../hooks/usePagination';
import { useDebounce } from '../../hooks/useDebounce';
import type { Alumno } from '../../types';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { usePeriodo } from '../../context/PeriodoContext';
import CreatedCredentialsModal from '../../components/ui/CreatedCredentialsModal';
import type { CreatedAccountCredentials } from '../../types';

export default function AlumnosPage() {
  const { user } = useAuth();
  const canManageStudents = user?.rol === 'administrador';
  const navigate = useNavigate();
  const [alumnos, setAlumnos] = useState<Alumno[]>([]);
  const listRequest = useRef(0);
  const [listError, setListError] = useState('');
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const { page, totalPages, total, updateFromResponse, setPage } = usePagination();
  const [showModal, setShowModal] = useState(false);
  const [editingAlumno, setEditingAlumno] = useState<Alumno | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<CreatedAccountCredentials | null>(null);
  const [formData, setFormData] = useState({
    nombre: '',
    apellido: '',
    email: '',
    password: '',
    dni: '',
    telefono: '',
    direccion: '',
    fecha_nacimiento: '',
    genero: 'M'
  });

  const [saving, setSaving] = useState(false);

  // Contexto global de periodo académico (vigente por defecto)
  const { periodoId: periodoFilter, periodos, listo } = usePeriodo();
  // 'con' = alumnos con matrícula en el periodo; 'sin' = candidatos a rematrícula
  const [matriculaPeriodo, setMatriculaPeriodo] = useState<'con' | 'sin'>('con');

  // Rematrícula (alumnos de periodos anteriores → periodo seleccionado)
  const [rematriculaAlumno, setRematriculaAlumno] = useState<Alumno | null>(null);
  const [remGradoId, setRemGradoId] = useState('');
  const [remObservaciones, setRemObservaciones] = useState('');
  const [remAutoCursos, setRemAutoCursos] = useState(true);
  const [remCursosDelGrado, setRemCursosDelGrado] = useState<any[]>([]);
  const [remGrados, setRemGrados] = useState<any[]>([]);
  const [savingRem, setSavingRem] = useState(false);
  const [remLoading, setRemLoading] = useState(false);
  const [remError, setRemError] = useState('');
  const [coursesLoading, setCoursesLoading] = useState(false);
  const [coursesError, setCoursesError] = useState('');
  const [coursesAttempt, setCoursesAttempt] = useState(0);
  const remRequest = useRef(0);

  useActualizar(() => void loadAlumnos());
  useEffect(() => {
    setPage(1);
    setRematriculaAlumno(null);
    remRequest.current++; /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [periodoFilter]);

  useEffect(() => {
    if (listo) void loadAlumnos();
    return () => {
      listRequest.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, debouncedSearch, periodoFilter, matriculaPeriodo, listo]);

  const loadAlumnos = async () => {
    const request = ++listRequest.current;
    setLoading(true);
    setListError('');
    try {
      const params: any = { page, limit: 20, search: debouncedSearch };
      if (periodoFilter) {
        params.periodo_id = Number(periodoFilter);
        params.matricula_periodo = matriculaPeriodo;
      }
      const res = await alumnosApi.getAll(params);
      if (request !== listRequest.current) return;
      if (!Array.isArray(res.data.data)) throw new Error('Respuesta inválida del listado de alumnos');
      setAlumnos(res.data.data);
      updateFromResponse(res.data.total || 0, res.data.totalPages || 1);
    } catch (error: any) {
      if (request === listRequest.current) {
        setAlumnos([]);
        setListError(error.response?.data?.message || error.message || 'No se pudo cargar Alumnos');
      }
    } finally {
      if (request === listRequest.current) setLoading(false);
    }
  };

  // Cursos configurados del grado en el periodo destino (previsualización de rematrícula)
  useEffect(() => {
    let cancelled = false;
    const cargarCursos = async () => {
      setCoursesError('');
      setCoursesLoading(false);
      if (!rematriculaAlumno || !remGradoId || !periodoFilter || !remAutoCursos) {
        setRemCursosDelGrado([]);
        return;
      }
      setCoursesLoading(true);
      setRemCursosDelGrado([]);
      try {
        const res = await configuracionApi.getCursosDeGrado(Number(periodoFilter), Number(remGradoId));
        if (!cancelled) setRemCursosDelGrado(res.data.data || []);
      } catch (error: any) {
        if (!cancelled) {
          setCoursesError(error.response?.data?.message || 'No se pudieron consultar los cursos del grado');
          setRemCursosDelGrado([]);
        }
      } finally {
        if (!cancelled) setCoursesLoading(false);
      }
    };
    void cargarCursos();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rematriculaAlumno, remGradoId, periodoFilter, remAutoCursos, coursesAttempt]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setFormError('');
    try {
      if (editingAlumno) {
        await alumnosApi.update(editingAlumno.id, formData);
        toast.success('Alumno actualizado');
      } else {
        const { email: _email, password: _password, ...student } = formData;
        const response = await alumnosApi.create({ ...student, dni: formData.dni.trim() || null });
        setCreatedCredentials(response.data.data?.credentials || null);
        toast.success('Alumno registrado');
      }
      setShowModal(false);
      setEditingAlumno(null);
      resetForm();
      loadAlumnos();
    } catch (error: any) {
      const message = error.response?.data?.message || 'Error al guardar';
      setFormError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setFormError('');
    setFormData({
      nombre: '',
      apellido: '',
      email: '',
      password: '',
      dni: '',
      telefono: '',
      direccion: '',
      fecha_nacimiento: '',
      genero: 'M'
    });
  };

  const openEdit = async (alumno: Alumno) => {
    setFormError('');
    setEditingAlumno(alumno);
    const formDataUpdates = {
      nombre: alumno.nombre,
      apellido: alumno.apellido,
      email: alumno.email,
      password: '',
      dni: alumno.dni || '',
      telefono: alumno.telefono || '',
      direccion: (alumno as any).direccion || '',
      fecha_nacimiento: alumno.fecha_nacimiento ? alumno.fecha_nacimiento.split('T')[0] : '',
      genero: alumno.genero || 'M'
    };

    setFormData(formDataUpdates);
    setShowModal(true);
  };

  const openRematricula = async (alumno: Alumno) => {
    if (!periodoFilter) return;
    const request = ++remRequest.current;
    setRemLoading(true);
    setRemError('');
    setRemGradoId('');
    setRematriculaAlumno(alumno);
    setRemObservaciones('');
    setRemAutoCursos(true);
    setRemCursosDelGrado([]);
    // Grado por defecto: el de la matrícula más reciente del alumno
    let gradoDefault = alumno.grado_id ? String(alumno.grado_id) : '';
    try {
      const [matRes, gradRes] = await Promise.all([
        alumnosApi.getMatriculas(alumno.id),
        remGrados.length ? Promise.resolve(null) : gradosApi.getAll()
      ]);
      if (request !== remRequest.current) return;
      if (!remGrados.length && gradRes) setRemGrados(gradRes.data.data || []);
      const grupos = matRes.data.data || [];
      const ultimo = grupos.find((g: any) => g.grado_id) || grupos[0];
      if (ultimo?.grado_id) gradoDefault = String(ultimo.grado_id);
    } catch (error: any) {
      if (request === remRequest.current)
        setRemError(error.response?.data?.message || 'No se pudieron cargar los datos para rematricular');
    } finally {
      if (request === remRequest.current) setRemLoading(false);
    }
    if (request === remRequest.current) setRemGradoId(gradoDefault);
  };

  const handleRematricula = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !rematriculaAlumno ||
      !periodoFilter ||
      !remGradoId ||
      savingRem ||
      remLoading ||
      !!remError ||
      coursesLoading ||
      !!coursesError
    )
      return;
    setSavingRem(true);
    setRemError('');
    try {
      const res = await matriculasApi.create({
        alumno_id: rematriculaAlumno.id,
        periodo_academico_id: Number(periodoFilter),
        grado_id: Number(remGradoId),
        auto_cursos: remAutoCursos,
        observaciones: remObservaciones || undefined
      });
      const data = res.data.data as any;
      toast.success(
        data?.cursos_inscritos > 1
          ? `Rematrícula registrada: ${data.cursos_inscritos} cursos`
          : res.data.message || 'Rematrícula registrada'
      );
      setRematriculaAlumno(null);
      loadAlumnos();
    } catch (error: any) {
      const message = error.response?.data?.message || 'Error al rematricular';
      toast.error(message);
    } finally {
      setSavingRem(false);
    }
  };

  const nombrePeriodoSel = periodos.find((p) => String(p.id) === periodoFilter)?.nombre;

  const columns = [
    {
      key: 'codigo_alumno',
      label: 'Código',
      render: (a: Alumno) => <span className="font-mono text-xs">{a.codigo_alumno}</span>
    },
    { key: 'nombre', label: 'Nombre', render: (a: Alumno) => `${a.nombre} ${a.apellido}` },
    { key: 'email', label: 'Email' },
    { key: 'grado', label: 'Grado', summary: true, render: (a: Alumno) => a.grado || 'Sin grado' },
    {
      key: 'estado',
      label: 'Estado',
      render: (a: Alumno) => {
        if (periodoFilter) {
          const est = a.estado_matricula;
          if (!est) return <Badge variant="info">Sin matrícula en el periodo</Badge>;
          return (
            <Badge variant={est === 'activa' ? 'success' : est === 'cancelada' ? 'danger' : 'warning'}>
              {est}
            </Badge>
          );
        }
        return (
          <Badge
            variant={
              a.tiene_matricula === 0
                ? 'info'
                : a.estado === 'matriculado'
                  ? 'success'
                  : a.estado === 'retirado'
                    ? 'danger'
                    : 'info'
            }
          >
            {a.tiene_matricula === 0 ? 'Sin matrícula' : a.estado || 'Estado no registrado'}
          </Badge>
        );
      }
    },
    {
      key: 'acciones',
      label: 'Acciones',
      render: (a: Alumno) => (
        <>
          {canManageStudents && periodoFilter && a.tiene_matricula_activa_periodo === 0 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                openRematricula(a);
              }}
              className="enlace"
              aria-label={`Rematricular a ${a.nombre} ${a.apellido}`}
              title={`Rematricular en ${nombrePeriodoSel || 'el periodo seleccionado'}`}
            >
              Rematricular
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/alumnos/${a.id}${periodoFilter ? `?periodo_id=${periodoFilter}` : ''}`);
            }}
            className="enlace"
            aria-label={`Ver detalle de ${a.nombre} ${a.apellido}`}
          >
            Ver detalle
          </button>
          {canManageStudents && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                openEdit(a);
              }}
              className="enlace"
              aria-label={`Editar a ${a.nombre} ${a.apellido}`}
            >
              Editar
            </button>
          )}
        </>
      )
    }
  ];

  return (
    <div className="space-y-4">
      <PageHeading
        title={canManageStudents ? 'Alumnos' : 'Mis alumnos'}
        description={
          canManageStudents
            ? 'Consulta sus datos y su información académica.'
            : 'Alumnos de tus cursos y periodos asignados.'
        }
        principal={
          canManageStudents && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setEditingAlumno(null);
                setShowModal(true);
              }}
              className="btn-primary"
            >
              Nuevo Alumno
            </button>
          )
        }
      />
      <div className="space-y-3">
        <div className="filtros">
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Buscar alumno..."
          />
            {periodoFilter && (
              <select
                aria-label="Matrícula en el periodo"
                className="input-field"
                value={matriculaPeriodo}
                onChange={(e) => {
                  setMatriculaPeriodo(e.target.value as 'con' | 'sin');
                  setPage(1);
                }}
              >
                <option value="con">Con matrícula en el periodo</option>
                <option value="sin">Sin matrícula activa</option>
              </select>
            )}
        </div>

        {periodoFilter && (
          <>
            <p className="text-gray-500 sm:hidden">
              {matriculaPeriodo === 'sin' ? 'Candidatos a rematrícula' : 'Matrículas'}, {nombrePeriodoSel}
            </p>
            <p className="hidden text-gray-500 sm:block">
              {matriculaPeriodo === 'sin' ? (
                <>
                  Mostrando alumnos con historial en otros periodos y{' '}
                  <span className="font-medium text-gray-700">sin matrícula activa</span> en{' '}
                  {nombrePeriodoSel}. Usa el botón de rematrícula para inscribirlos.
                </>
              ) : (
                <>
                  Mostrando alumnos con matrícula en{' '}
                  <span className="font-medium text-gray-700">{nombrePeriodoSel}</span>. El grado y el estado
                  provienen de la matrícula de ese periodo.
                </>
              )}
            </p>
          </>
        )}
      </div>
      {!listError && (
        <p className="text-xs text-gray-500 dark:text-gray-400" role="status">
          {loading
            ? '\u00a0'
            : `${total} ${total === 1 ? 'alumno encontrado' : 'alumnos encontrados'}${search ? ' para tu búsqueda' : ''}`}
        </p>
      )}
      {listError ? (
        <ErrorCarga detalle={listError} onReintentar={() => void loadAlumnos()} boton="Reintentar alumnos" />
      ) : (
        <DataTable
          className="students-table"
          renderMobileCard={(a) => (
            <StudentMobileCard
              alumno={a}
              status={columns[4].render!(a)}
              onView={() =>
                navigate(`/alumnos/${a.id}${periodoFilter ? `?periodo_id=${periodoFilter}` : ''}`)
              }
              onEdit={canManageStudents ? () => void openEdit(a) : undefined}
              onReenroll={
                canManageStudents && periodoFilter && a.tiene_matricula_activa_periodo === 0
                  ? () => void openRematricula(a)
                  : undefined
              }
            />
          )}
          columns={columns}
          data={alumnos}
          page={page}
          totalPages={totalPages}
          total={total}
          onPageChange={setPage}
          sinAbrir
          onRowClick={(a) =>
            navigate(`/alumnos/${a.id}${periodoFilter ? `?periodo_id=${periodoFilter}` : ''}`)
          }
          isLoading={loading}
          emptyMessage={
            periodoFilter
              ? matriculaPeriodo === 'sin'
                ? 'No hay candidatos a rematrícula: todos los alumnos con historial ya tienen matrícula activa en el periodo'
                : 'No hay alumnos con matrícula en el periodo seleccionado'
              : 'No se encontraron alumnos'
          }
        />
      )}

      {/* Rematrícula de alumno registrado en un periodo anterior */}
      <Modal
        isOpen={!!rematriculaAlumno}
        onClose={() => {
          if (!savingRem) {
            remRequest.current++;
            setRematriculaAlumno(null);
          }
        }}
        title="Rematricular alumno"
        size="md"
      >
        <form onSubmit={handleRematricula} className="space-y-4">
          {remLoading && (
            <EsqueletoLineas lineas={1} texto="Cargando matrícula y grados" />
          )}
          {remError && (
            <ErrorCarga dentro detalle={remError} onReintentar={() => rematriculaAlumno && void openRematricula(rematriculaAlumno)} boton="Reintentar datos" />
          )}
          <p className="text-sm text-gray-700">
            {rematriculaAlumno?.nombre} {rematriculaAlumno?.apellido} ({rematriculaAlumno?.codigo_alumno})
            {' → '}
            <span className="font-medium">{nombrePeriodoSel}</span>
          </p>
          <div>
            <label htmlFor="reenroll-grade" className="mb-1 block font-semibold">
              Grado *
            </label>
            <select
              id="reenroll-grade"
              disabled={remLoading || !!remError || savingRem}
              value={remGradoId}
              onChange={(e) => setRemGradoId(e.target.value)}
              className="input-field"
              required
            >
              <option value="">Seleccionar grado...</option>
              {remGrados.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nombre} ({g.nivel})
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              Se toma por defecto el grado de su matrícula más reciente; puedes cambiarlo.
            </p>
          </div>
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={remAutoCursos}
                onChange={(e) => setRemAutoCursos(e.target.checked)}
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
            {coursesLoading && (
              <EsqueletoLineas lineas={1} texto="Cargando cursos" />
            )}
            {coursesError && (
              <ErrorCarga dentro detalle={coursesError} onReintentar={() => setCoursesAttempt((n) => n + 1)} boton="Reintentar cursos" />
            )}
            {remAutoCursos &&
              !coursesLoading &&
              !coursesError &&
              (remCursosDelGrado.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {remCursosDelGrado.map((curso) => (
                    <span
                      key={curso.curso_id}
                      className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-700"
                    >
                      {curso.curso}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-amber-600">
                  {remGradoId && periodoFilter
                    ? 'Este grado no tiene cursos configurados en el periodo destino. Configura la estructura académica antes de rematricular.'
                    : 'Elige el grado para ver los cursos que se inscribirán.'}
                </p>
              ))}
          </div>
          <div>
            <label className="mb-1 block font-semibold">Observaciones</label>
            <textarea
              value={remObservaciones}
              onChange={(e) => setRemObservaciones(e.target.value)}
              className="input-field"
              rows={2}
            />
          </div>
          <p className="text-xs text-gray-500">
            Solo se replica la inscripción académica; los pagos, asistencias y calificaciones del periodo
            anterior no se migran.
          </p>
          <div className="form-actions">
            <button
              type="button"
              onClick={() => {
                remRequest.current++;
                setRematriculaAlumno(null);
              }}
              className="btn-secondary"
              disabled={savingRem}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={
                savingRem ||
                remLoading ||
                !!remError ||
                coursesLoading ||
                !!coursesError ||
                !!(remAutoCursos && remGradoId && remCursosDelGrado.length === 0)
              }
            >
              {savingRem ? <Guardando texto="Rematriculando…" /> : 'Confirmar rematrícula'}
            </button>
          </div>
        </form>
      </Modal>

      {canManageStudents && (
        <Modal
          isOpen={showModal}
          onClose={() => {
            if (!saving) {
              setShowModal(false);
              setEditingAlumno(null);
            }
          }}
          title={editingAlumno ? 'Editar Alumno' : 'Registrar Alumno'}
          size="lg"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 p-3 text-sm text-red-600 dark:border-red-900 dark:text-red-400"
              >
                {formError}
              </p>
            )}
            <h3 className="font-semibold">Datos del alumno</h3>
            {editingAlumno && (
              <p className="text-sm text-gray-500">
                El nombre, apellido, correo y DNI se consultan aquí. Para cambiarlos, utiliza Usuarios. En
                este formulario puedes actualizar teléfono, fecha de nacimiento y género.
              </p>
            )}
            {!editingAlumno && (
              <p className="aviso-suave">
                El usuario institucional se generará con el nombre y apellido del alumno. La contraseña
                temporal se mostrará una sola vez al terminar.
              </p>
            )}
            <p className="text-sm text-gray-500">
              El grado, periodo y cursos se establecen después al registrar la matrícula.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {!editingAlumno && (
                <DniLookupField
                  id="student-dni-lookup"
                  value={formData.dni}
                  onChange={(dni) => setFormData((f) => ({ ...f, dni }))}
                  onFound={(p) => setFormData((f) => ({ ...f, nombre: p.nombre, apellido: p.apellido }))}
                />
              )}
              <div>
                <label htmlFor="student-nombre" className="mb-1 block font-semibold">
                  Nombre *
                </label>
                <input
                  type="text"
                  id="student-nombre"
                  readOnly={!!editingAlumno}
                  value={formData.nombre}
                  onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label htmlFor="student-apellido" className="mb-1 block font-semibold">
                  Apellido *
                </label>
                <input
                  type="text"
                  id="student-apellido"
                  readOnly={!!editingAlumno}
                  value={formData.apellido}
                  onChange={(e) => setFormData({ ...formData, apellido: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
              {editingAlumno && (
                <div>
                  <label htmlFor="student-email" className="mb-1 block font-semibold">
                    Email *
                  </label>
                  <input
                    type="email"
                    id="student-email"
                    readOnly={!!editingAlumno}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="input-field"
                    required
                  />
                </div>
              )}
              {editingAlumno && (
                <div>
                  <label htmlFor="student-dni" className="mb-1 block font-semibold">
                    DNI
                  </label>
                  <input
                    type="text"
                    id="student-dni"
                    readOnly={!!editingAlumno}
                    value={formData.dni}
                    onChange={(e) => setFormData({ ...formData, dni: e.target.value })}
                    className="input-field"
                  />
                </div>
              )}
              <div>
                <label htmlFor="student-telefono" className="mb-1 block font-semibold">
                  Teléfono
                </label>
                <input
                  type="tel"
                  id="student-telefono"
                  value={formData.telefono}
                  onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                  className="input-field"
                />
              </div>
              {!editingAlumno && (
                <div className="sm:col-span-2">
                  <label htmlFor="student-direccion" className="mb-1 block font-semibold">
                    Dirección
                  </label>
                  <input
                    type="text"
                    id="student-direccion"
                    maxLength={500}
                    value={formData.direccion}
                    onChange={(e) => setFormData({ ...formData, direccion: e.target.value })}
                    className="input-field"
                  />
                </div>
              )}
              <div>
                <label
                  htmlFor="student-fecha_nacimiento"
                  className="mb-1 block font-semibold"
                >
                  Fecha de Nacimiento
                </label>
                <input
                  type="date"
                  id="student-fecha_nacimiento"
                  value={formData.fecha_nacimiento}
                  onChange={(e) => setFormData({ ...formData, fecha_nacimiento: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label htmlFor="student-genero" className="mb-1 block font-semibold">
                  Género
                </label>
                <select
                  id="student-genero"
                  value={formData.genero}
                  onChange={(e) => setFormData({ ...formData, genero: e.target.value })}
                  className="input-field"
                >
                  <option value="M">Masculino</option>
                  <option value="F">Femenino</option>
                  <option value="Otro">Otro</option>
                </select>
              </div>
            </div>
            <div className="form-actions">
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setEditingAlumno(null);
                }}
                className="btn-secondary"
                disabled={saving}
              >
                Cancelar
              </button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? <Guardando /> : editingAlumno ? 'Actualizar' : 'Registrar'}
              </button>
            </div>
          </form>
        </Modal>
      )}
      <CreatedCredentialsModal credentials={createdCredentials} onClose={() => setCreatedCredentials(null)} />
    </div>
  );
}
