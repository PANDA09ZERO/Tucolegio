import StatCard from '../../components/ui/StatCard';
import { mayuscula } from '../../utils/saludo';
import { EsqueletoPagina, EsqueletoLineas } from '../../components/ui/Esqueletos';
import { usePrimeraCarga, useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga, Guardando, MarcaPestana } from '../../components/ui/KipuCargando';
import AutomaticReportPanel from './AutomaticReportPanel';
import Modal from '../../components/ui/Modal';
import LibretaDemoPreview from './LibretaDemoPreview';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { alumnosApi, documentosApi } from '../../api/endpoints';
import { useDebounce } from '../../hooks/useDebounce';
import type { Alumno } from '../../types';
import {
  academicGroups,
  groupKey,
  reportCourses,
  recordDate,
  type StudentRecord,
  type LibretaInstitucion,
  loadLibretaInstitucion,
  LIBRETA_INSTITUCION_KEY
} from './academic-record';
import './student-record.css';

type View = 'libreta' | 'historial' | 'asistencia' | 'ficha' | 'documentos';
const sections: [View, string][] = [
  ['libreta', 'Libreta de notas'],
  ['historial', 'Historial académico'],
  ['asistencia', 'Asistencia'],
  ['ficha', 'Ficha y apoderados'],
  ['documentos', 'Documentos vinculados']
];
const failure = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
  'No se pudo cargar la información. Intenta nuevamente.';
export default function StudentRecordsPanel({
  onUploadDocument,
  version
}: {
  onUploadDocument: (id: number, name: string) => void;
  version: number;
}) {
  const [search, setSearch] = useState('');
  const query = useDebounce(search);
  const [students, setStudents] = useState<Alumno[]>([]);
  const [page, setPage] = useState(1),
    [pages, setPages] = useState(1);
  const [listLoading, setListLoading] = useState(true),
    [listError, setListError] = useState('');
  const [studentId, setStudentId] = useState<number | null>(null);
  const [record, setRecord] = useState<StudentRecord | null>(null);
  const [loading, setLoading] = useState(false),
    [error, setError] = useState('');
  const [reload, setReload] = useState(0),
    [selectedGroup, setSelectedGroup] = useState('');
  const [view, setView] = useState<View>('libreta');
  const [downloading, setDownloading] = useState<number | null>(null),
    [downloadError, setDownloadError] = useState('');
  const [institucion, setInstitucion] = useState<LibretaInstitucion>(loadLibretaInstitucion);
  const [showInstitucion, setShowInstitucion] = useState(false);
  const primera = usePrimeraCarga(loading, !!record, String(studentId));
  useActualizar(() => setReload((n) => n + 1));
  useEffect(() => {
    let active = true;
    setListLoading(true);
    setListError('');
    alumnosApi
      .getAll({ search: query, page, limit: 8 })
      .then((response) => {
        if (active) {
          setStudents(response.data.data || []);
          setPages(response.data.totalPages || 1);
        }
      })
      .catch((error) => {
        if (active) {
          setStudents([]);
          setListError(failure(error));
        }
      })
      .finally(() => {
        if (active) setListLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, page, reload]);
  useEffect(() => {
    if (!studentId) return;
    let active = true;
    setLoading(true);
    setError('');
    setDownloadError('');
    alumnosApi
      .getExpediente(studentId)
      .then((response) => {
        if (!active) return;
        const data = response.data.data;
        if (!data) throw new Error('Expediente no disponible');
        setRecord(data);
        const available = academicGroups(data);
        const activeEnrollment = data.matriculas.find((m) => m.periodo_activo);
        const preferred = activeEnrollment
          ? available.find(
              (g) =>
                g.periodo_id === activeEnrollment.periodo_academico_id &&
                g.grado_id === activeEnrollment.grado_id
            )
          : available[0];
        setSelectedGroup((current) =>
          available.some((g) => groupKey(g) === current) ? current : preferred ? groupKey(preferred) : ''
        );
      })
      .catch((error) => {
        if (active) {
          setRecord(null);
          setError(failure(error));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentId, reload, version]);
  const groups = record ? academicGroups(record) : [];
  const periods = [...new Map(groups.map((g) => [g.periodo_id, g.periodo])).entries()];
  const group = groups.find((g) => groupKey(g) === selectedGroup);
  const courses = record && group ? reportCourses(record, group) : [];
  const attendance =
    record?.asistencia.filter(
      (a) => group && a.periodo_id === group.periodo_id && a.grado_id === group.grado_id
    ) || [];
  const unattributed =
    record?.asistencia.filter((a) => !a.periodo_id).reduce((sum, a) => sum + Number(a.total), 0) || 0;
  async function download(id: number, title: string) {
    setDownloading(id);
    setDownloadError('');
    try {
      const response = await documentosApi.download(id);
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = title;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setDownloadError(failure(error));
    } finally {
      setDownloading(null);
    }
  }
  return (
    <section className="student-records space-y-4" aria-label="Expediente estudiantil">
      <header>
        <h2>Expediente estudiantil</h2>
        <p className="mt-1 text-gray-500">
          Consulta la trayectoria del alumno y elige la libreta que deseas imprimir.
        </p>
      </header>
      <details className="card" open={!studentId}>
        <summary className="cursor-pointer py-2 font-semibold">
          {studentId ? 'Cambiar alumno' : 'Seleccionar alumno'}
        </summary>
        <label className="mt-3 block font-semibold">
          Buscar alumno
          <div className="relative mt-2">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-4 h-4 w-4 text-gray-400"
            />
            <input
              type="search"
              className="input-field pl-10"
              value={search}
              placeholder="Nombre, apellido o código"
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </label>
        {listLoading && !students.length ? (
          <EsqueletoLineas lineas={4} texto="Buscando alumnos" />
        ) : listError ? (
          <ErrorCarga dentro detalle={listError} onReintentar={() => setReload((n) => n + 1)} />
        ) : !students.length ? (
          <p className="py-5 text-gray-500">No hay alumnos para esta búsqueda.</p>
        ) : (
          <div className="filas mt-4">
            {students.map((student) => (
              <button
                type="button"
                key={student.id}
                onClick={() => {
                  if (studentId === student.id) setReload((n) => n + 1);
                  setStudentId(student.id);
                  setRecord(null);
                  setSelectedGroup('');
                  setError('');
                  setView('libreta');
                }}
                className="fila w-full text-left hover:bg-(--app-suave)"
                aria-pressed={studentId === student.id}
              >
                <span className="min-w-0 flex-1 text-left">
                  <strong className="block break-words">
                    {student.nombre} {student.apellido}
                  </strong>
                  <span className="text-gray-500">{student.codigo_alumno}</span>
                </span>
                <span className="enlace">Abrir expediente</span>
              </button>
            ))}
          </div>
        )}
        {pages > 1 && (
          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              className="btn-secondary"
              disabled={listLoading || page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Anterior
            </button>
            <span className="text-gray-500">
              Página {page} de {pages}
            </span>
            <button
              className="btn-secondary"
              disabled={listLoading || page >= pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Siguiente
            </button>
          </div>
        )}
      </details>
      {!studentId && <LibretaDemoPreview />}
      {primera && <EsqueletoPagina texto="Cargando el expediente" />}
      {error && (
        <ErrorCarga detalle={error} onReintentar={() => setReload((n) => n + 1)} />
      )}
      {record && !primera && (
        <>
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="break-words text-2xl!">
                {record.alumno.nombre} {record.alumno.apellido}
              </h2>
              <p className="mt-1 text-gray-500">
                Código {record.alumno.codigo_alumno}. {mayuscula(record.alumno.estado || 'Sin matrícula')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn-secondary" onClick={() => setShowInstitucion(true)}>
                Datos institucionales
              </button>
              <button className="btn-secondary" onClick={() => setReload((n) => n + 1)}>
                Actualizar expediente
              </button>
            </div>
          </header>
          <nav className="mov-pestanas mov-pestanas-fila" aria-label="Secciones del expediente">
            <MarcaPestana />
            {sections.map(([key, title]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => {
                  setView(key);
                  setDownloadError('');
                }}
              >
                {title}
              </button>
            ))}
          </nav>
          {(view === 'libreta' || view === 'asistencia') && (
            <section className="space-y-4">
              <div className="grid gap-3 sm:max-w-2xl sm:grid-cols-2">
                <label className="block font-semibold">
                  Periodo de la libreta
                  <select
                    className="input-field mt-2"
                    value={group?.periodo_id || ''}
                    onChange={(event) => {
                      const next = groups.find((g) => g.periodo_id === Number(event.target.value));
                      setSelectedGroup(next ? groupKey(next) : '');
                    }}
                  >
                    <option value="" disabled>
                      Selecciona un periodo
                    </option>
                    {periods.map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block font-semibold">
                  Grado de la libreta
                  <select
                    className="input-field mt-2"
                    value={selectedGroup}
                    disabled={!group}
                    onChange={(event) => setSelectedGroup(event.target.value)}
                  >
                    <option value="" disabled>
                      Selecciona un grado
                    </option>
                    {groups
                      .filter((g) => g.periodo_id === group?.periodo_id)
                      .map((g) => (
                        <option key={groupKey(g)} value={groupKey(g)}>
                          {g.grado || 'Sin grado atribuible'}
                        </option>
                      ))}
                  </select>
                </label>
              </div>
              {!groups.length && (
                <p className="text-gray-500">Este alumno todavía no tiene registros académicos.</p>
              )}
            </section>
          )}
          {view === 'libreta' && (
            <section className="space-y-4" aria-label="Libreta seleccionada">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2>
                    {group
                      ? `${group.periodo}, ${group.grado || 'sin grado atribuible'}`
                      : 'Libreta de notas'}
                  </h2>
                  <p className="mt-1 text-gray-500">Notas y reglas de este grado y periodo.</p>
                </div>
              </div>
              {group && !courses.length && (
                <p className="text-gray-500">No hay cursos ni notas para esta selección.</p>
              )}
              {!group && (
                <button type="button" disabled className="btn-primary">
                  Imprimir libreta seleccionada
                </button>
              )}
              {group && (
                <AutomaticReportPanel
                  key={`${record.alumno.id}:${group.periodo_id}:${group.grado_id}`}
                  record={record}
                  group={group}
                  courses={courses}
                  institucion={institucion}
                />
              )}
              <p className="text-gray-500">
                «Sin registrar» no equivale a cero. Las notas históricas sin escala se identifican por
                separado. En la ventana de impresión puedes elegir guardar como PDF.
              </p>
            </section>
          )}
          {view === 'historial' && (
            <section className="space-y-3" aria-label="Historial académico">
              {!record.matriculas.length ? (
                <p className="text-gray-500">Sin matrículas registradas.</p>
              ) : (
                record.matriculas.map((m) => (
                  <details key={`${m.periodo_academico_id}:${m.grado_id}`} className="card">
                    <summary className="cursor-pointer py-2">
                      <strong>
                        {m.periodo}, {m.grado || 'sin grado registrado'}
                      </strong>
                      <span className="mt-1 block text-gray-500">
                        {m.inscripciones.length} inscripciones
                      </span>
                    </summary>
                    <div className="mt-3 space-y-2">
                      {m.inscripciones.map((c) => (
                        <div key={c.id} className="record-evaluation">
                          <div>
                            <p className="block font-semibold">{c.curso || 'Sin curso'}</p>
                            <p className="text-gray-500">{recordDate(c.fecha_matricula)}</p>
                          </div>
                          <span>{mayuscula(c.estado)}</span>
                        </div>
                      ))}
                      <button
                        className="btn-secondary mt-2"
                        onClick={() => {
                          setSelectedGroup(
                            groupKey({ periodo_id: m.periodo_academico_id, grado_id: m.grado_id })
                          );
                          setView('libreta');
                        }}
                      >
                        Ver libreta de este grado y periodo
                      </button>
                    </div>
                  </details>
                ))
              )}
            </section>
          )}
          {view === 'asistencia' && (
            <section className="space-y-3">
              <h2>Resumen de asistencia del grado y periodo seleccionados</h2>
              <div>
                {['presente', 'ausente', 'tardanza', 'justificado'].map((state) => (
                  <StatCard
                    key={state}
                    title={mayuscula(state)}
                    value={attendance
                      .filter((a) => a.estado === state)
                      .reduce((sum, a) => sum + Number(a.total), 0)}
                  />
                ))}
              </div>
              <p className="text-gray-500">
                Se cuentan registros de clase; puede haber varias clases el mismo día.
                {unattributed > 0
                  ? ` Hay ${unattributed} registros históricos sin periodo inequívoco, que no se suman a esta selección.`
                  : ''}
              </p>
            </section>
          )}
          {view === 'ficha' && (
            <div className="grid items-start gap-4 md:grid-cols-2">
              <section className="card">
                <h2>Ficha del alumno</h2>
                <dl className="mobile-bento-fields mt-4">
                  {[
                    ['DNI', record.alumno.dni],
                    ['Correo', record.alumno.email],
                    ['Teléfono', record.alumno.telefono],
                    [
                      'Nacimiento',
                      record.alumno.fecha_nacimiento ? recordDate(record.alumno.fecha_nacimiento) : null
                    ],
                    ['Dirección', record.alumno.direccion]
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value || 'Sin registrar'}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <section className="card">
                <h2>Apoderados y contactos</h2>
                {!record.apoderados.length ? (
                  <p className="mt-3 text-gray-500">Sin apoderados vinculados.</p>
                ) : (
                  record.apoderados.map((a) => (
                    <article key={a.id} className="mt-4 space-y-1 break-words">
                      <h3 className="font-semibold">
                        {a.nombre} {a.apellido}
                      </h3>
                      <p className="text-gray-500">{a.parentesco || 'Parentesco sin registrar'}</p>
                      <p className="break-all">{a.email}</p>
                      <p>{a.telefono || 'Teléfono sin registrar'}</p>
                    </article>
                  ))
                )}
              </section>
            </div>
          )}
          {view === 'documentos' && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2>Archivos asociados a este alumno</h2>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    onUploadDocument(record.alumno.id, `${record.alumno.nombre} ${record.alumno.apellido}`)
                  }
                >
                  Adjuntar al expediente
                </button>
              </div>
              {downloadError && (
                <p role="alert" className="aviso aviso-rojo">
                  {downloadError}
                </p>
              )}
              {!record.documentos.length ? (
                <p className="text-gray-500">No hay documentos vinculados a este alumno.</p>
              ) : (
                <div className="filas">
                  {record.documentos.map((d) => (
                    <article className="fila justify-between" key={d.id}>
                      <div className="min-w-0">
                      <h3 className="break-words font-bold">{d.titulo}</h3>
                      <p className="text-gray-500">
                        {d.tipo_archivo.toUpperCase()}, {d.estado}
                      </p>
                      </div>
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={downloading !== null}
                        onClick={() => void download(d.id, d.titulo)}
                      >
                        {downloading === d.id ? <Guardando texto="Descargando…" /> : 'Descargar'}
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}

      <Modal
        isOpen={showInstitucion}
        onClose={() => setShowInstitucion(false)}
        title="Datos institucionales de la libreta"
        size="lg"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ['dre', 'DRE'],
            ['ugel', 'UGEL'],
            ['nivel', 'Nivel'],
            ['codigoModular', 'Código modular'],
            ['institucion', 'Institución educativa'],
            ['seccion', 'Sección'],
            ['docente', 'Docente o tutor']
          ].map(([key, label]) => (
            <label key={key} className="block font-semibold">
              {label}
              <input
                className="input-field mt-1"
                value={institucion[key as keyof LibretaInstitucion]}
                onChange={(e) => setInstitucion((prev) => ({ ...prev, [key]: e.target.value }))}
              />
            </label>
          ))}
        </div>
        <div className="form-actions mt-4">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setInstitucion(loadLibretaInstitucion())}
          >
            Restablecer
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              localStorage.setItem(LIBRETA_INSTITUCION_KEY, JSON.stringify(institucion));
              setShowInstitucion(false);
            }}
          >
            Guardar
          </button>
        </div>
      </Modal>
    </section>
  );
}
